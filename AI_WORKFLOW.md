# AI workflow


## Tools and contribution

OpenAI Codex helped break down the assignment, compare editor and storage options, map permissions, and draft the project documentation. It sped up planning by tracing an uploaded file from the browser through Express to an editable PostgreSQL record.

## Decisions and revisions

- Codex initially suggested a single Next.js application with route handlers. The developer preferred Next.js, Express, and PostgreSQL. The revised design assigns API and authorization logic to Express and acknowledges the extra deployment work.
- The initial feature list included DOCX. The implementation starts with UTF-8 text and Markdown so the team can verify formatting and failure handling within the timebox.
- The developer set a 5 MB file limit. The implementation uses 5,000,000 bytes in the browser and server.

## Verification record

Codex implemented the API, UI, and tests. It used direct PostgreSQL queries instead of the proposed Prisma layer to keep the schema and conditional writes easy to inspect.

- The initial file-size test caught an off-by-one error. An explicit byte count now supplements the multipart limit. The API suite verifies both 5,000,000 and 5,000,001 bytes.
- The first browser run exposed a mismatch between the Next.js proxy and Express. Mounting Express under /api fixed it. Playwright then verified formatting after reload, viewer access in another account, reopening the sharing dialog, and Markdown import in Edge.
- API type checking and the production Next.js build passed. Local verification used PostgreSQL 18 because Docker Desktop was offline. Clean Docker setup and public deployment remain unverified.
- Codex implemented live editing with Yjs and WebSockets, plus server-side PDF export. A two-browser test exposed a missing character during simultaneous typing in an empty paragraph. Initializing a shared text node preserved both contributions across eight repeat runs. A separate test dropped the socket during a save and confirmed that the pending edit survived reconnection and reload.
