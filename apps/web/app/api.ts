import type { JSONContent } from "@tiptap/react";
export type User = { id: string; name: string; demo: boolean };
export type Session = { user: string; users: User[] };
export type Summary = {
  id: string;
  title: string;
  owner: string;
  ownerName: string;
  role: "viewer" | "editor" | "owner";
  updated: string;
};
export type DocumentData = Summary & {
  version: number;
  content: JSONContent;
  grants: { recipient: string; role: string; name: string }[];
};
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const file = body instanceof FormData;
  const response = await fetch("/api/" + path, {
    method,
    cache: "no-store",
    headers: file || !body ? {} : { "Content-Type": "application/json" },
    body: file ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw Error(
      data?.error || "Request failed. Check your access and try again.",
    );
  }
  return response.json();
}
export function message(error: unknown) {
  return error instanceof Error ? error.message : "Please try again";
}
