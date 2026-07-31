#!/usr/bin/env node
// Regenerate the docs/tts-samples clips at the CURRENT production TTS settings
// (rate +0% + staged breaks — see lib/tts-ssml.ts). Uses each example's live
// `speech` field from prompts/system.md (variant A), so the clips always match
// what the app actually says. Writes to docs/tts-samples/new-rate0-breaks/ and
// leaves the old clips in place, so the two settings can be compared directly.
//
//   set -a; . ./.env.local; set +a
//   node --experimental-strip-types scripts/gen-tts-samples.mts
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildStudentSsml } from "../lib/tts-ssml.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(root, "docs", "tts-samples", "new-rate0-breaks");
const OUTPUT_FORMAT = "audio-16khz-64kbitrate-mono-mp3";

// [example number, output basename] — same five slots as the old clips.
const SLOTS: [number, string][] = [
  [1, "example01-cell"],
  [4, "example04-area-perimeter"],
  [5, "example05-gravity"],
  [7, "example07-atom-molecule"],
  [9, "example09-blood"],
];

const source = readFileSync(path.join(root, "prompts", "system.md"), "utf8");

function speechForExample(n: number): string {
  const re = new RegExp(
    `### Example ${n} —[\\s\\S]*?\`\`\`json\\n([\\s\\S]*?)\\n\`\`\``,
  );
  const m = source.match(re);
  if (!m) throw new Error(`Example ${n} not found in prompts/system.md`);
  return (JSON.parse(m[1]) as { speech: string }).speech;
}

async function synth(ssml: string): Promise<Uint8Array> {
  const region = process.env.AZURE_SPEECH_REGION;
  const key = process.env.AZURE_SPEECH_KEY;
  if (!region || !key) {
    throw new Error("AZURE_SPEECH_REGION / AZURE_SPEECH_KEY not set (source .env.local)");
  }
  const res = await fetch(
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": OUTPUT_FORMAT,
        "User-Agent": "urdu-tutor-samples",
      },
      body: ssml,
    },
  );
  if (!res.ok) {
    throw new Error(`Azure ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

mkdirSync(OUT_DIR, { recursive: true });
for (const [n, name] of SLOTS) {
  const speech = speechForExample(n);
  const ssml = buildStudentSsml(speech); // production settings: +0% + breaks
  const audio = await synth(ssml);
  const out = path.join(OUT_DIR, `${name}.mp3`);
  writeFileSync(out, audio);
  console.log(`✓ ${path.relative(root, out)} (${audio.length} bytes)`);
}
console.log(`\nDone — ${SLOTS.length} clips in ${path.relative(root, OUT_DIR)}`);
