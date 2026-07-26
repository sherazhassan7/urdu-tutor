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
- Azure `ur-PK-UzmaNeural` (female, default) and `ur-PK-AsadNeural`
- Cache every generated MP3 by SHA-256 of the speech string. Hit rate will be high
  because explanations repeat across students.
- Benchmark against ElevenLabs multilingual on 10 real sentences before locking in.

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

`interactions` table:
```
session_id, timestamp, student_input, concept_tag, difficulty_step,
diagram_shown, audio_played (bool), check_question_correct (bool),
turns_to_understanding, register_variant (A|B)
```

`register_variant` is your A/B toggle: **A** = code-switched Urdu-English,
**B** = monolingual Urdu. Assign randomly per session. This single field turns the tool
into a testable hypothesis.

Also build a **5-question pre/post quiz** per chapter into the flow. Ten minutes of work
now; retrofitting it later means you have no baseline and no result.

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
