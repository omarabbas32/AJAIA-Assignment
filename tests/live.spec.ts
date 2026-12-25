import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("merge live edits, download the saved PDF and enforce access changes", async ({
  page,
  browser,
}) => {
  const base = process.env.TEST_URL || "http://localhost:3000";
  const other = await browser.newPage();
  const owner = page.request;
  const guest = other.request;
  await owner.post(base + "/api/session", { data: { user: "alex" } });
  await guest.post(base + "/api/session", { data: { user: "sarah" } });
  const { id } = await (await owner.post(base + "/api/docs")).json();
  const path = base + "/api/docs/" + id;
  const grant = async (role: string) =>
    expect(
      (
        await owner.put(path + "/access", {
          data: { recipient: "sarah", role },
        })
      ).ok(),
    ).toBeTruthy();
  expect((await guest.get(path + "/pdf")).status()).toBe(404);
  await grant("editor");
  await Promise.all([page, other].map((p) => p.goto(base + "/?doc=" + id)));
  await expect(page.getByTitle("Sarah Chen")).toBeVisible({ timeout: 15000 });
  const a = page.locator(".tiptap"),
    b = other.locator(".tiptap");
  await Promise.all([a.click(), b.click()]);
  await Promise.all([
    page.keyboard.insertText("Morning"),
    other.keyboard.insertText("Evening"),
  ]);
  await expect(a).toContainText("Evening");
  await expect(b).toContainText("Morning");
  await expect(page.locator(".collaboration-carets__label")).toContainText(
    "Sarah",
  );
  await page.getByLabel("Document title").fill("Shared notes");
  const download = page.waitForEvent("download");
  await page.getByLabel("Export PDF").click();
  const pdf = await download;
  expect(pdf.suggestedFilename()).toBe("Shared notes.pdf");
  expect((await readFile(await pdf.path())).subarray(0, 5).toString()).toBe(
    "%PDF-",
  );
  await expect(other.getByLabel("Document title")).toHaveValue("Shared notes");
  await grant("viewer");
  await expect(b).toHaveAttribute("contenteditable", "false");
  await a.press("End");
  await a.pressSequentially("!");
  await expect(b).toContainText("!");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(a).toContainText("Evening");
  await expect(a).toContainText("Morning");
  expect((await guest.get(path + "/pdf")).headers()["content-type"]).toContain(
    "application/pdf",
  );
  await grant("none");
  await expect(other.getByText("Document access ended.")).toBeVisible();
  expect((await guest.get(path + "/pdf")).status()).toBe(404);
  await other.close();
});

test("replays unsaved changes after the socket reconnects", async ({
  page,
}) => {
  const base = process.env.TEST_URL || "http://localhost:3000";
  await page.request.post(base + "/api/session", { data: { user: "alex" } });
  const { id } = await (await page.request.post(base + "/api/docs")).json();
  let drop = true;
  await page.routeWebSocket(/\/api\/live\?/, (socket) => {
    const server = socket.connectToServer();
    socket.onMessage((data) => {
      if (drop && typeof data !== "string") {
        drop = false;
        void socket.close({ code: 1012 });
        return;
      }
      server.send(data);
    });
  });
  await page.goto(base + "/?doc=" + id);
  const editor = page.locator(".tiptap");
  await editor.click();
  await page.keyboard.insertText("Keep my draft");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({
    timeout: 15000,
  });
  expect(drop).toBe(false);
  await page.reload();
  await expect(editor).toContainText("Keep my draft");
});
