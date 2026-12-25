# Ajaia assignment · Ajaia Docs

[Source repository](https://github.com/omarabbas32/AJAIA-Assignment) · [Local setup and walkthrough](README.md)

## Included

- `apps/web` contains the Next.js dashboard, Tiptap editor, account switcher, and sharing controls.
- `apps/api` contains Express routes, live editing, PDF rendering, file conversion, PostgreSQL schema and seed data, an environment template and integration tests.
- `tests` and `playwright.config.ts` contain browser tests for editing, live collaboration, PDF export, loading and authentication.
- npm workspace files, lockfile, Git configuration files, and `compose.yaml` support local setup.
- [README](README.md), [architecture](ARCHITECTURE.md), [AI workflow](AI_WORKFLOW.md), and this inventory document the build.
- The [video script](docs/video-script.md) includes a timed demo and code references.

## Review status

Local testing passed with PostgreSQL 18 and Edge. Register with an email and password or select Alex Morgan, Sarah Chen or James Wilson for one-click demo access. Demo identities are public to everyone using the app.

Documents support live editing, participant cursors and PDF export. Reconnecting tabs retain pending changes in memory. Closing a tab before saving can lose changes. Imports support UTF-8 TXT and Markdown up to 5 MB and 50,000 lines.

## Remaining work

Public deployment, the 3–5 minute recording, its link in WALKTHROUGH.txt, and the shared Google Drive folder are pending. The Docker setup needs a clean-machine check.

With another 2–4 hours after delivery, prioritize draft recovery scoped to the active account and document, then test interrupted saves and revocation across tabs.
