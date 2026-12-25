import * as Y from "yjs";
import { Awareness } from "y-protocols/awareness";
import type { DocumentData } from "./api";

type Person = {
  key: number;
  user: { name: string; color: string };
  cursor: unknown;
};
export type LiveState = {
  ready: boolean;
  role: DocumentData["role"];
  status: string;
  people: Person[];
  error: string;
};

export class LiveSession {
  doc = new Y.Doc();
  meta = this.doc.getMap<string>("meta");
  awareness = new Awareness(this.doc);
  state: LiveState;
  private socket?: WebSocket;
  private stopped = false;
  private connected = false;
  private attempts = 0;
  private queued: Uint8Array[] = [];
  private sent = 0;
  private retry?: ReturnType<typeof setTimeout>;
  private timer?: ReturnType<typeof setTimeout>;
  private watchdog?: ReturnType<typeof setTimeout>;
  private waiting = new Set<() => void>();

  constructor(
    private id: string,
    private account: string,
    role: LiveState["role"],
    private update: (state: LiveState) => void,
  ) {
    this.state = {
      ready: false,
      role,
      status: "Connecting…",
      people: [],
      error: "",
    };
    this.doc.on("update", (change: Uint8Array, origin: unknown) => {
      if (origin === this || this.state.role === "viewer" || this.stopped)
        return;
      this.queued.push(change);
      if (this.connected) this.show({ status: "Unsaved" });
      if (!this.timer) this.timer = setTimeout(() => this.flush(), 150);
    });
    this.awareness.on("update", this.cursor);
    window.addEventListener("beforeunload", this.warn);
    this.connect();
  }
  private warn = (event: BeforeUnloadEvent) => {
    if (this.queued.length) {
      event.preventDefault();
      event.returnValue = true;
    }
  };
  private show(change: Partial<LiveState>) {
    this.state = { ...this.state, ...change };
    this.update(this.state);
  }
  private cursor = () => {
    if (this.connected && this.socket?.readyState === WebSocket.OPEN)
      this.socket.send(
        JSON.stringify(this.awareness.getLocalState()?.cursor ?? null),
      );
  };
  private people(people: Person[]) {
    const states = this.awareness.states;
    const removed = [...states.keys()].filter((id) => id !== this.doc.clientID);
    removed.forEach((id) => states.delete(id));
    for (const person of people)
      states.set(person.key, { user: person.user, cursor: person.cursor });
    this.awareness.emit("change", [
      { added: people.map((p) => p.key), updated: [], removed },
      this,
    ]);
    this.show({ people });
  }
  private fail(error: string) {
    this.stopped = true;
    this.connected = false;
    this.socket?.close();
    this.show({
      role: "viewer",
      error:
        error +
        (this.queued.length ? " Copy your unsaved draft before leaving." : ""),
      status: "Disconnected",
    });
    this.waiting.forEach((done) => done());
  }
  private reconnect() {
    if (this.stopped) return;
    this.connected = false;
    this.sent = 0;
    clearTimeout(this.watchdog);
    this.people([]);
    this.show({ status: "Reconnecting…" });
    this.retry = setTimeout(
      () => this.connect(),
      Math.min(10000, 500 * 2 ** this.attempts++),
    );
  }
  private async connect() {
    try {
      const response = await fetch("/api/docs/" + this.id + "/live", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
      });
      if (this.stopped) return;
      if ([401, 403, 404].includes(response.status))
        return this.fail("Document access ended.");
      if (!response.ok) throw Error();
      const { ticket, user } = await response.json();
      if (this.stopped) return;
      if (user !== this.account)
        return this.fail("Your account changed. Reopen the document.");
      const url = new URL("/api/live", location.href);
      url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
      url.searchParams.set("ticket", ticket);
      const socket = (this.socket = new WebSocket(url));
      socket.binaryType = "arraybuffer";
      this.watchdog = setTimeout(() => socket.close(), 15000);
      socket.onclose = ({ code }) => {
        if (this.stopped) return;
        if (code === 4403 || code === 4400)
          return this.fail(
            code === 4403
              ? "Document access ended."
              : "Your changes could not be saved.",
          );
        this.reconnect();
      };
      socket.onmessage = ({ data }) => {
        if (this.stopped) return;
        if (typeof data !== "string") {
          Y.applyUpdate(this.doc, new Uint8Array(data), this);
          if (!this.connected) {
            clearTimeout(this.watchdog);
            this.connected = true;
            this.attempts = 0;
            this.show({ ready: true, status: "Saved" });
            this.cursor();
            this.flush();
          }
          return;
        }
        const msg = JSON.parse(data);
        if (msg.role) {
          if (msg.role === "viewer" && this.queued.length)
            return this.fail("Editing access ended.");
          this.show({ role: msg.role });
        }
        if (msg.people) this.people(msg.people);
        if (msg.saved) {
          clearTimeout(this.watchdog);
          this.queued.splice(0, this.sent);
          this.sent = 0;
          this.flush();
        }
      };
    } catch {
      this.reconnect();
    }
  }
  private flush() {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (
      !this.connected ||
      this.sent ||
      this.socket?.readyState !== WebSocket.OPEN
    )
      return;
    if (!this.queued.length) {
      this.show({ status: "Saved" });
      this.waiting.forEach((done) => done());
      return;
    }
    this.show({ status: "Saving…" });
    this.sent = this.queued.length;
    this.socket.send(Y.mergeUpdates(this.queued));
    this.watchdog = setTimeout(() => this.socket?.close(), 20000);
  }
  async saved() {
    if (!this.connected || this.stopped)
      throw Error("Reconnect before exporting.");
    if (!this.queued.length) return;
    this.flush();
    await new Promise<void>((resolve, reject) => {
      const done = () => {
        clearTimeout(timeout);
        this.waiting.delete(done);
        if (this.queued.length)
          reject(Error("Finish saving before exporting."));
        else resolve();
      };
      const timeout = setTimeout(done, 15000);
      this.waiting.add(done);
    });
  }
  destroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    clearTimeout(this.retry);
    clearTimeout(this.watchdog);
    window.removeEventListener("beforeunload", this.warn);
    this.socket?.close();
    this.doc.destroy();
  }
}
