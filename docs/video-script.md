# Ajaia Docs · Video walkthrough

Aim for 3–4 minutes. Read the quoted lines and pause while you demonstrate each step.

## Before recording

- Open the app in two separate browser profiles so the sessions stay independent. Use Alex Morgan on the left and Sarah Chen on the right. Keep Sarah on the dashboard.
- Have a short Markdown file ready with a heading, a list, and a question about who will send the invitations. Use sample data only.
- Keep the two windows visible together. Have a PDF viewer ready and hide notifications.

## 0:00–0:25 · Introduce the app

**Show** the sign-in screen, choose Alex, and point out the dashboard.

> Hi, I'm Omar. I built Ajaia Docs so a team can write, review, and share documents in one place. I'll show you how Alex and Sarah turn a launch checklist into a finished PDF. I used Next.js for the interface, Express for the API, and PostgreSQL to store documents and permissions.

## 0:25–0:55 · Import and edit

**Show** Import file. Choose the Markdown checklist, rename it “Friday launch,” and make a phrase bold. Wait for Saved.

> Alex already has a checklist, so I'll import it. The API checks the file type and size, then converts the Markdown into a structure the Tiptap editor understands. You can see the headings and list are editable. When I make a change, Saved tells me the server has written it to the database.

## 0:55–1:25 · Share with a viewer

**Show** Share. Set Sarah to Viewer and copy the link. Open it in Sarah's window. Try typing, then change Sarah to Editor as Alex.

> Sarah can open the link, but right now she can only read. The server checks her account and permissions before accepting changes. Now I'll give her editor access. Watch the toolbar appear in Sarah's window without a refresh.

## 1:25–2:05 · Edit together

**Show** Sarah typing “Sarah will send the invitations.” As Alex, add “Deadline Friday at noon.” Point to the other person's cursor and the participant initials. Wait for Saved, then reload one window.

> Here's Sarah's answer appearing on Alex's screen. Alex can add a deadline while Sarah is still editing. I used Yjs to merge their changes and WebSockets to send updates between browsers. The server saves the shared state and a readable copy of the document together. When I reload, both contributions are still here.

## 2:05–2:35 · Explain one engineering challenge

**Show** both contributions after the reload. Optionally show the shared text initialization in `apps/api/src/live.ts`.

> One bug showed up when two people started typing in the same empty paragraph. Sometimes a character disappeared. I tracked it down to the editors creating separate text nodes. The fix was to give both editors one shared text node from the start. I repeated the test eight times at different typing speeds, and every run kept both contributions.

## 2:35–3:05 · Export the PDF

**Show** Export PDF and open the download. Point out the formatting, both edits, and the absence of editor controls.

> Export waits for pending edits to save. The API takes the saved document, converts the supported formatting into HTML, and uses Playwright to print it through Chromium. Here's the A4 PDF with Sarah's answer and Alex's deadline. The toolbar and live cursors stay out of the file.

## 3:05–3:35 · Verify access and wrap up

**Show** Alex changing Sarah to No access. Pause on Sarah's access message.

> When Alex removes access, Sarah's live connection closes. I used Codex to help plan, implement, and test the features. The tests cover permissions, simultaneous edits, reconnecting after a dropped connection, and PDF downloads. One limitation is that pending changes stay in the tab during an outage. Next, I'd add local draft recovery so users can safely close the tab while offline.

## Quick code references

| Talking point | Where to look |
| --- | --- |
| File checks and Markdown conversion | [import.ts](../apps/api/src/import.ts) |
| Tiptap, sharing, and the download button | [editor.tsx](../apps/web/app/editor.tsx) |
| Pending changes and reconnection | [Browser live session](../apps/web/app/live.ts) |
| Permissions, shared state, and database commits | [Server live session](../apps/api/src/live.ts) |
| PDF template and Chromium rendering | [pdf.ts](../apps/api/src/pdf.ts) |
| Two-browser demo and disconnect test | [live.spec.ts](../tests/live.spec.ts) |
