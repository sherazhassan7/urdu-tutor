# Chrome language policy — every user-facing string

Policy (design-rework Phase 5, approved 2026-08):

1. **The tutor's voice** — anything the tutor "says" (greeting, errors,
   banners, welcome copy): **Nastaliq, always.**
2. **Action labels and app-domain words** (topics, quiz, practice UI
   chrome): Roman Urdu or plain English where clearer. Exception by
   review decision: **«مشق» stays Nastaliq** — an ordinary schoolbook word;
   romanizing it makes it less familiar.
3. **Student-typed content** (starter questions, topic questions,
   follow-up chips): Roman Urdu, lowercase — what a student actually types.
4. **Assessment prompts** (main quiz, practice): Urdu sentence frame with
   English technical nouns — the register of the textbook and exam.
5. No bare glyph buttons anywhere; every control has a written label or an
   Urdu aria-label.

Languages: **N** = Nastaliq · **R** = Roman Urdu · **E** = English.

## Header & menu (app/page.tsx)

| String | Lang | Role |
|---|---|---|
| رہنما / REHNUMA (bilingual lockup) | N+E | app name — Rehnuma (identity review 2026-08-24); metadata + manifest lead with the Latin |
| نیا سوال | N | new-chat action (icon + label) |
| نیا سوال شروع کریں؟ | N | new-chat confirm |
| مینیو | N | aria: menu button |
| کوئز | N | menu item (established loanword) |
| سب topics | N+E | menu item |
| اب تک کیا سیکھا | N | menu item + view title (renamed from «میں نے کیا سیکھا») |
| یہ کیا ہے | N | menu item (welcome) |
| حروف کا سائز · چھوٹا · درمیانہ · بڑا | N | text-size control + options |
| رنگ · روشن · گہرا | N | theme control + options (light / dark; follows the phone until tapped) — approved 2026-08-29 |

## Chat surface (app/page.tsx)

| String | Lang | Role |
|---|---|---|
| السلام علیکم! بتاؤ، آج کیا سیکھنا ہے؟ | N | tutor greeting (hero + bubble) |
| the 4 starter questions | R | student-voice suggestion cards |
| sab topics dekho | R | topics card |
| ذرا سوچنے دو… / اچھا سوال ہے، ذرا سوچ کر بتاتا ہوں… / تھوڑا وقت لگ رہا ہے… | N | loading states |
| network / server / rate-limit error messages | N | tutor voice (frozen per review — not re-opened) |
| دوبارہ بھیجیں | N | retry button |
| offline banners (2 variants) | N (+"topics" E) | tutor voice (frozen) |
| یہ app فون پر رکھ لو — اگلی بار سیدھا کھلے گی / رکھ لو | N | install banner + CTA |
| سنیں / روکیں | N | play voice / stop voice — one button, label flips while speaking («روکیں» reuses the approved stop label; 2026-08-29) |
| کاپی کریں / بند کریں / روکیں / بھیجیں / نیچے جائیں / سوچ رہا ہوں | N | aria labels |
| اپنا سوال یہاں لکھیں... | N | input placeholder |
| مشق | N | earned practice chip |
| follow-up chips | R | student-voice suggestions (lib/followups.ts) |
| خاکہ | N | aria: inline diagram card + full-screen viewer (components/InlineDiagram.tsx) |

## Welcome screen (app/page.tsx)

All Nastaliq (tutor voice): the two intro paragraphs, «چلو شروع کرتے ہیں».
"Roman Urdu" appears as a Latin run inside the second paragraph — naming the
script itself, deliberate.

## Topic browser (components/TopicBrowser.tsx, lib/topics.ts)

| String | Lang | Role |
|---|---|---|
| سب topics | N+E | view title |
| واپس | N | aria: back |
| سائنس / maths | N / E | section headings |
| 24 topic labels | E/R | topic names (register rule 2: technical nouns) |
| diagram / strong coverage | E | aria on capability markers (app-domain) |
| 87 curated topic questions | R | student-voice (outcome-mapped, lib/topics.ts) |
| مشق | N | practice entry |

## Practice quiz (components/PracticeQuiz.tsx, data/quizzes/)

| String | Lang | Role |
|---|---|---|
| مشق — {bank label} | N + E | view title |
| 3 سوال | N | subtitle |
| 3 میں سے {X} درست | N | score line |
| bank prompts (12) | N frame + E nouns | assessment register |
| جواب یہاں لکھیں / جمع کروائیں / بند کریں | N | controls (shared with main quiz) |

## Main quiz (app/Quiz.tsx — FROZEN study instrument, listed for completeness)

«شروع کرنے سے پہلے — چھوٹا کوئز» / «چیپٹر کوئز» / «5 سوال — factors اور
multiples» / «ابھی نہیں» / «بند کریں» / «جمع کروائیں» / prompts — all
N frame + E nouns. Untouched by the rework.

## Learned view (components/LearnedView.tsx)

«اب تک کیا سیکھا» (N) · «ابھی یہاں کچھ نہیں — پہلا سوال پوچھو تو نظر آئے
گا۔» (N, tutor voice) · سائنس / maths section headings · topic labels (E/R
via lib/learned.ts labelFor).

## Metadata (app/layout.tsx, public/manifest.json)

Title/name "Rehnuma — رہنما" (E+N); description "Rehnuma — science aur maths
ka tutor, apni kitab ke mutabiq, Urdu mein." (R — identity review D1).

## Diagram labels (public/diagrams/)

Content, not chrome — governed by SPEC 4's own rule: English term +
everyday-Urdu gloss only where a Grade 6 student would say the word aloud.

## Known deliberate mixes

- «سب topics» (menu/title, N+E) coexists with «sab topics dekho» (card, R):
  the card is student-voice, the title is chrome — both individually
  approved.
- Marker aria-labels are the only English-only aria strings; they name
  app-domain concepts with no natural Urdu chrome name.
