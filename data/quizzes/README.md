# Practice banks («مشق»)

Static curated banks, 3 questions each, loaded through `lib/practice.ts`.
These are a PRODUCT feature. The pre/post quiz in `app/Quiz.tsx` is the
STUDY instrument; practice attempts log to their own table
(`practice_attempts`) and are structurally invisible to it.

## Rules for every question (review, 2026-08-22)

1. **No number reuse** from the tutor's worked examples (20, 15, the 8×4 and
   9×4 rectangles) or the main quiz (36, 48, 12, 18, 7, 35) — in prompts,
   options, or answers.
2. **No scenario reuse either.** A practice question must never reuse the
   main quiz's SCENARIOS, not just its numbers — the same story with
   different numbers is still rehearsal of the instrument item, and inflates
   post scores through familiarity rather than learning.
3. Every question maps to the topic's `outcomes` line in the curriculum
   files (same rule as the topic browser's starter questions).
4. Prompts in the instrument's register: Urdu sentence frame, English
   technical noun, «کم سے کم» spelled out in any LCM question (without it a
   larger common multiple is also defensible).

`lib/practice.test.ts` checks bank shape, answer-key arithmetic, and that
numeric answers survive digit normalization from Urdu-digit input.
