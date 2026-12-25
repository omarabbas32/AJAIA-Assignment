# AI workflow

**Draft covering the planning stage only.** Update this record as implementation and testing proceed.

## Tools and contribution

OpenAI Codex helped break down the assignment, compare editor and storage options, map permissions, and draft the project documentation. It sped up planning by tracing an uploaded file from the browser through Express to an editable PostgreSQL record.

## Decisions and revisions

- Codex initially suggested a single Next.js application with route handlers. The developer preferred Next.js, Express, and PostgreSQL. The revised design assigns API and authorization logic to Express and acknowledges the extra deployment work.
- The initial feature list included DOCX. The current proposal starts with UTF-8 text and Markdown so the team can verify formatting and failure handling within the timebox.
- The developer set a 5 MB file limit. The draft interprets that as 5,000,000 bytes and calls for matching browser and server checks.

## Verification record

No application tests or browser walkthroughs have run yet. Before submission, record the actual commands, results, and any fixes prompted by these checks.

- **Correctness** — exercise access changes directly against the API and check that a rejected save leaves the database unchanged.
- **Usability** — create, format, refresh, share, and reopen a document as a second user. Check keyboard editing and saving feedback.
- **Reliability** — try imports at the size limit and one byte over, disconnect during a save, and edit the same document in two tabs.
- **Deployment** — repeat the main flow in a fresh browser session against the public URL.
