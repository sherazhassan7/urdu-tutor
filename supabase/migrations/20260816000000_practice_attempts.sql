-- Practice quizzes («مشق», design-rework Phase 4) are a PRODUCT feature; the
-- pre/post quiz in quiz_attempts is the STUDY instrument. A SEPARATE table —
-- not a flag column — so a practice attempt is structurally invisible to any
-- analysis query over quiz_attempts: there is no WHERE clause to forget.
-- (Belt and braces: quiz_attempts' phase CHECK ('pre','post') would reject a
-- practice row anyway; this table means one is never even attempted.)
create table if not exists practice_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  "timestamp" timestamptz not null default now(),
  -- data/quizzes/<quiz_id>.json — which bank was attempted.
  quiz_id text not null,
  score integer not null check (score between 0 and 3),
  answers jsonb not null
);

create index if not exists practice_attempts_session_id_idx on practice_attempts (session_id);
create index if not exists practice_attempts_quiz_id_idx on practice_attempts (quiz_id);
create index if not exists practice_attempts_timestamp_idx on practice_attempts ("timestamp");

-- No RLS policy — same posture as interactions/quiz_attempts: only the
-- Next.js server touches this table, with the service_role key.
