# Ajaia Docs — Implementation Plan

A lightweight collaborative document editor built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Tiptap**, **Supabase (PostgreSQL)**, and **Vitest**.

---

## 1. Folder Structure

```text
ajaia-assessment/
├── PLAN.md
├── package.json
├── next.config.ts
├── tsconfig.json
├── postcss.config.mjs
├── vitest.config.ts
├── .env.example
├── .gitignore
├── supabase/
│   └── schema.sql                  # Schema, indexes, updated_at trigger, RLS, & seed data
└── src/
    ├── app/
    │   ├── layout.tsx              # Root layout & Tailwind styles
    │   ├── globals.css             # Tailwind v4 + Tiptap editor typography styles
    │   ├── page.tsx                # Redirects to /dashboard (if signed in) or /login
    │   ├── login/
    │   │   └── page.tsx            # Email/password login + quick-fill demo account buttons
    │   ├── dashboard/
    │   │   └── page.tsx            # "Owned by me" & "Shared with me" lists, New Doc, Upload .txt/.md
    │   ├── docs/
    │   │   └── [id]/
    │   │       └── page.tsx        # Inline editable title, Tiptap editor, auto-save/Save, Share modal
    │   └── api/
    │       ├── auth/
    │       │   ├── login/route.ts  # POST: verify credentials & set HTTP-only session cookie
    │       │   ├── logout/route.ts # POST: clear session cookie
    │       │   └── me/route.ts     # GET: return current authenticated user
    │       └── documents/
    │           ├── route.ts        # GET: list owned + shared docs; POST: create blank doc
    │           ├── upload/route.ts # POST: validate & parse .txt/.md (<= 2MB) into a new doc
    │           └── [id]/
    │               ├── route.ts    # GET: read doc; PATCH: update title/content; DELETE: owner-only
    │               └── shares/
    │                   ├── route.ts          # GET: list shares (owner); POST: grant share (owner)
    │                   └── [userId]/route.ts # DELETE: revoke share (owner)
    ├── components/
    │   ├── editor/
    │   │   ├── DocumentEditor.tsx  # Tiptap instance, inline title, debounced auto-save + Save button
    │   │   └── EditorToolbar.tsx   # Bold, Italic, Underline, H1, H2, Paragraph, Bullet & Ordered Lists
    │   ├── dashboard/
    │   │   ├── DashboardClient.tsx # Owned vs Shared sections, New Document & Upload .txt/.md controls
    │   │   └── UploadModal.tsx     # Client-side pre-check + multipart upload to /api/documents/upload
    │   └── sharing/
    │       └── ShareModal.tsx      # Owner-only dialog to list, grant (by email), and revoke shares
    ├── lib/
    │   ├── supabase.ts             # Server-only Supabase client (service role key)
    │   ├── auth.ts                 # Password verification (scrypt) + signed HTTP-only session cookies
    │   ├── access-control.ts       # Pure, testable authorization helpers (read/write/delete/share)
    │   ├── file-parser.ts          # .txt/.md validation (ext, MIME, <= 2MB) & HTML/Tiptap conversion
    │   └── validation.ts           # Zod schemas for auth, document payloads, and share requests
    ├── types/
    │   └── database.ts             # Shared TypeScript interfaces for User, Document, DocumentShare
    └── __tests__/
        ├── access-control.test.ts  # Unit tests for owner, shared collaborator, and unauthorized checks
        └── file-parser.test.ts     # Unit tests for .txt/.md validation, size limits, and parsing
```

---

## 2. Minimal Database Schema (`supabase/schema.sql`)

All tables live in `public` with RLS enabled (no direct anonymous PostgREST access; all reads/writes pass through Next.js server routes using `SUPABASE_SERVICE_ROLE_KEY` and server-side session + authorization checks).

### `users`
Lightweight auth table seeded with three demo accounts (`alice@ajaia.demo`, `bob@ajaia.demo`, `carol@ajaia.demo`; demo password: `password123`).

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `email` | `text` | `UNIQUE NOT NULL` (lowercased) |
| `name` | `text` | `NOT NULL` |
| `password_hash` | `text` | `NOT NULL` (`scrypt` salt:hash format) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |

### `documents`
Stores both Tiptap JSON (`content_json`) and sanitized HTML (`content_html`) so documents load cleanly in Tiptap and support plain/markdown import.

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `title` | `text` | `NOT NULL DEFAULT 'Untitled Document'` |
| `content_json` | `jsonb` | `NOT NULL DEFAULT '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb` |
| `content_html` | `text` | `NOT NULL DEFAULT '<p></p>'` |
| `owner_id` | `uuid` | `NOT NULL REFERENCES public.users(id) ON DELETE CASCADE` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` (auto-updated via trigger) |

### `document_shares`
Grants collaborative read/edit access to a document for a specific user.

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `document_id` | `uuid` | `NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE` |
| `shared_with_user_id` | `uuid` | `NOT NULL REFERENCES public.users(id) ON DELETE CASCADE` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| — | `UNIQUE` | `(document_id, shared_with_user_id)` |

---

## 3. API Routes & Server-Side Access Control

Every document and sharing route authenticates the request from the signed HTTP-only session cookie, validates inputs with Zod, and enforces server-side permission checks via `src/lib/access-control.ts`:

| Operation | Route | Allowed Roles | Validation / Notes |
|---|---|---|---|
| Login | `POST /api/auth/login` | Public | Email + password via Zod; sets HTTP-only signed cookie |
| Logout | `POST /api/auth/logout` | Authenticated | Clears session cookie |
| Current user | `GET /api/auth/me` | Authenticated | Returns `{ id, email, name }` |
| List documents | `GET /api/documents` | Authenticated | Returns `{ owned: [...], shared: [...] }` scoped to current user |
| Create document | `POST /api/documents` | Authenticated | Optional title/content; `owner_id` derived strictly from session |
| Upload `.txt`/`.md` | `POST /api/documents/upload` | Authenticated | Multipart `file`; enforces `.txt`/`.md` extension, non-binary UTF-8, `<= 2MB`; parses to HTML & creates doc owned by current user |
| Read document | `GET /api/documents/[id]` | Owner or Shared User | Validates UUID; `403`/`404` otherwise |
| Update document | `PATCH /api/documents/[id]` | Owner or Shared User | Validates title, `content_json`, `content_html`; updates `updated_at` |
| Delete document | `DELETE /api/documents/[id]` | **Owner only** | Non-owners receive `403 Forbidden` |
| List shares | `GET /api/documents/[id]/shares` | **Owner only** | Lists users currently shared on the document |
| Grant share | `POST /api/documents/[id]/shares` | **Owner only** | Body `{ email }`; rejects unknown email (`404`), self-sharing (`400`), and duplicates (`409`) |
| Revoke share | `DELETE /api/documents/[id]/shares/[userId]` | **Owner only** | Removes share record for `userId` |

---

## 4. UI Pages

- **`/login`**
  - Clean email + password sign-in form with inline error feedback.
  - Quick-fill demo credential buttons for **Alice** (`alice@ajaia.demo`), **Bob** (`bob@ajaia.demo`), and **Carol** (`carol@ajaia.demo`) for effortless reviewer testing.
- **`/dashboard`**
  - Header showing signed-in user and Sign Out action.
  - Primary action bar with **New Document** button and **Upload `.txt` / `.md`** button (max 2MB).
  - Clearly separated **"Owned by me"** section (with open, share badge/count, and delete action) and **"Shared with me"** section (showing owner name/email, no delete option).
- **`/docs/[id]`**
  - Inline editable document title input with save status indicator (`Saved`, `Saving…`, `Unsaved changes`, `Error`).
  - **Tiptap** rich-text editor with toolbar: **Bold**, **Italic**, **Underline**, **H1**, **H2**, **Paragraph**, **Bullet List**, and **Ordered List**.
  - Debounced auto-save (e.g., 1.2s after typing) paired with an explicit manual **Save** button.
  - **Share** button visible and enabled for **document owners only**, opening a modal to grant access by email, inspect current collaborators, and revoke access.

---

## 5. Testing Strategy (Vitest)

- **`src/__tests__/access-control.test.ts`**: Verifies `canReadDocument`, `canEditDocument`, `canDeleteDocument`, `canManageShares`, and self-share prevention across owner, shared collaborator, and unrelated user scenarios.
- **`src/__tests__/file-parser.test.ts`**: Verifies `.txt` and `.md` parsing into structured HTML, rejects disallowed extensions (e.g., `.docx`, `.pdf`, `.exe`), rejects files over 2MB, rejects empty/binary payloads, and escapes raw HTML in `.txt` files.

---

## 6. Out of Scope (Explicit Constraints)

- No real-time WebSockets / CRDT / presence sync.
- No inline comments or suggestion threads.
- No `.docx` or `.pdf` parsing.
