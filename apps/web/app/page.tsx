"use client";
import { Suspense, useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { LoadingScreen, Spinner } from "./progress";
import {
  Layers,
  Files,
  FileText,
  Users,
  Plus,
  Upload,
  Search,
  ChevronsUpDown,
  ArrowUpRight,
  FilePlus2,
} from "lucide-react";
import {
  api,
  message,
  type Summary,
  type Session,
  type DocumentData,
} from "./api";
import Editor from "./editor";
import Login from "./login";

const views = ["All documents", "My documents", "Shared with me"];
const icons = [Files, FileText, Users];
export default function Home() {
  return (
    <Suspense fallback={<LoadingScreen editor={false} />}>
      <Workspace />
    </Suspense>
  );
}

function Workspace() {
  const id = useSearchParams().get("doc");
  const [session, setSession] = useState<Session>();
  const [docs, setDocs] = useState<Summary[]>([]);
  const [doc, setDoc] = useState<DocumentData>();
  const [view, setView] = useState(0);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<
    "switch" | "new" | "blank" | "import" | "upload" | ""
  >("");
  const importSource = useRef<"import" | "upload">("import");
  const busy = Boolean(pending);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    async function load() {
      const account = await api<Session>("session");
      if (!account.user) return setSession(account);
      if (id) setDoc(await api<DocumentData>("docs/" + encodeURIComponent(id)));
      else setDocs(await api<Summary[]>("docs"));
      setSession(account);
    }
    load().catch((e) => setError(message(e)));
  }, [id]);
  function pickFile(source: "import" | "upload") {
    importSource.current = source;
    file.current?.click();
  }
  async function create(
    source: "new" | "blank" | "import" | "upload",
    input?: File,
  ) {
    setPending(source);
    setError("");
    try {
      let data;
      if (input) {
        if (input.size > 5_000_000) throw Error("File exceeds 5 MB");
        data = new FormData();
        data.append("file", input);
      }
      const result = await api<{ id: string }>("docs", "POST", data);
      location.assign("?doc=" + result.id);
    } catch (e) {
      setError(message(e));
      setPending("");
    }
  }
  if (pending === "switch" || (!session && !error))
    return <LoadingScreen editor={Boolean(id)} />;
  if (!session)
    return (
      <main className="loading">
        <p role="alert">{error}</p>
        <a href="/">Back to workspace</a>
      </main>
    );
  if (!session.user) return <Login demos={session.users} />;
  if (doc) return <Editor initial={doc} session={session} />;
  const user = session.users.find((u) => u.id === session.user)!;
  const filtered = docs.filter(
    (d) =>
      (!view || (view === 1) === (d.role === "owner")) &&
      d.title.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className="workspace">
      <aside>
        <div className="brand">
          <Layers />
          Folio
        </div>
        <button
          className="primary"
          disabled={busy}
          onClick={() => create("new")}
        >
          {pending === "new" ? <Spinner label="Creating document" /> : <Plus />}
          New document
        </button>
        <button
          className="import"
          disabled={busy}
          onClick={() => pickFile("import")}
        >
          {pending === "import" ? (
            <Spinner label="Importing file" />
          ) : (
            <Upload />
          )}
          Import file
        </button>
        <small>.txt or .md · 5 MB max</small>
        <input
          hidden
          type="file"
          accept=".txt,.md"
          ref={file}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) create(importSource.current, f);
            e.target.value = "";
          }}
        />
        <nav>
          {views.map((v, i) => {
            const Icon = icons[i];
            return (
              <button
                key={v}
                className={view === i ? "active" : ""}
                onClick={() => {
                  setView(i);
                  setQuery("");
                }}
              >
                <Icon />
                {v}
              </button>
            );
          })}
        </nav>
        <label className="profile">
          <b>
            {user.name
              .split(" ")
              .filter(Boolean)
              .slice(0, 2)
              .map((s) => s[0])
              .join("")}
          </b>
          <span>
            {user.name}
            <small>{user.demo ? "Demo account" : "Personal account"}</small>
          </span>
          {user.demo && (
            <>
              <ChevronsUpDown />
              <select
                aria-label="Switch account"
                disabled={busy}
                value={user.id}
                onChange={async (e) => {
                  try {
                    setPending("switch");
                    await api("session", "POST", { user: e.target.value });
                    location.reload();
                  } catch (e) {
                    setPending("");
                    setError(message(e));
                  }
                }}
              >
                {session.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </>
          )}
        </label>
        <button
          className="signout"
          disabled={busy}
          onClick={async () => {
            setPending("switch");
            try {
              await api("session", "DELETE");
              location.replace("/");
            } catch (e) {
              setPending("");
              setError(message(e));
            }
          }}
        >
          Sign out
        </button>
      </aside>
      <main className="dashboard">
        <header>
          <h1>{views[view]}</h1>
          <label className="search">
            <Search />
            <input
              placeholder="Search documents"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </header>
        {error && <p role="alert">{error}</p>}
        {!query && view !== 2 && (
          <>
            <h2>Start writing</h2>
            <div className="cards">
              <button disabled={busy} onClick={() => create("blank")}>
                <FilePlus2 />
                <span>Blank document</span>
                {pending === "blank" ? (
                  <Spinner label="Creating document" />
                ) : (
                  <ArrowUpRight />
                )}
              </button>
              <button disabled={busy} onClick={() => pickFile("upload")}>
                <Upload />
                <span>
                  Import a file<small>.txt or .md · Up to 5 MB</small>
                </span>
                {pending === "upload" ? (
                  <Spinner label="Importing file" />
                ) : (
                  <ArrowUpRight />
                )}
              </button>
            </div>
          </>
        )}
        <h2>{query ? "Search results" : "Recently updated"}</h2>
        <div className="row heading">
          <span>Name</span>
          <span>Owner</span>
          <span>Last edited</span>
        </div>
        {filtered.map((d) => (
          <a className="row" href={"?doc=" + d.id} key={d.id}>
            <span>
              <FileText />
              <strong>{d.title}</strong>
              {d.role !== "owner" && <em>{d.role}</em>}
            </span>
            <span>{d.owner === user.id ? "You" : d.ownerName}</span>
            <span>
              {new Date(d.updated).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </a>
        ))}
        {!filtered.length && (
          <p className="empty">
            {query
              ? "No matching documents"
              : view === 2
                ? "Documents teammates share with you will appear here."
                : "Create or import your first document above."}
          </p>
        )}
      </main>
    </div>
  );
}
