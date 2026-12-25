import { useState, useEffect, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import { LiveSession, type LiveState } from "./live";
import { Download } from "lucide-react";
import { Spinner } from "./progress";
import {
  ArrowLeft,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Heading1,
  Heading2,
  Undo,
  Redo,
  Users,
  X,
  Link,
} from "lucide-react";
import { api, message, type DocumentData, type Session } from "./api";

type Props = { initial: DocumentData; session: Session };
export default function Editor({ initial, session }: Props) {
  const [live, setLive] = useState<LiveSession>();
  const [state, setState] = useState<LiveState>();
  useEffect(() => {
    const client = new LiveSession(
      initial.id,
      session.user,
      initial.role,
      setState,
    );
    setLive(client);
    return () => client.destroy();
  }, [initial.id, session.user]);
  if (!live || !state?.ready)
    return (
      <main className="loading">
        <p role="status">{state?.error || state?.status || "Connecting…"}</p>
        <a href="/">Back to workspace</a>
      </main>
    );
  return (
    <DocumentEditor
      initial={initial}
      session={session}
      live={live}
      state={state}
    />
  );
}
function DocumentEditor({
  initial,
  session,
  live,
  state,
}: Props & { live: LiveSession; state: LiveState }) {
  const editable = state.role !== "viewer";
  const { status } = state;
  const [title, setTitle] = useState(live.meta.get("title") || "Untitled");
  const [access, setAccess] = useState(initial.grants);
  const [sharing, setSharing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false, undoRedo: false }),
      Collaboration.configure({ document: live.doc }),
      CollaborationCaret.configure({
        provider: live,
        user: {
          name: session.users.find((u) => u.id === session.user)?.name,
          color: "#15665c",
        },
      }),
    ],
    editable,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
  });
  useEffect(() => {
    const change = () => setTitle(live.meta.get("title") ?? "Untitled");
    live.meta.observe(change);
    return () => live.meta.unobserve(change);
  }, [live]);
  useEffect(() => {
    editor?.setEditable(editable, false);
  }, [editable, editor]);
  async function download() {
    setExporting(true);
    setError("");
    try {
      await live.saved();
      const response = await fetch("/api/docs/" + initial.id + "/pdf", {
        cache: "no-store",
      });
      if (!response.ok)
        throw Error(
          (await response.json().catch(() => null))?.error ||
            "PDF export failed. Please try again.",
        );
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download =
        (title.trim().replace(/[\\/:*?"<>|]/g, "_") || "Untitled") + ".pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch (e) {
      setError(message(e));
    } finally {
      setExporting(false);
    }
  }
  const actions = editor
    ? [
        {
          icon: Undo,
          label: "Undo",
          run: () => editor.chain().focus().undo().run(),
        },
        {
          icon: Redo,
          label: "Redo",
          run: () => editor.chain().focus().redo().run(),
        },
        {
          icon: Heading1,
          label: "Heading 1",
          active: editor.isActive("heading", { level: 1 }),
          run: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
        },
        {
          icon: Heading2,
          label: "Heading 2",
          active: editor.isActive("heading", { level: 2 }),
          run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
        },
        {
          icon: Bold,
          label: "Bold",
          active: editor.isActive("bold"),
          run: () => editor.chain().focus().toggleBold().run(),
        },
        {
          icon: Italic,
          label: "Italic",
          active: editor.isActive("italic"),
          run: () => editor.chain().focus().toggleItalic().run(),
        },
        {
          icon: Underline,
          label: "Underline",
          active: editor.isActive("underline"),
          run: () => editor.chain().focus().toggleUnderline().run(),
        },
        {
          icon: List,
          label: "Bulleted list",
          active: editor.isActive("bulletList"),
          run: () => editor.chain().focus().toggleBulletList().run(),
        },
        {
          icon: ListOrdered,
          label: "Numbered list",
          active: editor.isActive("orderedList"),
          run: () => editor.chain().focus().toggleOrderedList().run(),
        },
      ]
    : [];
  return (
    <main className="editor">
      <header>
        <a href="/" aria-label="All documents">
          <ArrowLeft />
        </a>
        <input
          aria-label="Document title"
          value={title}
          readOnly={!editable}
          maxLength={160}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            live.meta.set("title", e.target.value);
          }}
          onBlur={() => {
            if (editable) live.meta.set("title", title.trim() || "Untitled");
          }}
        />
        <small className="save-status" aria-live="polite">
          {status === "Saving…" && <Spinner label="Saving document" />}
          {!editable && status === "Saved" ? "View only" : status}
        </small>
        {state.people.length > 0 && (
          <div className="participants" aria-label="Other participants">
            {state.people.slice(0, 4).map(({ key, user }) => (
              <span
                key={key}
                title={user.name}
                style={{ backgroundColor: user.color }}
              >
                {user.name.slice(0, 1)}
              </span>
            ))}
            {state.people.length > 4 && (
              <small>+{state.people.length - 4}</small>
            )}
          </div>
        )}
        <button
          className="pdf"
          aria-label="Export PDF"
          title="Export PDF"
          disabled={exporting || !!state.error}
          onClick={download}
        >
          {exporting ? <Spinner label="Exporting PDF" /> : <Download />}
          <span>Export PDF</span>
        </button>
        {state.role === "owner" && (
          <button className="primary" onClick={() => setSharing(true)}>
            <Users />
            Share
          </button>
        )}
      </header>
      {(state.error || error) && <p role="alert">{state.error || error}</p>}
      {editable && (
        <div className="toolbar">
          {actions.map(({ icon: Icon, label, active, run }) => (
            <button
              key={label}
              title={label}
              aria-label={label}
              aria-pressed={active}
              onClick={run}
            >
              <Icon />
            </button>
          ))}
        </div>
      )}
      <article>
        <EditorContent editor={editor} />
      </article>
      {sharing && (
        <Sharing
          initial={{ ...initial, grants: access }}
          onChange={setAccess}
          session={session}
          close={() => setSharing(false)}
        />
      )}
    </main>
  );
}
function Sharing({
  initial,
  session,
  close,
  onChange,
}: Props & {
  onChange: (g: DocumentData["grants"]) => void;
  close: () => void;
}) {
  const [grants, setGrants] = useState(initial.grants);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [updating, setUpdating] = useState("");
  const [email, setEmail] = useState("");
  const people = [
    ...session.users,
    ...grants
      .filter((g) => !session.users.some((u) => u.id === g.recipient))
      .map((g) => ({ id: g.recipient, name: g.name })),
  ];
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  async function update(recipient: string, role: string) {
    setUpdating(recipient);
    setError("");
    try {
      const grant = await api<DocumentData["grants"][number]>(
        "docs/" + initial.id + "/access",
        "PUT",
        { recipient, role },
      );
      const next = [
        ...grants.filter((g) => g.recipient !== grant.recipient),
        ...(role === "none" ? [] : [grant]),
      ];
      setEmail("");
      setGrants(next);
      onChange(next);
    } catch (e) {
      setError(message(e));
    } finally {
      setUpdating("");
    }
  }
  return (
    <dialog ref={dialog} onClose={close}>
      <header>
        <h2>Share document</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </header>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          update(email, "viewer");
        }}
      >
        <label>
          Account email
          <input
            type="email"
            placeholder="teammate@example.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <button className="import" disabled={!!updating}>
          Add viewer
        </button>
      </form>
      <small>
        Demo accounts are public. Only share sample content with them.
      </small>
      {people.map((u) => (
        <label key={u.id}>
          {u.name}
          {updating === u.id && <Spinner label="Updating access" />}
          {u.id === initial.owner ? (
            <small>Owner</small>
          ) : (
            <select
              aria-label={u.name}
              disabled={Boolean(updating)}
              value={grants.find((g) => g.recipient === u.id)?.role || "none"}
              onChange={(e) => update(u.id, e.target.value)}
            >
              <option value="none">No access</option>
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
            </select>
          )}
        </label>
      ))}
      {error && <p role="alert">{error}</p>}
      <button
        className="import"
        onClick={() =>
          navigator.clipboard
            .writeText(location.href)
            .then(() => setCopied(true))
            .catch(() => setError("Copy the URL from your address bar"))
        }
      >
        <Link />
        {copied ? "Copied" : "Copy link"}
      </button>
      <small>Only people with access can open this link.</small>
    </dialog>
  );
}
