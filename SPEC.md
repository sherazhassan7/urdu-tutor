# SPEC — Code-Switched AI Tutor for Pakistani Middle Graders

**Working name:** TBD (Tech Seed project)
**Target user:** Grade 6–8 student, Urdu-medium government school, Punjab
**Status:** v0 build spec

This file is the contract. When using Claude Code, point it here first. Do not let the
agent invent architecture that contradicts this document.

---

## 0. Non-negotiable constraints

These are what make the project credible. Violating them makes it a demo, not a tool.

| Constraint | Requirement |
|---|---|
| Device | 3–4 year old Android, 2GB RAM, Chrome. **Not a laptop.** |
| Network | Must be usable on 3G. First paint under 3s. |
| Bundle | JS under 200KB gzipped. No heavy component libraries. |
| Layout | Portrait, one-handed, thumb-reachable controls. Min tap target 44px. |
| Auth | **No student login.** Anonymous session ID in localStorage. |
| Offline | Diagrams cached locally. Failed requests queue and retry. |
| Cost | Under PKR 3 per student session. |

If a feature can't survive a village classroom on a borrowed phone, it doesn't ship in v0.

---

## 1. Architecture

```
Next.js (App Router) → Vercel
  /                     student chat UI
  /api/explain          POST → Claude → JSON response contract
  /api/speak            POST → TTS → cached MP3 (hash the speech text as key)
  /public/diagrams/     static SVG templates, bilingual labels
  Supabase (free tier)  session + interaction logs
```

**Models**
- Default: Claude Haiku 4.5 (cheap, fast, adequate for scaffolded explanation)
- Escalate to Sonnet only for multi-step math or when the student is stuck after 2 turns
- Fable via Claude Code is for **building** this, not for serving it. Do not put a
  frontier model in the request path. It will not fit the budget.

**TTS**
- Default: Azure `ur-PK-UzmaNeural`. ElevenLabs (multilingual_v2, "George")
  was benchmarked and sounds better — smoother prosody — but is cost-prohibitive
  at scale (see below), so it is reserved for pre-rendered top-traffic
  explanations. Provider is env-selectable (`TTS_PROVIDER`).
- Cache every generated MP3 by SHA-256 of the speech string.
- **Correction — the cache hit rate is NOT high.** The original assumption here
  ("explanations repeat across students") is wrong for *generated* responses:
  the tutor writes each reply with the model at temperature 1.0, so two students
  asking the identical question get *different* speech strings and the audio
  cache does not hit across students. Measured against the logged data: with
  only a handful of real audio plays and a version-churned cache bucket, no
  meaningful hit rate could even be computed — but structurally it is ~0.
  Projected at 30 students × 4 sessions × 8 plays ≈ 338k characters/month; on
  ElevenLabs that needs the ~$99/mo Pro tier (~$0.55–0.83/session, ~50× the
  PKR-3 budget), and its 10k free tier covers ~3% of usage — building the
  pre-render for just 10 questions exhausted it. Azure's 500k free tier covers
  the whole cohort. So: **Azure for the long tail; ElevenLabs pre-rendered once
  for the highest-traffic first-turn questions** (`data/pregen/`,
  `scripts/pregen-firstturn.mts`) — those are frozen canonical responses, so
  their audio is a guaranteed hit at zero ongoing cost. Making *all* responses
  deterministic (temperature 0) would raise the hit rate but was rejected: it
  removes re-phrasing a student benefits from on a re-ask.

---

## 2. The response contract

Every `/api/explain` call returns exactly this shape. Validate with Zod, reject and
retry once on schema failure.

```json
{
  "display": "پودے sunlight سے اپنا کھانا بناتے ہیں۔ اس عمل کو photosynthesis کہتے ہیں۔",
  "speech": "پودے سن لائٹ سے اپنا کھانا بناتے ہیں۔ اس عمل کو فوٹو سنتھیسس کہتے ہیں۔",
  "diagram_id": "photosynthesis_basic",
  "highlight": ["chloroplast", "sunlight"],
  "check_question": "اگر پودے کو sunlight نہ ملے تو کیا ہوگا؟",
  "concept_tag": "sci.bio.photosynthesis",
  "difficulty_step": 2
}
```

**Why two text fields.** `display` keeps English technical terms in Latin script because
that is what students see in their textbooks and on exam papers. `speech` transliterates
those same terms into Urdu script because `ur-PK-UzmaNeural` is a standard neural voice,
not a multilingual one — it will mispronounce or skip Latin-script words embedded in
Urdu. Never send `display` to the TTS endpoint.

**`check_question` is mandatory.** The model must not deliver more than one concept
without checking. This is the difference between a tutor and a chatbot.

---

## 3. Register specification

The single most important part of this project, and the part that cannot be automated.

**Rules**
1. Sentence structure, verbs, and connective tissue in Urdu.
2. Technical nouns in English (photosynthesis, gravity, denominator, circuit).
3. Every English term gets a plain-Urdu gloss the **first** time it appears in a session.
4. Maximum 2 new terms per response.
5. No literary or Persianate Urdu. Write how a good teacher speaks, not how a textbook
   is printed. If a word wouldn't be said out loud in a Vehari classroom, don't use it.
6. Short sentences. Under 15 words where possible.

**Few-shot examples — WRITE THESE YOURSELF.**

Adjectives do not constrain register; examples do. Describing the voice in the prompt
will produce drift: formal Urdu in one turn, 80% English in the next. Hand-write 12
exchanges in the exact voice you want, before writing any prompt code:

- 2 math (one arithmetic, one geometry)
- 2 physics
- 2 biology
- 2 chemistry
- 2 where the student gives a **wrong** answer and gets corrected without being made to
  feel stupid
- 2 where the student asks a confused, badly-phrased follow-up

Store as `prompts/register-examples.md`. This is the highest-leverage hour in the
project and Claude Code cannot do it for you — it requires knowing how the classroom
actually sounds.

---

## 4. Diagram system

**No image generation.** Diffusion models cannot render Nastaliq, and they are unreliable
even on English labels. All diagrams are hand-built parametric SVG.

**Bilingual label pattern:**

```svg
<text class="label" x="220" y="140" text-anchor="middle">
  <tspan x="220" dy="0">Stomata</tspan>
  <tspan x="220" dy="18" class="ur">سوراخ</tspan>
</text>
```

```css
.label { font: 600 14px 'Inter', sans-serif; fill: var(--ink); }
.ur    { font: 400 13px 'Noto Nastaliq Urdu', serif; direction: rtl; }
```

Load Noto Nastaliq Urdu as a subsetted webfont (only the glyphs your label set needs —
this keeps it under ~40KB instead of 400KB). Render client-side so the browser handles
shaping. Do not rasterize server-side.

**When to label bilingually vs English-only:**
Bilingual labels where an everyday Urdu word exists for the concept (دھوپ, پانی, رقبہ,
محیط). English-only where the Urdu would be a transliteration students never encounter
(chloroplast, cytoplasm). Test: would a Grade 6 student say this word out loud in Urdu?
If not, English only. The tutor's prose still explains the term in Urdu — the label is a
reference, not the teaching.

An English-only diagram must not carry Urdu metadata either (e.g. a `data-title-ur`
attribute): the font subsetter scrapes every Arabic-range codepoint in the SVG, so a
stray Urdu title pulls dead glyphs into the diagram webfont.

**Each SVG exposes:**
- Stable `id` on every labelled element, so `highlight` from the response contract can
  pulse or outline it
- A CSS custom property palette so all diagrams share one colour system
- `viewBox` sized for a 360px-wide phone screen

**Build order — first 30 diagrams**

*Science (18)*
water cycle · photosynthesis · plant cell · animal cell · digestive system ·
respiratory system · particle model of matter · states-of-matter changes ·
simple circuit (series) · simple circuit (parallel) · food chain · solar system ·
reflection of light · magnetic field lines · pH scale · atomic structure (Bohr) ·
blood circulation · levers and simple machines

*Math (12)*
number line · fraction bars · place value chart · area & perimeter of rectangle ·
triangle area · types of angles · types of triangles · parts of a circle ·
coordinate plane · bar chart · lines of symmetry · prime factorization tree

Ship 10 first, covering one chapter end to end. Breadth is worthless until one chapter
is actually good.

---

## 5. Analogy bank

Generic prompting produces a cricket ball for every concept. A curated bank is what
makes the explanations feel local rather than translated.

`data/analogies.json`:

```json
{
  "concept_tag": "sci.phys.pressure",
  "analogy_en": "A tube well pushing water up a pipe",
  "analogy_ur": "ٹیوب ویل کا پانی پائپ میں اوپر دھکیلنا",
  "grade": 7,
  "notes": "Use for pressure and pumps. Every rural student has seen one."
}
```

**Sourcing rule:** analogies must come from rural and small-town Punjab daily life.
Tube well, hand pump, tandoor, charpai, canal irrigation, sugarcane crusher, donkey cart,
kite string, cricket, rickshaw, roti dough, chai straining, wheat threshing.

**Never:** elevators, microwaves, subways, dishwashers, escalators. If it assumes an
urban middle-class home, cut it.

Start with 20, mapped to the 10 chapter-one concepts. Grow to 100+ over time.

---

## 6. Instrumentation — build this in week 1, not week 6

Without this you have a project. With it you have a study.

`interactions` table (as actually implemented — `supabase/migrations/`):
```
session_id, timestamp, student_input, concept_tag, difficulty_step,
diagram_shown, audio_played (bool), verification_passed (bool, null if no
math claim), math_present (bool), prev_answer_correct
("correct"|"incorrect"|"partial"|null — whether the student's current
message correctly answered the previous turn's check_question; null if
there was no previous check_question to answer), register_variant
(always "A" — see below)
```

`check_question_correct` (bool) from earlier drafts of this spec is
superseded by `prev_answer_correct`, a three-way judgment the model itself
emits on every turn (part of the response contract, section 2) — partial
credit (right answer, wrong reasoning) has no boolean equivalent.
`turns_to_understanding` is **not** a stored column: it's derived at
analysis time from the sequence of `prev_answer_correct` values per
`(session_id, concept_tag)` — see the migration file's comment for the
exact derivation. Storing a metric computed wrong is worse than not
storing it, and its intended computation was never pinned down here.

**No A/B register arm.** An earlier version of this spec ran an A/B toggle
(code-switched vs a monolingual arm) as `register_variant`. That was removed:
the project ships **one** register — Urdu explanation with English technical
terms (`prompts/system.md`) — done well and measured against a quiz baseline,
rather than two registers at once. The per-session branching, the second
cached system prompt, and the English-TTS question it created were not worth a
comparison the project didn't need yet. The `register_variant` column is kept
and always written `"A"`, so existing rows stay valid and no migration is
required. The control prompts that would have been arm B live, unused, in
`prompts/unused/` (see the README there).

The measurement that remains is the **5-question pre/post quiz** per chapter,
built into the flow. Ten minutes of work now; retrofitting it later means you
have no baseline and no result. (Implemented for one chapter — fraction
comparison, `app/Quiz.tsx` — since this section doesn't name which chapter.)
Pre-quiz score is the baseline; post-quiz score after tutoring is the result;
opt-out (dismissal) rows measure attrition.

---

## 7. Build order

| Phase | Deliverable | Hours |
|---|---|---|
| 1 | 12 register examples, hand-written | 2 |
| 2 | 20 analogies for chapter one | 2 |
| 3 | Next.js skeleton, chat UI, response contract, Zod validation | 4 |
| 4 | Claude integration + system prompt from phase 1 | 3 |
| 5 | Azure TTS + audio cache | 2 |
| 6 | 10 SVG diagrams, bilingual labels, highlight wiring | 8 |
| 7 | Supabase logging + A/B toggle + pre/post quiz | 3 |
| 8 | Mobile polish, offline cache, 3G testing on a real cheap phone | 4 |
| | **Total to usable MVP** | **~28** |

Phases 1 and 2 come **before** any code. If you start with the Next.js scaffold because
it's the fun part, the register will end up as an afterthought and the product will be
generic.

---

## 8. Explicitly out of scope for v0

Do not let scope creep or an eager coding agent add these:

- Student accounts, profiles, or progress bars
- Streaks, points, badges, leaderboards
- Voice input (ASR on Urdu child speech is 30%+ WER; cut deliberately)
- Native mobile app
- RAG over full textbook PDFs (10 hand-written concept summaries beat it at this scale)
- Teacher dashboard
- Multi-subject breadth before one chapter is genuinely good
- Any model larger than Haiku in the request path

---

## 9. Cost model

Per student session (~15 turns):

| Item | Cost |
|---|---|
| Haiku text | ~$0.002 |
| Azure TTS (post-cache, ~30% miss rate) | ~$0.004 |
| Hosting | ~$0 (Vercel + Supabase free tier) |
| **Per session** | **~PKR 2** |

200 students × 4 sessions ≈ PKR 1,600. Fine. Watch it at 5,000 students.

Your Claude Max subscription covers Claude Code for building. It does **not** cover the
deployed app's API calls. Set up separate billing with a hard spend cap before launch.

---

## 10. What makes this impressive

Not the stack. Any student can wire an LLM to a chat box. What a reader will actually
notice:

1. It runs on the phone your users actually own, on the network they actually have.
2. The register was designed from observation, not from a prompt that says "be friendly."
3. The diagrams are bilingual and hand-built because you understood why the obvious
   approach fails.
4. You measured whether it worked, on real students, with a control arm.

Point 4 is the one almost nobody does. It is also the cheapest to add and the only one
that turns this into a paper.


# SPEC ADDENDUM — Mathematics

Append to SPEC.md as section 11. Supersedes anything in the base spec that conflicts.

---

## 11.1 Why maths needs its own path

Science questions are *"explain this"* — one concept, one analogy, one diagram, one
check question. The base response contract handles them.

Maths questions are *"help me solve this"* — ordered working, and the tutor has to
locate the error in the student's own attempt. A single `display` string can't carry
either. Three additional problems:

| Problem | Consequence if ignored |
|---|---|
| Haiku makes arithmetic slips | A confidently wrong answer to a child with no way to catch it |
| Notation needs rendering | Fractions and exponents as plain text are unreadable |
| RTL Urdu + LTR equations | Digits and operators reorder on screen; painful to debug |

All three are solvable. None solve themselves.

---

## 11.2 The core decision: verify, don't trust

**The model proposes the working. Code checks it before the student sees it.**

Every maths response carries a machine-checkable claim. Verify it in JavaScript. On
mismatch, retry once at a higher model; on second failure, return a fallback that
teaches the method without asserting a number.

This is cheaper than escalating every maths turn to a frontier model, and stronger —
a verified Haiku answer beats an unverified Opus answer, because "usually right" is
not a property you can ship to an unsupervised twelve-year-old.

```js
// lib/verify.ts
const verifiers = {
  compare_fractions: ({ a, b, expect }) => {
    const cmp = a[0] * b[1] - b[0] * a[1];          // cross-multiply
    const got = cmp > 0 ? "a_greater" : cmp < 0 ? "b_greater" : "equal";
    return got === expect;
  },
  add_fractions: ({ a, b, result }) => {
    const num = a[0] * b[1] + b[0] * a[1];
    const den = a[1] * b[1];
    const g = gcd(num, den);
    return result[0] === num / g && result[1] === den / g;
  },
  rect_area:      ({ w, h, result }) => w * h === result,
  rect_perimeter: ({ w, h, result }) => 2 * (w + h) === result,
  percentage:     ({ part, whole, result }) => Math.abs(part / whole * 100 - result) < 0.01,
  // ...
};
```

**Verifier types to implement (15 covers grades 6–8):**
`arithmetic_eval` · `compare_fractions` · `add_fractions` · `simplify_fraction` ·
`percentage` · `ratio_scale` · `unit_convert` · `rect_area` · `rect_perimeter` ·
`triangle_area` · `circle_circumference` · `linear_solve` · `mean` ·
`prime_factors` · `integer_ops`

Use `mathjs` for `arithmetic_eval` and `linear_solve`. Everything else is a few lines
of plain JS — do not pull in a library for cross-multiplication.

**Log every verification failure.** The failure rate by verifier type is real data
about where small models break on maths, and it belongs in the Horizon paper.


---

## 11.3 Model routing

Route	Model	Thinking	Why
Science explanation	Sonnet 5	off	Register adherence over long sessions
Maths concept	Sonnet 5	off	No computation involved
Maths problem	Sonnet 5	on, low budget	Reasoning first roughly halves arithmetic slips
Verification retry	Sonnet 5	on, higher budget	Second chance before fallback
Classify the route with a cheap Haiku call that returns one token, or with a regex for
digits and operators. Do not pay for Sonnet on "photosynthesis kya hai."

Model is a single exported constant. Downshift the science route to Haiku 4.5 when
the monthly API bill passes ~$100, or around 2,000 active students, whichever comes
first. The verifier layer exists so that downshift can be made on evidence.
---

## 11.4 Maths response contract

Extends the base contract. `math` is present only on computation turns.

```json
{
  "display": "دیکھو، دونوں میں پورے سے ایک ٹکڑا کم ہے۔",
  "speech": "دیکھو، دونوں میں پورے سے ایک ٹکڑا کم ہے۔",
  "math": {
    "problem_normalized": "compare(3/4, 2/3)",
    "steps": [
      { "expr": "3/4", "note_ur": "ایک چوتھائی غائب ہے" },
      { "expr": "2/3", "note_ur": "ایک تہائی غائب ہے" },
      { "expr": "1/4 < 1/3", "note_ur": "چوتھائی چھوٹی ہے" }
    ],
    "answer": "3/4",
    "verify": { "type": "compare_fractions", "a": [3,4], "b": [2,3], "expect": "a_greater" }
  },
  "reveal_upto": 1,
  "check_question": "تو کون سا بڑا ہوا؟",
  "concept_tag": "math.fractions.compare",
  "difficulty_step": 2
}
```

**`reveal_upto` is the pedagogy.** The client renders only steps `0..reveal_upto` and
hides the rest behind the student's next input. The tutor never dumps full working.
Most students solve it at step 1 and never see step 3 — which is the point, and also
saves you tokens.

> **Resolution (register rewrite):** `reveal_upto` gates ONLY the answer to the
> student's own problem. A *worked example* the tutor introduces to teach a method is
> shown in full in `display` — the student must see it. Its `math.steps` then exist
> purely so a verifier can check the working, and may duplicate the display. Because the
> teaching example always lives in `display`, the separate step-reveal UI (phase 6e) is
> **likely unnecessary** — `math.steps` can render nothing student-facing and act only as
> a verification payload. Keep `reveal_upto` in the contract for the solve-my-problem
> path; treat 6e as deferred/optional until that path is actually built.

**`problem_normalized` is the cache key.** See 11.7.

---

## 11.5 Notation without KaTeX

KaTeX is 100KB+ and blows the 200KB bundle budget on its own. You don't need it:
grade 6–8 has no integrals, matrices, or limits.

| Need | Solution |
|---|---|
| Fractions | Unicode ½ ⅓ ¼ ⅔ ¾ where they exist; otherwise a 40-line inline SVG fraction component |
| Exponents | Unicode superscripts ² ³ |
| Roots | √ |
| Operators | × ÷ − (real minus, not hyphen) |
| Multi-line working | Your existing SVG pipeline — same renderer as the diagrams |

The SVG fraction component is worth building properly since fractions dominate this
age range. Numerator, bar, denominator, three `<text>` elements.

---

## 11.6 RTL and LTR on the same line

Urdu runs right-to-left, `3/4 + 2/3 = ?` runs left-to-right. Mixed in one paragraph,
the browser's bidi algorithm reorders operators and digits in ways that look like
random corruption.

**One rule fixes it.** Every maths expression gets wrapped:

```html
<span class="math" dir="ltr">3/4 + 2/3</span>
```
```css
.math { direction: ltr; unicode-bidi: isolate; display: inline-block; }
```

`isolate` is doing the work — it stops the expression participating in the
surrounding paragraph's bidi resolution. Without it, `dir="ltr"` alone is not enough.

**Test case for the suite:** an Urdu sentence with two separate expressions and a
question mark at the end. If the question mark lands on the wrong side, isolation is
broken somewhere.

---

## 11.7 Caching — matters much more for maths

Students work from the same textbook exercises, so the same problems recur constantly
across the whole cohort. Cache on `problem_normalized`, not on raw input text.

`"3/4 aur 2/3 mein bara kon"` and `"kon sa bara hai 2/3 ya 3/4"` both normalize to
`compare(3/4, 2/3)` and should hit the same cache entry. Expect a high hit rate once
a class is a week in — one student's question serves the rest.

Also enable **prompt caching** on the Anthropic API. Your system prompt plus twelve
few-shot examples runs past 3,000 tokens on every single call.

---

## 11.8 Revised cost

| Route | Per session |
|---|---|
| Science only | ~PKR 5 |
| Maths, cache miss, Sonnet + thinking | ~PKR 18 |
| Maths, cache hit | ~PKR 2 |

Blended, assuming a 60% cache hit rate once a cohort is established: **~PKR 8–10 per
session.** Roughly double the original budget. Acceptable at pilot scale; revisit
before 2,000 students.

Set a hard monthly spend cap on the API key before launch.

---

## 11.9 Build order additions

Insert after phase 6 of the base spec.

| Phase | Deliverable | Hours |
|---|---|---|
| 6a | `lib/verify.ts` with all 15 verifier types + unit tests | 4 |
| 6b | Route classifier (maths vs science vs concept) | 2 |
| 6c | SVG fraction component + Unicode notation helpers | 3 |
| 6d | Bidi isolation CSS + a deliberate mixed-direction test page | 2 |
| 6e | Step reveal UI (`reveal_upto`) — *likely unnecessary; see 11.4 resolution. Worked examples now live in `display`; `math.steps` is verification-only. Defer until the solve-my-problem path exists.* | 3 |
| 6f | Normalized-problem cache layer | 3 |
| | **Added total** | **~17** |

Maths roughly doubles the MVP. Budget four weeks part-time rather than two.

---

## 11.10 Still out of scope for v0

- Photo input of a homework problem (natural v2, needs vision + OCR of handwriting)
- Handwriting or equation input — text only
- Marking a student's full written solution
- Anything above grade 8
- Geometry proofs

---

## 11.11 Prompts for this section

**Phase 6a — model: Sonnet 5**
```
Read SPEC.md sections 2 and 11 first.

Create lib/verify.ts implementing all 15 verifier types listed in section 11.2.
Each takes the verify object from the maths response contract and returns
{ ok: boolean, detail?: string }.

Use mathjs only for arithmetic_eval and linear_solve. Everything else is plain
JS — do not add dependencies for cross-multiplication.

Then create lib/verify.test.ts with at least 3 cases per verifier including one
that must fail. Use node's built-in test runner, not Jest.

Do not touch any other file.
```

**Phase 6d — model: Fable 5**
```
Read SPEC.md section 11.6.

Build a test page at /debug/bidi rendering 10 mixed-direction cases: Urdu
sentences containing LTR maths expressions, including cases with two expressions
in one sentence, a trailing Urdu question mark, a negative number, and a fraction
followed by Urdu text.

Apply the isolation CSS from the spec. Screenshot-test it if you can. Tell me
which cases still render wrong — do not silently work around them.
```

Bidi is the one place worth spending Fable. It fails in non-obvious ways and the
debugging is genuinely hard.