import { test, expect } from "@playwright/test";
import * as Y from "yjs";

test("shows loading feedback and recovers from failed actions", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const user = { id: "alex", name: "Alex Morgan" };
  const doc = {
    id: "example",
    owner: user.id,
    title: "Notes",
    role: "owner",
    updated: new Date().toISOString(),
    grants: [],
    version: 1,
    content: { type: "doc", content: [{ type: "paragraph" }] },
  };
  await page.routeWebSocket(/\/api\/live\?/, (socket) => {
    const shared = new Y.Doc();
    shared.getMap("meta").set("title", doc.title);
    socket.send(Buffer.from(Y.encodeStateAsUpdate(shared)));
    socket.onMessage(async (data) => {
      if (typeof data === "string") return;
      await page.locator(".save-status .spinner").waitFor();
      socket.send(JSON.stringify({ saved: true }));
    });
  });
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    // Keep responses pending until the corresponding indicator is visible.
    if (path === "/api/session") {
      await page.locator(".skeleton").waitFor();
      return route.fulfill({ json: { user: user.id, users: [user] } });
    }
    if (path.endsWith("/live"))
      return route.fulfill({ json: { user: user.id, ticket: "mock" } });
    if (request.method() === "POST") {
      await page.locator("button .spinner").waitFor();
      return route.fulfill({ status: 400, json: { error: "Try again" } });
    }
    return route.fulfill({ json: path === "/api/docs" ? [doc] : doc });
  });
  await page.goto(process.env.TEST_URL || "http://localhost:3000");
  await page.getByText("Blank document").click();
  await expect(page.getByText("Try again")).toBeVisible();
  await expect(page.getByText("Blank document")).toBeEnabled();
  await page.locator("a.row").click();
  await page.getByLabel("Document title").fill("Edited");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
});
