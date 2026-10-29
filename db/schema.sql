-- Converso schema for Neon Postgres.
-- Apply with `npm run db:migrate`.

create extension if not exists pg_trgm;

create table if not exists companions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subject text not null,
  topic text not null,
  voice text not null,
  style text not null,
  duration integer not null check (duration > 0),
  author text not null,
  created_at timestamptz not null default now()
);

create table if not exists session_history (
  id uuid primary key default gen_random_uuid(),
  companion_id uuid not null references companions(id) on delete cascade,
  user_id text not null,
  transcript_key text,
  created_at timestamptz not null default now()
);

create index if not exists companions_created_at_idx
  on companions (created_at desc);

create index if not exists companions_subject_trgm_idx
  on companions using gin (subject gin_trgm_ops);

create index if not exists companions_topic_trgm_idx
  on companions using gin (topic gin_trgm_ops);

create index if not exists companions_name_trgm_idx
  on companions using gin (name gin_trgm_ops);

create index if not exists session_history_user_created_idx
  on session_history (user_id, created_at desc);

create index if not exists session_history_companion_idx
  on session_history (companion_id);

create index if not exists session_history_created_idx
  on session_history (created_at desc);
