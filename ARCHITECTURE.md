# Architecture and scope

**Local implementation · 4–6 hour timebox**

The first milestone is a complete round trip. Alex creates and saves a formatted document, Sarah opens it with the granted permissions, and Alex sees Sarah's saved edits after reopening. This exercises the editor, persistence, and access rules together.

## Application boundaries

- **Next.js** renders the dashboard, document editor, and sharing dialog. Tiptap manages rich text. The browser sends structured document JSON to the API.
- **Express** resolves the active account from a server-managed session, validates requests, enforces access, and processes imports. A same-origin proxy for `/api` keeps browser session handling simple.
- **Parameterized SQL via node-postgres and PostgreSQL** store documents and permissions. A separate API adds a deployment step, but keeps authorization and conversion logic in one service that can be tested independently.

## Data and access

| Record | Important fields and constraints |
| --- | --- |
| User | ID, name, unique normalized email and salted scrypt password hash for registered accounts |
| Session | SHA-256 digest of a random token, account ID and expiry |
| Document | ID, owner ID, title, JSONB content, integer version, last update time |
| DocumentPermission | Document ID, user ID, role. One row per document and recipient |

Ownership comes from the document. A permission row grants viewer or editor access. A document link identifies a document and conveys no permission by itself.

| Action | Owner | Editor | Viewer |
| --- | --- | --- | --- |
| Read | Yes | Yes | Yes |
| Edit content and title | Yes | Yes | No |
| Grant, change, or revoke access | Yes | No | No |

The API derives ownership from the session on creation. It filters dashboard results and checks access on every document request, including saves after revocation. Switching accounts must clear cached documents. Seeded identities make review quick but offer no identity verification.

The browser receives a signed HTTP-only session cookie with a seven-day lifetime. Production requires HTTPS. Sign-out removes the database session. Anonymous requests can list the three demo names and start a session, but document routes require a session. Only the three seeded IDs qualify for one-click access. Email ownership is unverified. Before accepting sensitive content, add verification, password recovery and per-client rate limits.

## Saving and concurrent edits

The editor requests a short-lived, single-use ticket through the authenticated document route. An Express-hosted WebSocket server checks the ticket origin and database session. It checks permissions on writes, access changes and periodic heartbeats. Participant names come from the session account. Cursors are transient.

The first live connection initializes Yjs state from existing JSON. Tiptap edits a shared XML fragment. A shared map holds the title, so concurrent renames resolve to one value. Each tab batches changes, allows one update in flight and replays unacknowledged updates after reconnecting. Unsent changes are held in memory.

One API instance serializes joins and commits per document. Each commit applies a Yjs update to the stored state, validates the resulting Tiptap document and writes binary state, JSON, title and version together before acknowledging. Legacy versioned PUTs return HTTP 409 once live state exists. This design reads and rewrites a full snapshot per batch, so large documents need load testing before scaling.

## PDF export

The authenticated PDF route reads the saved snapshot, escapes text and renders supported formatting through a fixed HTML template. Chromium runs with page scripts and network requests disabled. The API limits concurrent renders to two and closes the browser after each export.

## Import pipeline

Accept one multipart file on the import route. Multer buffers up to 5,000,000 bytes in memory. Enforce the same limit in the picker and allow space for multipart headers in the deployment proxy. Return HTTP 413 for oversized files.

Validate the extension and decoded content, convert only supported constructs, and validate the resulting Tiptap structure before inserting a document. Apply the same schema checks to editor saves. A failed import should leave no document behind.

In-memory processing avoids persistent disk and object storage. The limit is per file. Concurrent uploads and expanded JSON can consume more memory, so test the largest accepted import through editing and saving on the deployed service.

## Delivery priorities

The integration tests cover ownership, viewer restrictions, revocation, stale writes, Markdown conversion, and upload limits. Playwright exercises the app through the same proxy the browser uses.

DOCX conversion and attachment storage are deferred. The demo account switcher is suitable only for sample data. Import conversion runs in the API process and has a 50,000-line cap. Before a public rollout, isolate expensive parsing, bound concurrent uploads, and add real identity verification.
