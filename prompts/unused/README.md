# Unused control prompts

These were built as the **B** arm of an A/B register study (SPEC §6, since
removed). They are **not on the serving path** — `/api/explain` always loads
`prompts/system.md` (the one shipped register: Urdu explanation with English
technical terms). Kept here for the record, not deleted, because they encode
real decisions about what the alternatives would have looked like.

- **`system-en.md`** — monolingual **English**. Was the intended variant B:
  same tutor, pedagogy, and fifteen exchanges as `system.md`, all prose in
  English, technical terms unchanged. It is the clean one-variable
  counterfactual (holds terminology fixed, varies only the explanation
  language) and matches the student's English-medium textbook.
- **`system-ur.md`** — monolingual **Urdu**. An earlier draft of variant B
  before the switch to English. Documents the core problem that killed the
  monolingual-Urdu arm: Grade 6 science is English-medium and has no settled
  Urdu words for terms like chloroplast/cytoplasm, so it forces invented
  vocabulary the student never meets.

**Why the design changed.** The A/B toggle added per-session branching, a
second cached system prompt, and an English TTS voice question, in exchange
for a comparison the project decided it didn't need at this stage. The value
is in one register done well and measured against a pre/post quiz baseline —
not in running two registers at once. The `register_variant` column stays in
Supabase (always `"A"`) so existing rows remain valid without a migration.

If the study is ever revived, wire one of these back into
`app/api/explain/route.ts` and restore the `registerVariant` request field.
