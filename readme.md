# Ajaia Docs

A lightweight collaborative document editor built for the Ajaia AI-Native Full Stack Developer Assignment. Supports rich-text editing, `.txt`/`.md` file imports, Markdown export, document sharing, and server-side access control persisted in Supabase PostgreSQL.

## Features
- **Document CRUD:** Create, rename (owner only), edit with auto-save (`Saving… → Saved`) + manual Save, reopen, and delete (owner only, with confirmation).
- **Rich-Text Editing:** Tiptap toolbar supporting Bold, Italic, Underline, Headings (H1/H2), Paragraph, Bullet Lists, and Ordered Lists.
- **File Upload:** Import `.txt` or `.md` files (max **2 MB**) directly into new editable documents. Disallowed extensions (e.g., `.docx`, `.pdf`), empty files, binary payloads, and oversized files are rejected with clear error toasts and HTTP validation codes (`400`/`413`).
- **Export to `.md` (Stretch):** Download the current document from the `/docs/[id]` editor header as a clean Markdown file (available to both owners and shared editors).
- **Sharing & Access Control:** Separate **Owned by me** and **Shared with me** dashboards with Owner/Shared badges and timestamps. Owners can grant and revoke access by email.

## Supported File Types
- `.txt` (plain text, escaped and converted into paragraphs)
- `.md` (Markdown, parsed into sanitized HTML preserving headings, emphasis, and lists)
- **Max size:** `2 MB` (`2,097,152 bytes`)
- *Unsupported formats (e.g., `.docx`, `.pdf`) are intentionally excluded in v1.*

## Demo Credentials
All seeded accounts share the password `password123` (quick-fill buttons are also available on `/login`):

| User | Email | Password |
| :--- | :--- | :--- |
| **Alice** | `alice@ajaia.demo` | `password123` |
| **Bob** | `bob@ajaia.demo` | `password123` |
| **Carol** | `carol@ajaia.demo` | `password123` |

## Local Setup & Run Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` in the project root:
```bash
cp .env.example .env.local
```
Fill in the required variables:
- `SUPABASE_URL` — Your Supabase Project URL
- `SUPABASE_SERVICE_ROLE_KEY` — Your Supabase `service_role` (secret) key *(never expose this to the client)*
- `SESSION_SECRET` — A random 32-byte hex string used to sign HTTP-only session cookies:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

### 3. Initialize the Database Schema
1. Open the **Supabase Dashboard → SQL Editor**.
2. Run `supabase/schema.sql` to create the tables (`users`, `documents`, `document_shares`) and seed the demo accounts and sample documents.
3. If your project encounters permission errors on `public` tables, ensure `service_role` has privileges:
   ```sql
   GRANT USAGE ON SCHEMA public TO service_role;
   GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
   GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
   ```

### 4. Start the Dev Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

## Running Automated Tests
```bash
npx vitest run
```
Tests cover server-side access-control rules (`src/__tests__/access-control.test.ts`), file upload validation/parsing (`src/__tests__/file-parser.test.ts`), and Markdown export (`src/__tests__/export-markdown.test.ts`).