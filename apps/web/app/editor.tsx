import { useState, useEffect, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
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
  const editable = initial.role !== "viewer";
  const [title, setTitle] = useState(initial.title);
  const [status, setStatus] = useState("Saved");
  const [error, setError] = useState("");
  const [access, setAccess] = useState(initial.grants);
  const [sharing, setSharing] = useState(false);
  const version = useRef(initial.version);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef(false);
  const running = useRef(false);
  const latestTitle = useRef(initial.title);
  const path = "docs/" + initial.id;
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: false })],
    content: initial.content,
    editable,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    onUpdate: () => queue(),
  });
  function queue() {
    pending.current = true;
    setStatus("Unsaved");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 700);
  }
  async function save() {
    if (!editor || running.current || !pending.current) return;
    running.current = true;
    setStatus("Saving…");
    setError("");
    try {
      while (pending.current) {
        pending.current = false;
        const result = await api<{ version: number }>(path, "PUT", {
          title: latestTitle.current.trim() || "Untitled",
          version: version.current,
          content: editor.getJSON(),
        });
        version.current = result.version;
      }
      setStatus("Saved");
    } catch (e) {
      pending.current = true;
      setStatus("Unsaved");
      setError(message(e));
    } finally {
      running.current = false;
    }
  }
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (pending.current || running.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      clearTimeout(timer.current);
    };
  }, []);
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
            latestTitle.current = e.target.value;
            setTitle(e.target.value);
            queue();
          }}
          onBlur={() => setTitle(title.trim() || "Untitled")}
        />
        <small className="save-status" aria-live="polite">
          {status === "Saving…" && <Spinner label="Saving document" />}
          {editable ? status : "View only"}
        </small>
        {initial.role === "owner" && (
          <button className="primary" onClick={() => setSharing(true)}>
            <Users />
            Share
          </button>
        )}
      </header>
      {error && (
        <p role="alert">
          {error} <button onClick={save}>Retry</button>
        </p>
      )}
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
