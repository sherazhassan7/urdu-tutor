-- interactions table — SPEC.md section 6.
--
-- One deviation from SPEC's literal column list, kept intentionally:
-- check_question_correct (was the STUDENT's answer right, boolean) is
-- replaced by prev_answer_correct ('correct' | 'incorrect' | 'partial' |
-- null) — a three-way student-correctness judgment the model now emits on
-- every turn (lib/schema.ts, prompts/system.md, prompts/system-ur.md),
-- null when there was no previous check_question to answer. This is a
-- strict superset of a boolean check_question_correct — partial credit
-- (right answer, wrong reasoning) has no boolean equivalent.
--
-- turns_to_understanding is deliberately NOT a column here. An earlier
-- version of this migration stored it populated from difficulty_step, a
-- proxy rather than the real metric — storing a derived value wrong is
-- worse than not storing it. The real metric is derivable at analysis
-- time from the sequence of prev_answer_correct values per
-- (session_id, concept_tag) — e.g. count turns from a concept's first
-- appearance until the first turn that starts a run of 3+ consecutive
-- 'correct' values, the same threshold prompts/system.md rule 8 uses to
-- stop escalating. difficulty_step and verification_passed remain direct
-- columns, logged raw, for whatever other derivations analysis needs.

create table if not exists interactions (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  "timestamp" timestamptz not null default now(),
  student_input text not null,
  concept_tag text not null,
  difficulty_step integer not null,
  diagram_shown boolean not null,
  audio_played boolean not null default false,
  -- null when math_present is false — no verification claim to judge.
  verification_passed boolean,
  math_present boolean not null,
  prev_answer_correct text check (prev_answer_correct in ('correct', 'incorrect', 'partial')),
  register_variant text not null check (register_variant in ('A', 'B'))
);

create index if not exists interactions_session_id_idx on interactions (session_id);
create index if not exists interactions_concept_tag_idx on interactions (concept_tag);
create index if not exists interactions_register_variant_idx on interactions (register_variant);
create index if not exists interactions_timestamp_idx on interactions ("timestamp");
-- Composite index for the turns-to-understanding analysis query described
-- above: scanning one concept's turns within one session, in order.
create index if not exists interactions_session_concept_idx on interactions (session_id, concept_tag, "timestamp");

-- No RLS policy: this table is only ever touched by the Next.js server
-- using the service_role key (never shipped to the client bundle — same
-- pattern as ANTHROPIC_API_KEY / AZURE_SPEECH_KEY). Querying it from the
-- Supabase dashboard SQL editor as the project owner bypasses RLS anyway,
-- which is the "no dashboard, raw table access" the task asked for.

-- SPEC.md section 6: "build a 5-question pre/post quiz per chapter into the
-- flow." One row per submitted quiz attempt (pre or post), scored 0-5.
create table if not exists quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  "timestamp" timestamptz not null default now(),
  chapter text not null,
  phase text not null check (phase in ('pre', 'post')),
  score integer not null check (score between 0 and 5),
  answers jsonb not null,
  register_variant text not null check (register_variant in ('A', 'B'))
);

create index if not exists quiz_attempts_session_id_idx on quiz_attempts (session_id);
create index if not exists quiz_attempts_chapter_phase_idx on quiz_attempts (chapter, phase);
