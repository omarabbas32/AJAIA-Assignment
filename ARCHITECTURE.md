# Architecture and scope

**Local implementation · 4–6 hour timebox**

The first milestone is a complete round trip. Alex creates and saves a formatted document, Sarah opens it with the granted permissions, and Alex sees Sarah's saved edits after reopening. This exercises the editor, persistence, and access rules together.

## Application boundaries

- **Next.js** renders the dashboard, document editor, and sharing dialog. Tiptap manages rich text. The browser sends structured document JSON to the API.
- **Express** resolves the active demo account from a server-managed session, validates requests, enforces access, and processes imports. A same-origin proxy for `/api` keeps browser session handling simple.
- **Parameterized SQL via node-postgres and PostgreSQL** store documents and permissions. A separate API adds a deployment step, but keeps authorization and conversion logic in one service that can be tested independently.

## Data and access

| Record | Important fields and constraints |
| --- | --- |
| User | ID, name |
| Document | ID, owner ID, title, JSONB content, integer version, last update time |
| DocumentPermission | Document ID, user ID, role. One row per document and recipient |

Ownership comes from the document. A permission row grants viewer or editor access. A document link identifies a document and conveys no permission by itself.

| Action | Owner | Editor | Viewer |
| --- | --- | --- | --- |
| Read | Yes | Yes | Yes |
| Edit content and title | Yes | Yes | No |
| Grant, change, or revoke access | Yes | No | No |

The API derives ownership from the session on creation. It filters dashboard results and checks access on every document request, including saves after revocation. Switching accounts must clear cached documents. Seeded identities make review quick but offer no identity verification.

## Saving and concurrent edits

Debounce edits and allow one save in flight per document. Keep subsequent edits queued. Show **Saved** only when the latest change has been acknowledged. On network failure, keep the draft in the editor and offer retry.

For concurrent edits, include the last acknowledged version with each save. Check write access and update only the matching document version in the database, incrementing it on success. If the version is stale, return HTTP 409, preserve the local draft, and let the user copy it before reloading. This avoids silent overwrites without requiring live synchronization.

## Import pipeline

Accept one multipart file on the import route. Multer buffers up to 5,000,000 bytes in memory. Enforce the same limit in the picker and allow space for multipart headers in the deployment proxy. Return HTTP 413 for oversized files.

Validate the extension and decoded content, convert only supported constructs, and validate the resulting Tiptap structure before inserting a document. Apply the same schema checks to editor saves. A failed import should leave no document behind.

In-memory processing avoids persistent disk and object storage. The limit is per file. Concurrent uploads and expanded JSON can consume more memory, so test the largest accepted import through editing and saving on the deployed service.

## Delivery priorities

The integration tests cover ownership, viewer restrictions, revocation, stale writes, Markdown conversion, and upload limits. Playwright exercises the app through the same proxy the browser uses.

Live co-editing, registration, DOCX conversion, and attachment storage are deferred. The demo account switcher is suitable only for sample data. Import conversion runs in the API process and has a 50,000-line cap. Before a public rollout, isolate expensive parsing, bound concurrent uploads, and add real identity verification.
