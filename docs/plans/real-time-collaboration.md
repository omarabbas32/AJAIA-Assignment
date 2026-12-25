# Real-time collaboration

**Status** — Implemented with follow-up checks below · **Estimate** — 6–10 hours before shared regression testing

Alex and Sarah should be able to edit the same document, see each other's selections, and reopen the merged result. James should be able to follow along as a viewer.

The [live save flow](../../ARCHITECTURE.md#saving-and-concurrent-edits) uses Tiptap Collaboration and Yjs with WebSockets hosted by the Express API. It reuses authenticated sessions and the existing PostgreSQL document store.

## 1. Connect and authorize

- [x] Add a WebSocket endpoint alongside [Express](../../apps/api/src/server.ts). Production forwarding was checked locally.
- [x] Reuse [session validation](../../apps/api/src/auth.ts), check the request origin and resolve the role from the requested document ID. Reject missing, expired and unauthorized sessions.
- [x] Enforce read-only access on the server. Allow viewers to receive edits and send presence updates. Reject document writes from viewers even if they bypass the UI.
- [x] Apply role changes to active connections. Disconnect revoked users and invalidate connections on sign-out, account switch or session expiry.

## 2. Persist one shared document

- [x] Extend the [PostgreSQL schema](../../apps/api/schema.sql) with binary Yjs state keyed by document ID. Start with one collaboration server.
- [x] On first open, initialize the shared body and title from existing content exactly once.
- [x] Persist Yjs state, validated Tiptap JSON, title, version and update time in one transaction. Keep the JSON snapshot available for [PDF export](pdf-export.md) and existing readers.
- [x] Prevent legacy full-document PUT requests from overwriting migrated documents. Preserve the existing version check for unmigrated documents.
- [x] Acknowledge durable saves after commit. Keep failed changes pending, retry with backoff and replay after reconnecting.

## 3. Integrate the editor and presence

- [x] Bind the [editor](../../apps/web/app/editor.tsx) to the shared body and title. Disable the old autosave queue for live documents and use collaboration-aware undo so each author undoes their own edits.
- [x] Show named cursors, colored selections and participant avatars. Use session-derived identities. Remove stale presence on disconnect and destroy providers when leaving the document.
- [x] Show connecting, reconnecting, unsaved and saved states. Keep local edits during a temporary outage and merge them after reauthorization. Warn before leaving with pending edits.
- [x] If access is lost, stop sending updates and explain what happened. Preserve a recoverable local draft for unsent edits.

## Acceptance tests

Use independent Playwright browser contexts so accounts have separate cookies.

- [ ] Alex and Sarah type concurrently in the same paragraph. Both see both contributions without reloading. Undo by Alex leaves Sarah's change intact.
- [ ] Sarah disconnects while Alex edits. After reconnecting, both see identical content and title. Restart the API after **Saved** and verify the same result.
- [ ] James sees live updates but cannot write. Promote him, downgrade him and revoke access while connected. Verify each change at the server.
- [ ] Switching documents clears participants and prevents edits appearing in the wrong document. Reloading an imported document never duplicates its contents.
- [x] Update the [architecture](../../ARCHITECTURE.md) and [reviewer walkthrough](../../README.md) with startup instructions and a two-browser demo.
