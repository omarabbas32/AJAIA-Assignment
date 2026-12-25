import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "./app.ts";
import { db } from "./db.ts";

const owner = request(app);
const created: string[] = [];
after(async () => {
  await db.query("DELETE FROM documents WHERE id=ANY($1::uuid[])", [created]);
  await db.end();
});

test("only owners manage access, revocation and version checks protect edits", async () => {
  const guest = request.agent(app);
  await guest.post("/session").send({ user: "sarah" }).expect(200);
  const {
    body: { id },
  } = await owner.post("/docs").expect(201);
  created.push(id);
  const path = "/docs/" + id;
  const grant = (role: string) =>
    owner
      .put(path + "/access")
      .send({ recipient: "sarah", role })
      .expect(200);
  await guest.get(path).expect(404);
  await grant("viewer");
  const { body: doc } = await guest.get(path).expect(200);
  doc.title = "Shared edit";
  await guest.put(path).send(doc).expect(403);
  await grant("editor");
  await guest
    .put(path + "/access")
    .send({ recipient: "james", role: "editor" })
    .expect(403);
  await guest.put(path).send(doc).expect(200);
  await owner.put(path).send(doc).expect(409);
  await grant("none");
  await guest
    .put(path)
    .send({ ...doc, title: "Denied", version: 2 })
    .expect(404);
  assert.equal((await owner.get(path)).body.title, "Shared edit");
});

test("Markdown formatting survives import and reload", async () => {
  const result = await owner
    .post("/docs")
    .attach("file", Buffer.from("# Heading\n\n**Bold**\n\n- item"), "draft.md")
    .expect(201);
  created.push(result.body.id);
  const { body } = await owner.get("/docs/" + result.body.id);
  assert.equal(body.title, "draft");
  const nodes = body.content.content;
  assert.equal(nodes[0].type, "heading");
  assert.equal(nodes[1].content[0].marks[0].type, "bold");
  assert.equal(nodes[2].type, "bulletList");
});

test("file byte limit is inclusive", async () => {
  const send = (size: number) =>
    owner.post("/docs").attach("file", Buffer.alloc(size, 97), "draft.txt");
  await send(5_000_001).expect(413);
  const result = await send(5_000_000).expect(201);
  created.push(result.body.id);
});
