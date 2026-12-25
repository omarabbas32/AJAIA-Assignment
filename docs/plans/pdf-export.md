# PDF export

**Status** — Implemented with follow-up checks below · **Estimate** — 1–2 hours for the initial export path

Owners, editors and viewers can download formatted PDFs. The [collaboration plan](real-time-collaboration.md) describes how the editor keeps the saved snapshot current.

## 1. Render a saved document

- [x] Add `GET /api/docs/:id/pdf` through the existing [document access checks](../../apps/api/src/app.ts). Read title and content together so the filename and body reflect the same revision.
- [x] Convert validated Tiptap JSON to HTML with the same supported nodes and marks as the [import pipeline](../../apps/api/src/import.ts). Escape user text and title. Treat imported HTML as text.
- [x] Render a standalone print template using server-side Playwright Chromium. Use A4 pages, readable margins and local fonts. Preserve headings, emphasis, underline, nested lists and line breaks. Wrap long words and code blocks.
- [x] Disable page scripts and external requests. Bound concurrent renders, set a timeout and close each browser context on success or failure.
- [x] Return PDF bytes with `Content-Type: application/pdf`, a safe attachment filename derived from the title, and private, no-store caching. Fall back to `Untitled.pdf`.

## 2. Add the download action

- [x] Place **Export PDF** beside Share in the [editor header](../../apps/web/app/editor.tsx). Keep it available when Share is hidden for editors and viewers.
- [x] Flush pending edits and wait for the latest save acknowledgement before requesting the PDF. If saving fails or conflicts, keep the draft visible and explain how to retry.
- [x] Show progress, prevent duplicate downloads and restore the button after errors. Release temporary browser object URLs after download.
- [x] Document the API runtime dependency, Chromium installation and required fonts in the [setup guide](../../README.md).

## Acceptance tests

- [ ] Verify owner, editor and viewer downloads. Anonymous, unrelated and revoked users must receive no PDF bytes.
- [ ] Click export immediately after typing. Confirm the downloaded file includes the edit and uses the current title. Simulate a failed save and verify no stale download starts.
- [ ] Check response headers, PDF signature, extracted text and page count. Test blank documents, Unicode titles, filename separators and a multipage Markdown import.
- [ ] Inspect page breaks, formatting and long lines. Confirm the PDF contains no toolbar, footer links, cursors, avatars or sharing controls.
- [ ] Simulate a render timeout and retry. Confirm the editor remains usable and the next export succeeds.

## Shared release check

Local checks covered the production build, API and browser suites, PDF text from two authors and a five-page A4 export. The unchecked scenarios above include additional edge cases.
