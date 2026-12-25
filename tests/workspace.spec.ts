import { test, expect } from "@playwright/test";
test("create, format, reopen and share read-only", async ({ page }) => {
  await page.goto(process.env.TEST_URL || "http://localhost:3000");
  await page.getByText("Blank document").click();
  const title = "Project brief " + Date.now();
  await page.getByLabel("Document title").fill(title);
  await page.locator(".tiptap").click();
  await page.getByLabel("Bold", { exact: true }).click();
  await page.keyboard.type("Review this draft");
  await page.keyboard.press("Control+a");
  await page.getByLabel("Italic", { exact: true }).click();
  const emphasis = page.locator(".tiptap em");
  await expect(emphasis).toHaveCSS("font-style", "italic");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator(".tiptap strong")).toHaveText("Review this draft");
  await expect(emphasis).toHaveCSS("font-style", "italic");
  await expect(page.locator(".tiptap strong")).toHaveCSS("font-weight", "700");
  await page.getByText("Share", { exact: true }).click();
  await page.getByLabel("Sarah Chen").selectOption("viewer");
  await expect(page.getByLabel("Sarah Chen")).toHaveValue("viewer");
  await page.getByLabel("Close").click();
  await page.getByText("Share", { exact: true }).click();
  await expect(page.getByLabel("Sarah Chen")).toHaveValue("viewer");
  await page.getByLabel("Close").click();
  await page.getByLabel("All documents").click();
  await page.getByLabel("Switch account").selectOption("sarah");
  await expect(page.locator(".profile span")).toContainText("Sarah");
  await page.getByText("Shared with me").click();
  await page.getByText(title).click();
  await expect(page.locator(".tiptap")).toHaveAttribute(
    "contenteditable",
    "false",
  );
});

test("import Markdown through the file picker", async ({ page }) => {
  await page.goto(process.env.TEST_URL || "http://localhost:3000");
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "Launch notes.md",
      mimeType: "text/markdown",
      buffer: Buffer.from(
        "# Launch notes\n\n- **Review** onboarding\n- Confirm release date",
      ),
    });
  await expect(page.getByLabel("Document title")).toHaveValue("Launch notes");
  await expect(page.locator(".tiptap li strong")).toHaveText("Review");
});
