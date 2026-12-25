# Ajaia assignment · Folio

[Source repository](https://github.com/omarabbas32/AJAIA-Assignment) · [Local setup and walkthrough](README.md)

## Included

- `apps/web` contains the Next.js dashboard, Tiptap editor, account switcher, and sharing controls.
- `apps/api` contains Express routes, file conversion, PostgreSQL schema and seed data, environment template, and three integration tests.
- `tests` and `playwright.config.ts` contain two browser tests and their configuration.
- npm workspace files, lockfile, Git configuration files, and `compose.yaml` support local setup.
- [README](README.md), [architecture](ARCHITECTURE.md), [AI workflow](AI_WORKFLOW.md), and this inventory document the build.

## Review status

Local testing passed with PostgreSQL 18 and Edge. Alex Morgan is the default owner for new documents. Use the dashboard switcher to try Sarah Chen or James Wilson. No passwords are required. Demo identities are public to everyone using the app.

Documents support asynchronous edits, with a conflict warning on stale saves. The editor does not merge live changes or recover drafts after closing a tab. Imports support UTF-8 TXT and Markdown up to 5 MB and 50,000 lines.

## Remaining work

Public deployment, the 3–5 minute recording, its link in WALKTHROUGH.txt, and the shared Google Drive folder are pending. The Docker setup needs a clean-machine check.

With another 2–4 hours after delivery, prioritize draft recovery scoped to the active account and document, then test interrupted saves and revocation across tabs.
