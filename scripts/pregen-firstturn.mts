#!/usr/bin/env node
// Pre-generation path: freeze the canonical response for the highest-traffic
// first-turn questions and pre-render their audio with the BETTER (ElevenLabs)
// voice, once. At runtime /api/explain serves the canonical response for an
// exact first-turn match (so the speech string is deterministic) and
// /api/speak serves the matching pre-rendered ElevenLabs file — a guaranteed
// hit at zero ongoing cost. Everything else stays live + varied on Azure.
//
//   (dev server must be running on :$PORT)
//   set -a; . ./.env.local; set +a
//   node --experimental-strip-types scripts/pregen-firstturn.mts
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildElevenText,
  ELEVEN_MODEL_ID,
  ELEVEN_VOICE_ID,
  ELEVEN_OUTPUT_FORMAT,
} from "../lib/tts-eleven.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = process.env.PORT ?? "4175";
const OUT_JSON = path.join(root, "data", "pregen", "responses.json");
const OUT_AUDIO = path.join(root, "data", "pregen", "audio");

// The 10 most likely first-turn questions for the current content, phrased as
// students actually type them (Roman Urdu). "per chapter" — this is the
// current working set; add a block per chapter and re-run to scale.
const QUESTIONS: { chapter: string; question: string }[] = [
  { chapter: "g6-cells", question: "sir plant cell aur animal cell mein kya farq hai" },
  { chapter: "g6-cells", question: "cell kya hota hai" },
  { chapter: "g6-maths", question: "sir factor kya hota hai" },
  { chapter: "g6-maths", question: "area aur perimeter mein farq kya hai" },
  { chapter: "g6-physics", question: "gravity kya hoti hai" },
  { chapter: "g6-physics", question: "series circuit kya hota hai" },
  { chapter: "g6-chem", question: "atom aur molecule mein kya farq hai" },
  { chapter: "g6-chem", question: "molecule kya hota hai" },
  { chapter: "g6-chem", question: "acid kya hota hai" },
  { chapter: "g6-bio", question: "insaan ka khoon red kyun hota hai" },
];

async function canonicalResponse(question: string) {
  // Call the live route so maths answers go through verification.
  const res = await fetch(`http://localhost:${PORT}/api/explain`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: question, sessionId: `pregen-${Date.now()}`, history: [] }),
  });
  if (!res.ok || !res.body) throw new Error(`/api/explain ${res.status}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let data: any = null;
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
      if (!line.trim()) continue;
      const ev = JSON.parse(line);
      if (ev.t === "final") data = ev.data;
    }
    if (done) break;
  }
  if (!data) throw new Error("no final event");
  return data;
}

async function renderEleven(speech: string): Promise<Uint8Array> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error("ELEVENLABS_API_KEY not set");
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${ELEVEN_VOICE_ID}?output_format=${ELEVEN_OUTPUT_FORMAT}`,
    {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text: buildElevenText(speech), model_id: ELEVEN_MODEL_ID }),
    },
  );
  if (!res.ok) throw new Error(`Eleven ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return new Uint8Array(await res.arrayBuffer());
}

mkdirSync(OUT_AUDIO, { recursive: true });

// Phase 1 — canonical responses (free; /api/explain). Written first so a later
// audio failure never loses this.
const records: any[] = [];
for (const { chapter, question } of QUESTIONS) {
  const response = await canonicalResponse(question);
  const speechHash = createHash("sha256").update(response.speech, "utf8").digest("hex");
  records.push({ chapter, question, speechHash, response });
  console.log(`response: ${question}  ->  ${speechHash.slice(0, 12)}`);
}
writeFileSync(OUT_JSON, JSON.stringify(records, null, 2) + "\n", "utf8");
console.log(`\nWrote ${records.length} canonical responses -> ${path.relative(root, OUT_JSON)}`);

// Phase 2 — pre-render audio (ElevenLabs; best-effort). Idempotent: skips a
// hash already on disk, and tolerates quota/errors so a partial run resumes
// cleanly when the quota resets.
let rendered = 0, skipped = 0, failed = 0, chars = 0;
for (const r of records) {
  const out = path.join(OUT_AUDIO, `${r.speechHash}.mp3`);
  if (existsSync(out)) { skipped++; continue; }
  try {
    const audio = await renderEleven(r.response.speech);
    writeFileSync(out, audio);
    rendered++;
    chars += buildElevenText(r.response.speech).length;
    console.log(`✓ audio ${r.speechHash.slice(0, 12)}.mp3 (${audio.length} B)`);
  } catch (e) {
    failed++;
    console.log(`✗ audio ${r.speechHash.slice(0, 12)}: ${(e as Error).message.slice(0, 120)}`);
  }
}
console.log(`\naudio: ${rendered} rendered, ${skipped} already present, ${failed} failed`);
console.log(`one-off ElevenLabs characters this run: ${chars}`);
