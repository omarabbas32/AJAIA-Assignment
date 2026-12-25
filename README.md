# AJAIA-Assignment · Ajaia Docs

Ajaia Docs is a collaborative document editor built with Next.js, Tiptap, Yjs, Express and PostgreSQL. Shared documents support live editing, participant cursors and PDF downloads.

## Run locally

Use Node.js 22.17+ and npm 10 with Docker Compose or a running PostgreSQL database. Run these commands from the repository root in PowerShell.

```powershell
npm ci
npx playwright install chromium --only-shell
Copy-Item apps/api/.env.example apps/api/.env
node -e "const fs=require('fs'),p='apps/api/.env';fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace('replace-me',require('crypto').randomBytes(32).toString('hex')))"
docker compose up -d --wait db
npm run db:migrate
npm run dev
```

For an existing database, skip Docker and set `DATABASE_URL` in `apps/api/.env` before migration. The migration creates tables and seeds three accounts. Keep the secret and connection string private.

Open [localhost:3000](http://localhost:3000). Next.js proxies `/api` to Express on port 4000. Set `API_ORIGIN` before building if hosting Express separately. Production sessions require HTTPS.

## Live editing and PDF export

Run the migration before upgrading. Stop older API instances before opening documents with the new editor. Use a single API process and forward WebSocket upgrades for `/api/live` alongside HTTP requests. The Next.js rewrite uses the same API origin for both.

Open a shared link in two independent browser profiles signed in as different users. Both users can see participant initials and live selections. Owners and editors can type together. Viewers can follow changes and download PDFs. Wait for **Saved** before leaving. Changes made while reconnecting stay in the current tab until the server confirms them.

Choose **Export PDF** to download the latest saved document. The API needs Playwright's Chromium headless shell and fonts for the languages used in your documents. On Linux, install the browser and system dependencies with `npx playwright install --with-deps chromium --only-shell` under the account running the API.

## Verification

- `npm test` runs integration tests against the configured database. Use a development database.
- `npm run build` checks API types and creates the production web build.
- With the app running, use `npx playwright install chromium` then `npx playwright test`. To use installed Edge instead, set `$env:BROWSER_CHANNEL='msedge'` before testing. Browser tests create sample documents.

## Signing in

Choose **New to Ajaia Docs? Create account** and enter a name, email and 12–128 character password. Registration signs you in. Use **Sign out** in the dashboard to end the session. To share with another registered user, enter their account email in Share, add them as a viewer, then adjust their role.

Alternatively, select any demo account on the sign-in screen. Anyone can use these accounts and read documents shared with them. Use sample content only. Email verification and password recovery are outside the demo scope.

When upgrading an existing deployment, stop the previous API before migrating and starting the new API. The previous session handler listed every user column and must never serve registered accounts. Run `npm run db:migrate` before starting the new API and redeploy the web app with it. Existing documents and grants are preserved.

## Reviewer walkthrough

1. Select Alex Morgan on the sign-in screen. Create a blank document and rename it.
2. Add a heading, bold, italic, underlined text, and a list. Wait for **Saved**, refresh, and reopen the document to check the formatting.
3. Import a Markdown file. Check that it opens as a separate editable document and the first document is unchanged.
4. Share the imported document with Sarah as a viewer. Switch to Sarah and open **Shared with me**. Check that the document is read-only.
5. In a separate browser profile, open the same link as Alex and grant Sarah editor access. Type in both windows and check each participant's changes. Download a PDF and verify both contributions appear.
6. Revoke Sarah's access and try opening the same link as Sarah.

The demo accounts are Alex Morgan, Sarah Chen, and James Wilson. Anyone using the switcher can act as any demo user. Use sample data only.

## File import

The file picker supports **Import one .txt or .md file, up to 5 MB**.

- The limit includes files of exactly 5,000,000 bytes. It applies to file content, excluding multipart request overhead.
- Use UTF-8 text up to 50,000 lines. Empty files, binary content, and unsupported formats such as DOCX and PDF are rejected.
- Plain text keeps line breaks. Markdown supports headings, emphasis, bold text, and lists. Raw HTML is treated as text.
- Each successful import creates a new private document named after the file. The original file is discarded after conversion.


See the [architecture](ARCHITECTURE.md), [AI workflow](AI_WORKFLOW.md), and [submission inventory](SUBMISSION.md).
