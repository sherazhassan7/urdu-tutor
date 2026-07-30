-- Log quiz dismissals (opt-outs), not just completions — so differential
-- attrition is detectable. Without this, a student who closes the quiz
-- leaves no row, so we cannot measure the dismissal rate, cannot check
-- whether it differs by register_variant, and cannot detect the study-
-- killing case where opting out correlates with ability (differential
-- attrition biasing the A/B result).
--
-- A dismissal is a row with dismissed = true and NULL score/answers — a
-- dismissal genuinely has no score, and NULL is distinct from "scored 0".
-- Completions remain dismissed = false with score + answers populated.
--
-- Additive migration: run AFTER 20260728000000_interactions.sql (which
-- creates quiz_attempts). Idempotent — safe to re-run.
alter table quiz_attempts
  add column if not exists dismissed boolean not null default false;

-- Dismissals carry neither score nor answers, so drop those NOT NULL
-- constraints. The existing `score between 0 and 5` CHECK still holds:
-- a NULL score makes the CHECK evaluate to UNKNOWN, which passes.
alter table quiz_attempts alter column score drop not null;
alter table quiz_attempts alter column answers drop not null;

-- The attrition query filters on (chapter, phase, dismissed, register_variant);
-- the existing chapter_phase index already covers the leading columns.
create index if not exists quiz_attempts_dismissed_idx
  on quiz_attempts (chapter, phase, dismissed);
