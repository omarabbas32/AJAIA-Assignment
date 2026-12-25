# AJAIA-Assignment

**Planning draft.** This repository currently contains the project notes. The application, tests, and deployment are pending.

The goal is to let a teammate create or import a document, edit it in the browser, and share it with another teammate who can reopen it later.

## Planned reviewer walkthrough

1. Choose Alex in the demo account switcher. Create a blank document and rename it.
2. Add a heading, bold, italic, underlined text, and a list. Wait for **Saved**, refresh, and reopen the document to check the formatting.
3. Import a Markdown file. Check that it opens as a separate editable document and the first document is unchanged.
4. Share the imported document with Sarah as a viewer. Switch to Sarah and open **Shared with me**. Check that the document is read-only.
5. Switch back to Alex and grant Sarah editor access. Edit as Sarah, wait for **Saved**, then reopen as Alex to verify the change.
6. Revoke Sarah's access and try opening the same link as Sarah.

The proposed demo accounts are Alex Morgan, Sarah Chen, and James Wilson. Anyone using the switcher can act as any demo user. Use sample data only.

## File import

The proposed file picker will display **Import one .txt or .md file, up to 5 MB**.

- The limit includes files of exactly 5,000,000 bytes. It applies to file content, excluding multipart request overhead.
- Use UTF-8 text. Empty files, binary content, and unsupported formats such as DOCX and PDF will be rejected.
- Plain text keeps line breaks. Markdown supports headings, emphasis, bold text, and lists. Raw HTML will be treated as text.
- Each successful import creates a new private document named after the file. The original file is discarded after conversion.

## Local development

The planned stack uses Node.js, npm workspaces, Next.js, Express, Prisma, and PostgreSQL. Local development will use Docker Compose for PostgreSQL or an existing PostgreSQL instance.

The commands below define the intended setup. **They are not runnable yet.** The workspace scripts, environment template, and Compose configuration still need to be created and verified on a clean checkout.

```powershell
npm ci
Copy-Item apps/api/.env.example apps/api/.env
docker compose up -d db
npm run db:migrate
npm run db:seed
npm run dev
```

The API environment template should provide a local `DATABASE_URL` matching Compose and instructions for setting `SESSION_SECRET`. Keep both values server-side. When using an existing database, set its connection string and skip the Compose step.

The target local address is `http://localhost:3000`. The planned test command is `npm test`.

See the [architecture](ARCHITECTURE.md), [AI workflow](AI_WORKFLOW.md), and [submission inventory](SUBMISSION.md).
