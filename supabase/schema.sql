-- =============================================================================
-- Ajaia Docs — Supabase PostgreSQL Schema & Seed Data
-- =============================================================================
-- Run this entire script in the Supabase SQL Editor.
-- Safe to re-run (uses IF NOT EXISTS and ON CONFLICT DO NOTHING).
--
-- Demo credentials for all seeded accounts:
--   alice@ajaia.demo / password123
--   bob@ajaia.demo   / password123
--   carol@ajaia.demo / password123
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Tables
-- -----------------------------------------------------------------------------

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  password_hash text not null,
  created_at timestamptz not null default now(),
  constraint users_email_lowercase check (email = lower(email))
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Untitled Document',
  content_json jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  content_html text not null default '<p></p>',
  owner_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.document_shares (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  shared_with_user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint document_shares_unique_pair unique (document_id, shared_with_user_id)
);

-- -----------------------------------------------------------------------------
-- 2. Indexes
-- -----------------------------------------------------------------------------

create index if not exists idx_documents_owner_id
  on public.documents (owner_id);

create index if not exists idx_documents_updated_at
  on public.documents (updated_at desc);

create index if not exists idx_document_shares_document_id
  on public.document_shares (document_id);

create index if not exists idx_document_shares_shared_with_user_id
  on public.document_shares (shared_with_user_id);

-- -----------------------------------------------------------------------------
-- 3. Automatic updated_at Trigger on public.documents
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_documents_set_updated_at on public.documents;
create trigger trg_documents_set_updated_at
  before update on public.documents
  for each row
  execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Row Level Security (Default-Deny for Public/Anon Client Keys)
-- -----------------------------------------------------------------------------
-- All application reads and writes execute server-side in Next.js Route Handlers
-- using SUPABASE_SERVICE_ROLE_KEY, with strict server-side ownership/share checks.

alter table public.users enable row level security;
alter table public.documents enable row level security;
alter table public.document_shares enable row level security;

-- -----------------------------------------------------------------------------
-- 5. Seed Demo Users (Password for all three accounts: "password123")
-- -----------------------------------------------------------------------------

insert into public.users (id, email, name, password_hash)
values
  (
    '11111111-1111-4111-8111-111111111111',
    'alice@ajaia.demo',
    'Alice Rivera',
    'scrypt:a11ce000000000000000000000000001:ad63c9c495fc2271a7445e538556e54486cdbf72df1cac9df2fec5d8aab6d3b15a0cb8553b63d64e7dfb06f9f71a3cf6e3b85507e501fb8fcc028c0b0988fba4'
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'bob@ajaia.demo',
    'Bob Chen',
    'scrypt:b0b00000000000000000000000000002:f12706ac0fe15c09a482d87cc5bd6a274776c2b42dacc052c1a34df26020ba24e5233178389883506bed6df9387893dd37c9f44321c198058817d5e1a21e0415'
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    'carol@ajaia.demo',
    'Carol Patel',
    'scrypt:ca401000000000000000000000000003:6a0021f21def7c107abe045019bed2466ed39d7d4ee6f612617e2fcdb2bb87ffe7d6bc0d388ddc1a21f802a53691035a54cfac4276943a4d2e9fe8c92e9224b9'
  )
on conflict (email) do nothing;

-- -----------------------------------------------------------------------------
-- 6. Seed Sample Documents
-- -----------------------------------------------------------------------------

insert into public.documents (id, title, content_json, content_html, owner_id)
values
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'Product Launch Brief',
    '{
      "type": "doc",
      "content": [
        {
          "type": "heading",
          "attrs": { "level": 1 },
          "content": [{ "type": "text", "text": "Product Launch Brief" }]
        },
        {
          "type": "paragraph",
          "content": [
            { "type": "text", "text": "Welcome to " },
            { "type": "text", "marks": [{ "type": "bold" }], "text": "Ajaia Docs" },
            { "type": "text", "text": ". This document is owned by Alice and shared with Bob for collaborative editing." }
          ]
        },
        {
          "type": "heading",
          "attrs": { "level": 2 },
          "content": [{ "type": "text", "text": "Launch Milestones" }]
        },
        {
          "type": "bulletList",
          "content": [
            {
              "type": "listItem",
              "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Finalize API validation and access-control checks" }] }]
            },
            {
              "type": "listItem",
              "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Verify .txt and .md file import flow (max 2 MB)" }] }]
            },
            {
              "type": "listItem",
              "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Review sharing permissions across Alice, Bob, and Carol" }] }]
            }
          ]
        }
      ]
    }'::jsonb,
    '<h1>Product Launch Brief</h1><p>Welcome to <strong>Ajaia Docs</strong>. This document is owned by Alice and shared with Bob for collaborative editing.</p><h2>Launch Milestones</h2><ul><li><p>Finalize API validation and access-control checks</p></li><li><p>Verify .txt and .md file import flow (max 2 MB)</p></li><li><p>Review sharing permissions across Alice, Bob, and Carol</p></li></ul>',
    '11111111-1111-4111-8111-111111111111'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'Alice Private Draft',
    '{
      "type": "doc",
      "content": [
        {
          "type": "heading",
          "attrs": { "level": 1 },
          "content": [{ "type": "text", "text": "Private Quarterly Notes" }]
        },
        {
          "type": "paragraph",
          "content": [
            { "type": "text", "text": "Only Alice can read, edit, share, or delete this document." }
          ]
        }
      ]
    }'::jsonb,
    '<h1>Private Quarterly Notes</h1><p>Only Alice can read, edit, share, or delete this document.</p>',
    '11111111-1111-4111-8111-111111111111'
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    'Engineering Onboarding Checklist',
    '{
      "type": "doc",
      "content": [
        {
          "type": "heading",
          "attrs": { "level": 1 },
          "content": [{ "type": "text", "text": "Engineering Onboarding Checklist" }]
        },
        {
          "type": "paragraph",
          "content": [
            { "type": "text", "text": "Owned by Bob and shared with Alice and Carol." }
          ]
        },
        {
          "type": "orderedList",
          "content": [
            {
              "type": "listItem",
              "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Clone the repository and configure .env.local" }] }]
            },
            {
              "type": "listItem",
              "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Run supabase/schema.sql in Supabase SQL Editor" }] }]
            },
            {
              "type": "listItem",
              "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Run npm test and npm run dev" }] }]
            }
          ]
        }
      ]
    }'::jsonb,
    '<h1>Engineering Onboarding Checklist</h1><p>Owned by Bob and shared with Alice and Carol.</p><ol><li><p>Clone the repository and configure .env.local</p></li><li><p>Run supabase/schema.sql in Supabase SQL Editor</p></li><li><p>Run npm test and npm run dev</p></li></ol>',
    '22222222-2222-4222-8222-222222222222'
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
    'Customer Research Notes',
    '{
      "type": "doc",
      "content": [
        {
          "type": "heading",
          "attrs": { "level": 1 },
          "content": [{ "type": "text", "text": "Customer Research Notes" }]
        },
        {
          "type": "paragraph",
          "content": [
            { "type": "text", "text": "Key takeaways from " },
            { "type": "text", "marks": [{ "type": "italic" }], "text": "interviews" },
            { "type": "text", "text": " conducted by Carol." }
          ]
        }
      ]
    }'::jsonb,
    '<h1>Customer Research Notes</h1><p>Key takeaways from <em>interviews</em> conducted by Carol.</p>',
    '33333333-3333-4333-8333-333333333333'
  )
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 7. Seed Sample Document Shares
-- -----------------------------------------------------------------------------

insert into public.document_shares (document_id, shared_with_user_id)
values
  -- Alice shares "Product Launch Brief" with Bob
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '22222222-2222-4222-8222-222222222222'),
  -- Bob shares "Engineering Onboarding Checklist" with Alice & Carol
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', '11111111-1111-4111-8111-111111111111'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', '33333333-3333-4333-8333-333333333333')
on conflict (document_id, shared_with_user_id) do nothing;
