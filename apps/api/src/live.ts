import type { Server } from "node:http";
import { randomUUID, randomInt } from "node:crypto";
import type { RequestHandler } from "express";
import { WebSocketServer, WebSocket } from "ws";
import * as Y from "yjs";
import { prosemirrorJSONToYDoc, yDocToProsemirrorJSON } from "@tiptap/y-tiptap";
import { db } from "./db.ts";
import { schema, validate } from "./import.ts";

type Ticket = { id: string; token: string; user: string; origin?: string };
type Peer = Ticket & {
  socket: WebSocket;
  key: number;
  role: string;
  name: string;
  cursor: unknown;
  alive: boolean;
};
const tickets = new Map<string, Ticket>();
const peers = new Set<Peer>();
const colors = ["#a5381d", "#15665c", "#5345ab", "#a12768", "#1c5fba"];
export const issueTicket: RequestHandler = (req, res) => {
  const ticket = randomUUID();
  tickets.set(ticket, {
    id: res.locals.doc.id,
    token: res.locals.tokenHash,
    user: res.locals.user,
    origin: req.get("origin"),
  });
  setTimeout(() => tickets.delete(ticket), 15000).unref();
  res.json({ ticket, user: res.locals.user });
};

async function check(peer: Peer) {
  const { rows } = await db.query(
    `SELECT u.name,CASE WHEN d.owner=u.id THEN 'owner' ELSE p.role END AS role
 FROM sessions s JOIN users u ON u.id=s.account JOIN documents d ON d.id=$1
 LEFT JOIN permissions p ON p.document=d.id AND p.recipient=u.id
 WHERE s.token_hash=$2 AND s.expires_at>now()`,
    [peer.id, peer.token],
  );
  const role = rows[0]?.role;
  if (!role) {
    peer.socket.close(4403);
    return false;
  }
  if (role !== peer.role) {
    peer.name = rows[0].name;
    peer.role = role;
    peer.socket.send(JSON.stringify({ role }));
  }
  return true;
}
function members(id: string) {
  return [...peers].filter(
    (p) => p.id === id && p.socket.readyState === WebSocket.OPEN,
  );
}
export async function refreshAccess(id: string) {
  await Promise.all(members(id).map(check));
}

function presence(id: string) {
  const room = members(id);
  for (const peer of room)
    peer.socket.send(
      JSON.stringify({
        people: room
          .filter((p) => p !== peer)
          .map((p) => ({
            key: p.key,
            user: { name: p.name, color: colors[p.key % colors.length] },
            cursor: p.cursor,
          })),
      }),
    );
}

// Serialize joins and commits per document so snapshots cannot miss an update.
const queues = new Map<string, Promise<void>>();
function schedule(peer: Peer, work: () => Promise<void>) {
  const task = (queues.get(peer.id) ?? Promise.resolve())
    .then(async () => {
      if (peer.socket.readyState === WebSocket.OPEN) await work();
    })
    .catch((error) => {
      console.error(error);
      peer.socket.close(1011);
    })
    .finally(() => {
      if (queues.get(peer.id) === task) queues.delete(peer.id);
    });
  queues.set(peer.id, task);
}

async function join(peer: Peer) {
  if (!(await check(peer))) return;
  const {
    rows: [doc],
  } = await db.query(
    "SELECT title,content,version,live_state FROM documents WHERE id=$1",
    [peer.id],
  );
  let state = doc.live_state;
  if (!state) {
    const y = prosemirrorJSONToYDoc(schema, doc.content, "default");
    // Give simultaneous first keystrokes a common text node. Otherwise each
    // binding creates its own XmlText and must reconcile adjacent text nodes.
    y.transact(() => {
      for (const block of y
        .getXmlFragment("default")
        .createTreeWalker(() => true)) {
        if (
          block instanceof Y.XmlElement &&
          !block.length &&
          ["paragraph", "heading", "codeBlock"].includes(block.nodeName)
        )
          block.insert(0, [new Y.XmlText()]);
      }
    });
    y.getMap("meta").set("title", doc.title);
    state = Buffer.from(Y.encodeStateAsUpdate(y));
    y.destroy();
    const result = await db.query(
      "UPDATE documents SET live_state=$1 WHERE id=$2 AND version=$3 AND live_state IS NULL",
      [state, peer.id, doc.version],
    );
    if (!result.rowCount) return peer.socket.close(1012);
  }
  if (peer.socket.readyState !== WebSocket.OPEN) return;
  peers.add(peer);
  peer.socket.send(state);
  presence(peer.id);
}

async function commit(peer: Peer, data: Buffer) {
  if (!peers.has(peer) || !(await check(peer)) || peer.role === "viewer")
    return peer.socket.close(4403);
  const {
    rows: [doc],
  } = await db.query("SELECT live_state,version FROM documents WHERE id=$1", [
    peer.id,
  ]);
  const y = new Y.Doc();
  try {
    y.getMap("meta");
    y.getXmlFragment("default");
    Y.applyUpdate(y, doc.live_state);
    let content, title;
    try {
      Y.applyUpdate(y, data);
      title = y.getMap("meta").get("title");
      if (typeof title !== "string" || title.length > 160) throw Error();
      content = validate(yDocToProsemirrorJSON(y, "default"));
    } catch {
      return peer.socket.close(4400);
    }
    const result = await db.query(
      `UPDATE documents SET live_state=$1,title=$2,content=$3,updated=now(),version=version+1
 WHERE id=$4 AND version=$5 AND (owner=$6 OR EXISTS(SELECT 1 FROM permissions WHERE document=$4 AND recipient=$6 AND role='editor'))
 AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=$7 AND expires_at>now())`,
      [
        Buffer.from(Y.encodeStateAsUpdate(y)),
        title.trim() || "Untitled",
        content,
        peer.id,
        doc.version,
        peer.user,
        peer.token,
      ],
    );
    if (!result.rowCount) return peer.socket.close(1012);
    await refreshAccess(peer.id);
    for (const p of members(peer.id)) if (p !== peer) p.socket.send(data);
    peer.socket.send(JSON.stringify({ saved: true }));
  } finally {
    y.destroy();
  }
}

export function attachLive(server: Server) {
  const wss = new WebSocketServer({
    server,
    path: "/api/live",
    maxPayload: 16 * 1024 * 1024,
  });
  wss.on("connection", (socket, req) => {
    const key =
      new URL(req.url!, "http://localhost").searchParams.get("ticket") ?? "";
    const ticket = tickets.get(key);
    tickets.delete(key);
    if (!ticket || !ticket.origin || req.headers.origin !== ticket.origin)
      return socket.close(4401);
    const peer: Peer = {
      ...ticket,
      socket,
      key: randomInt(1, 2 ** 32),
      role: "",
      name: "",
      cursor: null,
      alive: true,
    };
    socket.on("error", () => socket.terminate());
    socket.on("pong", () => {
      peer.alive = true;
    });
    socket.on("close", () => {
      if (peers.delete(peer)) presence(peer.id);
    });
    schedule(peer, () => join(peer));
    socket.on("message", (data, binary) => {
      if (binary) return schedule(peer, () => commit(peer, data as Buffer));
      if (!peers.has(peer) || !Buffer.isBuffer(data) || data.length > 2048)
        return;
      try {
        const cursor = JSON.parse(data.toString());
        peer.cursor =
          cursor?.anchor && cursor?.head
            ? { anchor: cursor.anchor, head: cursor.head }
            : null;
        presence(peer.id);
      } catch {
        socket.close(4400);
      }
    });
  });
  const timer = setInterval(() => {
    for (const peer of peers) {
      if (!peer.alive) {
        peer.socket.terminate();
        continue;
      }
      peer.alive = false;
      peer.socket.ping();
      check(peer).catch(() => peer.socket.close(1011));
    }
  }, 10000);
  timer.unref();
  wss.on("close", () => clearInterval(timer));
}
