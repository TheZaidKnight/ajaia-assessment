# AI-Native Workflow Note

## Tools Used
- **Google Antigravity (Primary Coding Agent):** Used inside the local workspace for scaffolding the Next.js project structure, generating API routes, building the `/login`, `/dashboard`, and `/docs/[id]` UI flows, and writing the initial Vitest test suites.
- **Gemini (Architectural Planning & Review):** Used to decompose the assignment prompt into a 4–6 hour MVP plan, draft the initial Antigravity prompt, troubleshoot database permission errors, expand unit test edge cases, and polish the final submission documentation.

## Where AI Materially Sped Up Execution
- Rapidly decomposed the open-ended prompt into a minimal vertical slice (`PLAN.md`), folder layout, and `supabase/schema.sql` with seeded users and sample docs.
- Generated the Tiptap rich-text editor toolbar, debounced auto-save indicator, and Tailwind UI layouts in a single cohesive pass.
- Scaffolded the centralized `access-control.ts` and `file-parser.ts` modules along with baseline Vitest tests, freeing time for thorough manual verification and edge-case testing.

## What I Adjusted, Fixed, or Rejected
- **Supabase `service_role` Permission Issue:** Hit `permission denied for table users` during initial login testing. Diagnosed the `.env.local` key configuration and applied explicit `GRANT` statements in Supabase SQL Editor, then restarted the Next.js dev server to reload environment variables.
- **Strict Scope Enforcement:** Kept AI agents from over-engineering WebSockets/CRDTs, `.docx` binary parsing, or comment threads so the core CRUD, upload, and sharing flows shipped cleanly within the timebox.
- **Expanded Edge-Case Tests:** After the initial AI-generated Vitest tests passed (11 tests), I extended both test files to verify additional cases: multiple shared users, private documents with empty share lists, `403` precedence over self-share/duplicate checks, malformed password hashes, `CRLF` line endings, uppercase extensions (`.TXT`/`.MD`), ordered lists, POSIX paths, and exact 2 MB boundary acceptance.
- **Oversized Upload Verification:** Generated a dedicated `> 2 MB` `.md` test file (`2.20 MiB`) to confirm both client-side and server-side rejection behavior in a real browser.

## How I Verified Correctness & Reliability
1. **End-to-End Manual Flows (Local & Live):**
   - Verified **Owned by me** vs. **Shared with me** separation on Alice's dashboard.
   - Tested creating, editing with every Tiptap toolbar control, auto-save (`Saving… → Saved`), renaming, and delete confirmation.
   - Tested invalid extensions (`.docx`/`.pdf`), oversized (`> 2 MB`) files, and valid `.txt`/`.md` imports.
   - Verified cross-user sharing isolation: Alice shares with Carol $\rightarrow$ Carol edits content (title read-only, no Share/Delete) $\rightarrow$ Alice revokes Carol $\rightarrow$ Carol sees **Access denied** on reload.
2. **Automated Tests:** Ran `npx vitest run` to confirm all access-control and file-parser unit tests pass.
3. **Production Deployment Check:** Smoke-tested the live Vercel URL against the same Supabase backend to ensure environment variables and persistence worked outside localhost.