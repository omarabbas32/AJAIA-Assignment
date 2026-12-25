import { chromium } from "playwright";
import type { RequestHandler } from "express";
import type { JSONContent } from "@tiptap/core";
import { validate } from "./import.ts";

function escape(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

// Only emit known elements. Never copy document attributes into HTML.
const tags = new Map(
  Object.entries({
    paragraph: "p",
    blockquote: "blockquote",
    orderedList: "ol",
    bulletList: "ul",
    listItem: "li",
    codeBlock: "pre",
    bold: "strong",
    italic: "em",
    underline: "u",
    strike: "s",
    code: "code",
  }),
);
function render(node: JSONContent): string {
  if (node.type === "text")
    return (node.marks ?? []).reduce(
      (body, mark) => {
        const tag = tags.get(mark.type);
        return tag ? "<" + tag + ">" + body + "</" + tag + ">" : body;
      },
      escape(node.text ?? ""),
    );
  if (node.type === "hardBreak") return "<br>";
  if (node.type === "horizontalRule") return "<hr>";
  const body = node.content?.map(render).join("") ?? "";
  if (node.type === "doc") return body;
  const tag =
    node.type === "heading"
      ? "h" +
        ([1, 2, 3, 4, 5, 6].includes(node.attrs?.level) ? node.attrs!.level : 2)
      : (tags.get(node.type ?? "") ?? "div");
  const start =
    tag === "ol" && Number.isInteger(node.attrs?.start)
      ? ' start="' + node.attrs!.start + '"'
      : "";
  return (
    "<" + tag + start + ' dir="auto">' + (body || "<br>") + "</" + tag + ">"
  );
}
let active = 0;
export const exportPdf: RequestHandler = async (_req, res) => {
  if (active >= 2)
    return res
      .status(429)
      .json({ error: "PDF export is busy. Try again shortly." });
  const { title, content } = res.locals.doc;
  const body = render(validate(content));
  active++;
  try {
    const browser = await chromium.launch({ timeout: 15000 });
    const timeout = setTimeout(
      () => void browser.close().catch(() => {}),
      30000,
    );
    try {
      const page = await browser.newPage({ javaScriptEnabled: false });
      await page.route("**/*", (route) => route.abort());
      await page.setContent(`<!doctype html><meta charset="utf-8"><title>${escape(title)}</title>
 <style>
 @page { size:A4; margin:20mm }
 body { font:12pt/1.55 Arial,sans-serif;color:#202422;overflow-wrap:anywhere;margin:0 }
 p,pre,h1,h2,h3,h4,h5,h6 { white-space:pre-wrap;orphans:2;widows:2 }
 h1,h2,h3,h4,h5,h6 { break-after:avoid;line-height:1.2 }
 li p {margin:.25em 0}
 blockquote {margin-inline:1em;border-inline-start:3px solid #ccc;padding-inline-start:1em}
 </style>${body}`);
      const pdf = await page.pdf({
        preferCSSPageSize: true,
        printBackground: true,
      });
      const name =
        title.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").trim() || "Untitled";
      res.attachment(name + ".pdf").send(pdf);
    } finally {
      clearTimeout(timeout);
      await browser.close();
    }
  } catch (e) {
    console.error(e);
    if (!res.headersSent)
      res.status(503).json({ error: "Could not create the PDF. Try again." });
  } finally {
    active--;
  }
};
