import { Router, type Response } from "express";
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import { db } from "./db.ts";

const demos = ["alex", "sarah", "james"] as const;
const cookie = {
  signed: true,
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const credentials = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(12).max(128),
});

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    );
  });
}

async function start(res: Response, user: string) {
  const token = randomBytes(32).toString("hex");
  await db.query(
    "DELETE FROM sessions WHERE token_hash=$1 OR expires_at<=now()",
    [res.locals.tokenHash],
  );
  await db.query("INSERT INTO sessions(token_hash,account) VALUES($1,$2)", [
    digest(token),
    user,
  ]);
  res
    .cookie("folio", token, { ...cookie, maxAge: 7 * 86400000 })
    .json({ user });
}

export const auth = Router();
auth.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.locals.tokenHash = digest(req.signedCookies.folio || "");
  if (req.get("sec-fetch-site") === "cross-site" && req.method !== "GET")
    return res.sendStatus(403);
  next();
});
auth.post("/session", async (req, res) => {
  const { user } = z.object({ user: z.enum(demos) }).parse(req.body);
  await start(res, user);
});
auth.delete("/session", async (req, res) => {
  await db.query("DELETE FROM sessions WHERE token_hash=$1", [
    res.locals.tokenHash,
  ]);
  res.clearCookie("folio", { path: "/" }).json({ user: null });
});

// Bound concurrent memory-intensive password operations per process.
let active = 0;
auth.post(["/register", "/login"], async (req, res) => {
  const input = credentials.safeParse(req.body);
  if (!input.success)
    return res
      .status(400)
      .json({
        error: "Use a valid email and a password of 12–128 characters.",
      });
  const { email, password } = input.data;
  if (active >= 4)
    return res
      .status(429)
      .json({ error: "Please wait a moment and try again." });
  active++;
  try {
    if (req.path === "/register") {
      const name = z.string().trim().min(1).max(60).parse(req.body.name);
      const salt = randomBytes(16).toString("hex");
      const key = await derive(password, salt);
      const id = randomUUID();
      const result = await db.query(
        "INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING",
        [id, name, email, salt + ":" + key.toString("hex")],
      );
      if (!result.rowCount)
        return res
          .status(409)
          .json({ error: "Email already registered. Try signing in." });
      return await start(res, id);
    }
    const { rows } = await db.query(
      "SELECT id,password_hash FROM users WHERE email=$1",
      [email],
    );
    const [salt, hash] = rows[0]?.password_hash.split(":") ?? ["unknown", ""];
    const key = await derive(password, salt);
    if (!hash || !timingSafeEqual(key, Buffer.from(hash, "hex")))
      return res.status(401).json({ error: "Incorrect email or password." });
    await start(res, rows[0].id);
  } finally {
    active--;
  }
});
auth.use(async (req, res, next) => {
  const { rows } = await db.query(
    "SELECT account FROM sessions WHERE token_hash=$1 AND expires_at>now()",
    [res.locals.tokenHash],
  );
  res.locals.user = rows[0]?.account ?? null;
  next();
});
auth.get("/session", async (req, res) => {
  const user = res.locals.user;
  const users = (
    await db.query(
      "SELECT id,name,email IS NULL AS demo FROM users WHERE id=ANY($1::text[]) OR id=$2 ORDER BY name",
      [demos, user],
    )
  ).rows;
  res.json({ users, user });
});
auth.use((req, res, next) => {
  if (!res.locals.user)
    return res.status(401).json({ error: "Sign in to access documents." });
  next();
});
