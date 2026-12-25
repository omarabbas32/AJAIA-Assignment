import multer from "multer";
import { marked, type Token } from "marked";
import { extname, basename } from "node:path";
import { getSchema, type JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";

// Busboy signals the limit on reaching the threshold.
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5_000_001, files: 1, fields: 0 },
}).single("file");
export const schema = getSchema([StarterKit.configure({ link: false })]);
export class InvalidDocument extends Error {}

export function validate(value: unknown) {
  try {
    const doc = schema.nodeFromJSON(value);
    if (doc.type !== schema.topNodeType) throw Error();
    doc.check();
    return doc.toJSON();
  } catch {
    throw new InvalidDocument("Unsupported document structure");
  }
}

function inline(
  tokens: Token[],
  marks: { type: string }[] = [],
): JSONContent[] {
  return tokens.flatMap((token): JSONContent[] => {
    if (token.type === "strong" || token.type === "em") {
      return inline(token.tokens ?? [], [
        ...marks,
        { type: token.type === "strong" ? "bold" : "italic" },
      ]);
    }
    if (token.type === "br") return [{ type: "hardBreak" }];
    const text = token.type === "text" ? token.text : token.raw;
    return text ? [{ type: "text", text, marks }] : [];
  });
}

function blocks(tokens: Token[]): JSONContent[] {
  return tokens.flatMap((token): JSONContent[] => {
    switch (token.type) {
      case "space":
        return [];
      case "heading":
        return [
          {
            type: "heading",
            attrs: { level: token.depth },
            content: inline(token.tokens ?? []),
          },
        ];
      case "list":
        return [
          {
            type: token.ordered ? "orderedList" : "bulletList",
            content: token.items.map((item: { tokens: Token[] }) => {
              const content = blocks(item.tokens);
              if (content[0]?.type !== "paragraph")
                content.unshift({ type: "paragraph" });
              return { type: "listItem", content };
            }),
          },
        ];
      default:
        return [
          {
            type: "paragraph",
            content: inline(("tokens" in token && token.tokens) || [token]),
          },
        ];
    }
  });
}

export function parseFile(file?: Express.Multer.File) {
  if (!file) throw new InvalidDocument("Choose a file");
  if (file.size > 5_000_000) throw new multer.MulterError("LIMIT_FILE_SIZE");
  const ext = extname(file.originalname);
  if (![".md", ".txt"].includes(ext.toLowerCase()))
    throw new InvalidDocument("Choose a .txt or .md file");
  let text: string;
  try {
    text = new TextDecoder("utf8", { fatal: true }).decode(file.buffer);
  } catch {
    throw new InvalidDocument("Use UTF-8 text");
  }
  if (!text.trim() || text.includes("\0"))
    throw new InvalidDocument("Choose a non-empty text file");
  if (text.split(/\r\n?|\n/, 50001).length > 50000)
    throw new InvalidDocument("Limit imports to 50,000 lines");
  const content =
    ext.toLowerCase() === ".md"
      ? blocks(marked.lexer(text))
      : text.split(/\r\n?|\n/).map((line) => ({
          type: "paragraph",
          content: line ? [{ type: "text", text: line }] : [],
        }));
  return {
    title: basename(file.originalname, ext).trim().slice(0, 160) || "Untitled",
    content: validate({ type: "doc", content }),
  };
}
