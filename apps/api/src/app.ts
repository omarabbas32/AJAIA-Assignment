import express, { type ErrorRequestHandler } from "express";
import cookies from "cookie-parser";
import multer from "multer";
import { z } from "zod";
import { db, secret } from "./db.ts";
import { upload, parseFile, validate, InvalidDocument } from "./import.ts";

import { auth } from "./auth.ts";
import { exportPdf } from "./pdf.ts";
import { issueTicket, refreshAccess } from "./live.ts";
export const app = express();
app.use(cookies(secret), express.json({ limit: "16mb" }));
app.use(auth);

const access = `FROM documents d JOIN users author ON author.id=d.owner LEFT JOIN permissions p ON p.document=d.id AND p.recipient=$1
 WHERE (d.owner=$1 OR p.role IS NOT NULL)`;
const fields = `d.id,d.title,d.updated,d.owner,author.name AS "ownerName",coalesce(p.role,'owner') AS role`;
app.get("/docs", async (req, res) => {
  res.json(
    (
      await db.query(`SELECT ${fields} ${access} ORDER BY d.updated DESC`, [
        res.locals.user,
      ])
    ).rows,
  );
});
app.post("/docs", upload, async (req, res) => {
  const draft = req.is("multipart/form-data")
    ? parseFile(req.file)
    : {
        title: "Untitled",
        content: { type: "doc", content: [{ type: "paragraph" }] },
      };
  const result = await db.query(
    "INSERT INTO documents(owner,title,content) VALUES($1,$2,$3) RETURNING id",
    [res.locals.user, draft.title, draft.content],
  );
  res.status(201).json(result.rows[0]);
});
app.use("/docs/:id", async (req, res, next) => {
  const id = z.uuid().parse(req.params.id);
  const { rows } = await db.query(
    `SELECT ${fields},d.content,d.version ${access} AND d.id=$2`,
    [res.locals.user, id],
  );
  if (!rows.length)
    return res.status(404).json({ error: "Document unavailable" });
  res.locals.doc = rows[0];
  next();
});
app.get("/docs/:id/pdf", exportPdf);
app.post("/docs/:id/live", issueTicket);
app.get("/docs/:id", async (req, res) => {
  const doc = res.locals.doc;
  const grants =
    doc.role === "owner"
      ? (
          await db.query(
            "SELECT recipient,role,name FROM permissions JOIN users ON users.id=recipient WHERE document=$1",
            [doc.id],
          )
        ).rows
      : [];
  res.json({ ...doc, grants });
});
app.put("/docs/:id", async (req, res) => {
  if (res.locals.doc.role === "viewer") return res.sendStatus(403);
  const { title, content, version } = z
    .object({
      title: z.string().trim().min(1).max(160),
      content: z.unknown(),
      version: z.number().int().positive(),
    })
    .parse(req.body);
  const result = await db.query(
    `UPDATE documents SET title=$1,content=$2,updated=now(),version=version+1
 WHERE id=$3 AND version=$4 AND live_state IS NULL AND (owner=$5 OR EXISTS(
 SELECT 1 FROM permissions WHERE document=$3 AND recipient=$5 AND role='editor'))
 RETURNING version`,
    [title, validate(content), req.params.id, version, res.locals.user],
  );
  if (!result.rowCount)
    return res.status(409).json({
      error: "Document or access changed. Copy your draft before reloading.",
    });
  res.json(result.rows[0]);
});
app.put("/docs/:id/access", async (req, res) => {
  if (res.locals.doc.role !== "owner") return res.sendStatus(403);
  const { recipient: target, role } = z
    .object({
      recipient: z.string(),
      role: z.enum(["editor", "viewer", "none"]),
    })
    .parse(req.body);
  const recipient = target.includes("@")
    ? (
        await db.query("SELECT id FROM users WHERE email=$1", [
          target.trim().toLowerCase(),
        ])
      ).rows[0]?.id
    : target;
  if (!recipient)
    return res.status(404).json({ error: "No account found with this email." });
  if (
    recipient === res.locals.user ||
    !(await db.query("SELECT id FROM users WHERE id=$1", [recipient])).rowCount
  )
    return res.sendStatus(400);
  const params = [req.params.id, recipient];
  if (role === "none")
    await db.query(
      "DELETE FROM permissions WHERE document=$1 AND recipient=$2",
      params,
    );
  else
    await db.query(
      `INSERT INTO permissions VALUES($1,$2,$3)
 ON CONFLICT(document,recipient) DO UPDATE SET role=excluded.role`,
      [...params, role],
    );
  const { rows } = await db.query("SELECT name FROM users WHERE id=$1", [
    recipient,
  ]);
  await refreshAccess(req.params.id);
  res.json({ recipient, role, name: rows[0].name });
});
const errors: ErrorRequestHandler = (err, req, res, next) => {
  if (err instanceof multer.MulterError)
    return res.status(413).json({ error: "Choose one file up to 5 MB" });
  if (err instanceof InvalidDocument)
    return res.status(400).json({ error: err.message });
  if (err instanceof z.ZodError || err.status === 400)
    return res.status(400).json({ error: "Invalid request" });
  if (err.status === 413)
    return res.status(413).json({ error: "Document too large" });
  console.error(err);
  res.status(500).json({ error: "Server error. Please retry." });
};
app.use(errors);
