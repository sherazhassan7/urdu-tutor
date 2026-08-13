#!/usr/bin/env node
// Post-pilot analysis export. Pulls interactions + quiz_attempts from
// Supabase and writes CSVs plus a readable stdout summary.
//
//   set -a; . ./.env.local; set +a
//   node scripts/export-study-data.mjs [--logs vercel-logs.txt] [--out DIR]
//
// Verifier failure rate BY TYPE and FOLLOWUP_GAP occurrences live in the
// server console logs (VERIFY_FAILURE / FOLLOWUP_GAP / MATH_TURN JSON
// lines), not in Supabase — pass a Vercel log export via --logs to include
// them; without it those sections report what Supabase alone can support.
//
// Defensive by design: this runs against whatever the pilot actually
// produced — sessions with one turn, missing quiz rows, null columns and
// empty tables must summarize, not crash.
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const OUT_DIR = flag("--out") ?? "study-export";
const LOGS_PATH = flag("--logs");

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set (source .env.local)");
  process.exit(1);
}
const db = createClient(url, key);

// ---------- fetch (paged — the free tier caps selects at 1000 rows) ----------
async function fetchAll(table, orderCol) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from(table)
      .select("*")
      .order(orderCol, { ascending: true })
      .range(from, from + 999);
    if (error) {
      console.error(`fetch ${table}: ${error.message}`);
      return rows; // partial data beats a crash post-pilot
    }
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

const interactions = await fetchAll("interactions", "timestamp");
const quizzes = await fetchAll("quiz_attempts", "timestamp");
console.log(`fetched: ${interactions.length} interactions, ${quizzes.length} quiz rows\n`);

// ---------- helpers ----------
const bySession = new Map();
for (const r of interactions) {
  const s = r.session_id ?? "(null)";
  if (!bySession.has(s)) bySession.set(s, []);
  bySession.get(s).push(r);
}
const csvEscape = (v) => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const writeCsv = (file, header, rows) => {
  const body = rows.map((r) => header.map((h) => csvEscape(r[h])).join(","));
  writeFileSync(path.join(OUT_DIR, file), [header.join(","), ...body].join("\n") + "\n");
  console.log(`wrote ${path.join(OUT_DIR, file)} (${rows.length} rows)`);
};
const pct = (n, d) => (d > 0 ? `${((100 * n) / d).toFixed(1)}%` : "n/a");

mkdirSync(OUT_DIR, { recursive: true });

// ---------- per session ----------
const quizBySession = new Map();
for (const q of quizzes) {
  const s = q.session_id ?? "(null)";
  if (!quizBySession.has(s)) quizBySession.set(s, []);
  quizBySession.get(s).push(q);
}
const sessionRows = [];
const allSessionIds = new Set([...bySession.keys(), ...quizBySession.keys()]);
for (const sid of allSessionIds) {
  const turns = bySession.get(sid) ?? [];
  const qs = quizBySession.get(sid) ?? [];
  const pre = qs.find((q) => q.phase === "pre" && !q.dismissed);
  const post = qs.filter((q) => q.phase === "post" && !q.dismissed).pop();
  const dismissedPre = qs.some((q) => q.phase === "pre" && q.dismissed);
  sessionRows.push({
    session_id: sid,
    turns: turns.length,
    concepts_covered: [...new Set(turns.map((t) => t.concept_tag).filter(Boolean))].join("; "),
    quiz_pre_score: pre?.score ?? "",
    quiz_post_score: post?.score ?? "",
    quiz_pre_dismissed: dismissedPre ? "yes" : "",
    verification_failures: turns.filter((t) => t.verification_passed === false).length,
    math_turns: turns.filter((t) => t.math_present === true).length,
    audio_plays: turns.filter((t) => t.audio_played === true).length,
    first_seen: turns[0]?.timestamp ?? qs[0]?.timestamp ?? "",
  });
}
writeCsv("sessions.csv",
  ["session_id", "turns", "concepts_covered", "quiz_pre_score", "quiz_post_score",
   "quiz_pre_dismissed", "verification_failures", "math_turns", "audio_plays", "first_seen"],
  sessionRows);

// ---------- per concept_tag ----------
const byConcept = new Map();
for (const r of interactions) {
  const c = r.concept_tag ?? "(null)";
  if (!byConcept.has(c)) byConcept.set(c, []);
  byConcept.get(c).push(r);
}
const conceptRows = [];
for (const [tag, rows] of [...byConcept.entries()].sort((a, b) => b[1].length - a[1].length)) {
  const steps = rows.map((r) => r.difficulty_step).filter((s) => Number.isFinite(s));
  const dist = { correct: 0, incorrect: 0, partial: 0, null: 0 };
  for (const r of rows) dist[r.prev_answer_correct ?? "null"] += 1;
  conceptRows.push({
    concept_tag: tag,
    asked: rows.length,
    avg_difficulty_step: steps.length
      ? (steps.reduce((a, b) => a + b, 0) / steps.length).toFixed(2)
      : "",
    prev_correct: dist.correct,
    prev_incorrect: dist.incorrect,
    prev_partial: dist.partial,
    prev_null: dist.null,
  });
}
writeCsv("concepts.csv",
  ["concept_tag", "asked", "avg_difficulty_step", "prev_correct", "prev_incorrect", "prev_partial", "prev_null"],
  conceptRows);

// ---------- turns-to-understanding (migration-file derivation) ----------
// Per (session, concept): turns from the concept's first appearance until
// the first turn that STARTS a run of 3+ consecutive prev_answer_correct ==
// "correct" — the same threshold rule 8 uses to stop escalating. Sessions
// that never reach such a run yield no value (reported separately).
const ttuRows = [];
let ttuReached = 0, ttuNotReached = 0;
for (const [sid, turns] of bySession.entries()) {
  const seqByConcept = new Map();
  for (const t of turns) {
    const c = t.concept_tag ?? "(null)";
    if (!seqByConcept.has(c)) seqByConcept.set(c, []);
    seqByConcept.get(c).push(t);
  }
  for (const [tag, seq] of seqByConcept.entries()) {
    let runStart = -1, run = 0, found = -1;
    for (let i = 0; i < seq.length; i++) {
      if (seq[i].prev_answer_correct === "correct") {
        if (run === 0) runStart = i;
        run += 1;
        if (run >= 3) { found = runStart; break; }
      } else {
        run = 0;
      }
    }
    if (found >= 0) {
      ttuReached += 1;
      ttuRows.push({ session_id: sid, concept_tag: tag, turns_to_understanding: found + 1, turns_on_concept: seq.length });
    } else {
      ttuNotReached += 1;
      ttuRows.push({ session_id: sid, concept_tag: tag, turns_to_understanding: "", turns_on_concept: seq.length });
    }
  }
}
writeCsv("turns_to_understanding.csv",
  ["session_id", "concept_tag", "turns_to_understanding", "turns_on_concept"], ttuRows);

// ---------- verifier coverage ----------
const mathTurns = interactions.filter((r) => r.math_present === true);
const verified = mathTurns.filter((r) => r.verification_passed === true).length;
const failed = mathTurns.filter((r) => r.verification_passed === false).length;
// Denominator for coverage: turns whose concept is maths (server MATH_TURN
// logs are more precise but console-only; concept_tag is the Supabase proxy).
const mathConceptTurns = interactions.filter((r) => (r.concept_tag ?? "").startsWith("math."));

// ---------- optional server-log parsing (verifier types, FOLLOWUP_GAP) ----------
let verifyFailuresByType = null, gapsByTag = null, mathTurnLogLines = null;
if (LOGS_PATH && existsSync(LOGS_PATH)) {
  verifyFailuresByType = new Map(); gapsByTag = new Map(); mathTurnLogLines = 0;
  for (const line of readFileSync(LOGS_PATH, "utf8").split("\n")) {
    const grab = (marker) => {
      const i = line.indexOf(marker);
      if (i < 0) return null;
      try { return JSON.parse(line.slice(i + marker.length)); } catch { return null; }
    };
    const vf = grab("VERIFY_FAILURE ");
    if (vf?.verifier_type) verifyFailuresByType.set(vf.verifier_type, (verifyFailuresByType.get(vf.verifier_type) ?? 0) + 1);
    const gap = grab("FOLLOWUP_GAP ");
    if (gap?.concept_tag) gapsByTag.set(gap.concept_tag, (gapsByTag.get(gap.concept_tag) ?? 0) + 1);
    if (line.includes("MATH_TURN ")) mathTurnLogLines += 1;
  }
}

// ---------- summary ----------
const scored = sessionRows.filter((s) => s.quiz_pre_score !== "" && s.quiz_post_score !== "");
const ttuVals = ttuRows.map((r) => r.turns_to_understanding).filter((v) => v !== "");
console.log(`
================ STUDY SUMMARY ================
Sessions: ${allSessionIds.size} (${sessionRows.filter((s) => s.turns > 0).length} with turns; ${sessionRows.filter((s) => s.turns === 1).length} single-turn)
Interactions: ${interactions.length} across ${byConcept.size} concept tags

Quiz: ${quizzes.length} rows — pre taken ${quizzes.filter((q) => q.phase === "pre" && !q.dismissed).length}, pre dismissed ${quizzes.filter((q) => q.phase === "pre" && q.dismissed).length}, post taken ${quizzes.filter((q) => q.phase === "post" && !q.dismissed).length}
Pre/post pairs: ${scored.length}${scored.length ? ` — mean pre ${(scored.reduce((a, s) => a + Number(s.quiz_pre_score), 0) / scored.length).toFixed(2)}, mean post ${(scored.reduce((a, s) => a + Number(s.quiz_post_score), 0) / scored.length).toFixed(2)}` : ""}

Top concepts: ${conceptRows.slice(0, 5).map((c) => `${c.concept_tag} (${c.asked})`).join(", ") || "none"}

Turns-to-understanding: reached in ${ttuReached}/${ttuReached + ttuNotReached} (session, concept) pairs${ttuVals.length ? `; median ${[...ttuVals].sort((a, b) => a - b)[Math.floor(ttuVals.length / 2)]} turns` : ""}

Verifier coverage: ${mathTurns.length} turns carried a math object; ${verified} verified, ${failed} failed after retry (${pct(verified, mathTurns.length)} pass)
  math-concept turns with a math object: ${pct(mathTurns.filter((r) => (r.concept_tag ?? "").startsWith("math.")).length, mathConceptTurns.length)} of ${mathConceptTurns.length}
${verifyFailuresByType
  ? `  failures by verifier type: ${[...verifyFailuresByType.entries()].map(([t, n]) => `${t}=${n}`).join(", ") || "none in logs"}`
  : "  failures by verifier type: n/a — pass --logs <vercel log export> (VERIFY_FAILURE lines are console-only)"}
${gapsByTag
  ? `FOLLOWUP_GAP by tag: ${[...gapsByTag.entries()].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t}=${n}`).join(", ") || "none in logs"}`
  : "FOLLOWUP_GAP by tag: n/a — console-only, pass --logs"}
===============================================
CSVs in ${OUT_DIR}/: sessions.csv, concepts.csv, turns_to_understanding.csv
`);
