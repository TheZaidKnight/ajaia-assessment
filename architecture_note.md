# Architecture Note

## Stack Choices & Why
- **Next.js (App Router) + TypeScript + Tailwind CSS:** Single repository for UI and backend API routes, zero CORS friction, strict typing across client/server boundaries, and seamless deployment to Vercel.
- **Tiptap:** Provides clean, extensible rich-text editing (Bold, Italic, Underline, H1/H2, Lists) with modern keyboard shortcuts and structured HTML persistence without the legacy quirks of `contentEditable`.
- **Supabase (PostgreSQL):** Serverless Vercel deployments are ephemeral and do not persist local SQLite files. Supabase provides reliable, free-tier PostgreSQL persistence across refreshes and deployments.
- **Vercel:** Zero-config CI/CD directly from GitHub with straightforward environment variable management.
- **Vitest:** Fast, TypeScript-native unit test runner for verifying core business logic (permissions and file parsing) without browser overhead.

## Data Model
- `users`: Seeded demo accounts (`id`, `email`, `password_hash`, `name`).
- `documents`: Stores `id`, `title`, `content_html`, `owner_id`, `created_at`, `updated_at`.
- `document_shares`: Join table linking `document_id` and `shared_with_user_id` to track explicit sharing grants.

## Auth & Server-Side Access Control
- Authentication uses signed HTTP-only cookies verified against `SESSION_SECRET`.
- The Supabase `service_role` key is strictly server-side and never exposed to client bundles.
- Every document and share API route (`GET`, `PATCH`, `DELETE`, `share`, `upload`) resolves the authenticated actor and enforces centralized permission helpers (`src/lib/access-control.ts`):
  - **Owner:** Full read, edit, rename, delete, and share/revoke access.
  - **Shared User:** Read and edit content only (title is read-only; no Share or Delete actions).
  - **Unshared / Unauthenticated User:** Denied (`401`/`403`/`404`).

## File Upload Pipeline
- Validates file extension (`.txt`, `.md` case-insensitively), non-empty size, maximum size (`2 MB` / `413`), and rejects disguised binary payloads.
- Escapes plain text for `.txt` and sanitizes parsed HTML for `.md` to prevent XSS before inserting into Supabase and redirecting to `/docs/[id]`.

## Intentional Scope Cuts (4–6 Hour Timebox)
| Deprioritized Feature | Why It Was Cut |
| :--- | :--- |
| **Real-time CRDT / WebSockets (Yjs)** | High complexity for a 4–6 hr build; debounced auto-save + manual Save delivers a reliable editing experience without risking sync bugs. |
| **`.docx` / `.pdf` Parsing** | Requires heavy server-side binary parsers with fragile formatting edge cases; `.txt` and `.md` cover the core import workflow cleanly. |
| **Comments & Suggestion Mode** | Adds significant schema and UI surface area; prioritized core CRUD, sharing isolation, and security validation first. |
| **Enterprise RBAC / SSO** | Out of scope for an internal prototype; owner vs. shared collaborator demonstrates clear access intent. |
| **Full Playwright E2E Suite** | Unit tests covering access control and file parsing/security provide the highest signal per minute invested. |