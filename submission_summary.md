# Submission Summary — Ajaia Docs

## Submission Links

* **Live Product URL (Vercel):** `https://ajaia-assessment-sandy.vercel.app/login`

* **GitHub Repository:** `https://github.com/TheZaidKnight/ajaia-assessment`

* **Walkthrough Video URL (3–5 min):** See `walkthrough_url.txt`

## Google Drive Folder Inventory

* `source_code/` (or `ajaia-docs-source.zip`) — Full source code *(excludes `node_modules/` and `.env.local`)*

* `README.md` — Local setup, environment variables, DB schema instructions, supported file types, demo credentials, and test command

* `ARCHITECTURE.md` — Stack rationale, data model, server-side access-control design, and intentional scope cuts

* `AI_WORKFLOW.md` — Tools used, acceleration points, manual adjustments, and verification strategy

* `SUBMISSION.md` — This inventory and status summary

* `walkthrough_url.txt` — Unlisted Loom/YouTube walkthrough link and live URL

## Seeded Test Accounts

All accounts use password `password123` (quick-fill buttons are provided on `/login`):

* **Alice (Owner demo):** `alice@ajaia.demo`

* **Bob (Shared demo):** `bob@ajaia.demo`

* **Carol (Share/Revoke demo):** `carol@ajaia.demo`

## Status: Working vs. Partial / Incomplete

### Working End-to-End

* Signed HTTP-only cookie authentication with demo account quick-fill login

* Dashboard separating **Owned by me** and **Shared with me** documents with badges and timestamps

* Document creation, inline/dashboard rename (owner only), delete with confirmation (owner only)

* Tiptap rich-text editor (Bold, Italic, Underline, H1/H2, Paragraph, Bullet & Ordered Lists) with debounced auto-save and manual Save indicator

* `.txt` and `.md` file upload (max 2 MB) with XSS sanitization, binary detection, extension/size validation, and error toasts

* **Export to `.md` (Stretch):** Client-side Markdown export from the `/docs/[id]` editor toolbar (available to owners and shared editors), preserving headings, lists, and inline formatting

* Sharing modal to grant/revoke access by email, enforced server-side across all API routes

* Vitest automated unit tests covering access-control rules, file-parser/validation edge cases, and Markdown export

* Persistent Supabase PostgreSQL database and live Vercel deployment

### Intentionally Deprioritized (Not Built in v1)

* Real-time multi-cursor collaboration (CRDT / WebSockets)

* Binary `.docx` / `.pdf` file import parsing

* Commenting, suggestion mode, and document version history

* Enterprise RBAC / read-only vs. editor share roles / SSO

## What I Would Build Next (With Another 2–4 Hours)

1. **Export to PDF** alongside the implemented Markdown (`.md`) export so users can share formatted, print-ready snapshots.

2. **Role-based sharing permissions** (`Viewer` vs. `Editor`) instead of a single shared-editor permission level.

3. **Document version snapshots** on manual save so collaborators can inspect and restore prior revisions.

4. **Playwright E2E tests** automating the Alice $\rightarrow$ Carol share/revoke lifecycle in CI.