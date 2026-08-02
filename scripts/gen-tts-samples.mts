#!/usr/bin/env node
// Regenerate the docs/tts-samples clips at the CURRENT production TTS settings,
// for either provider. Uses each example's live `speech` field from
// prompts/system.md (variant A), so the clips always match what the app says.
//
//   set -a; . ./.env.local; set +a
//   node --experimental-strip-types scripts/gen-tts-samples.mts eleven   # -> docs/tts-samples/eleven-production/
//   node --experimental-strip-types scripts/gen-tts-samples.mts azure    # -> docs/tts-samples/new-rate0-breaks/
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildStudentSsml } from "../lib/tts-ssml.ts";
import {
  buildElevenText,
  ELEVEN_MODEL_ID,
  ELEVEN_VOICE_ID,
  ELEVEN_OUTPUT_FORMAT,
} from "../lib/tts-eleven.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const provider = process.argv[2] === "eleven" ? "eleven" : "azure";
const OUT_DIR = path.join(
  root,
  "docs",
  "tts-samples",
  provider === "eleven" ? "eleven-production" : "new-rate0-breaks",
);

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

async function synthAzure(speech: string): Promise<Uint8Array> {
  const region = process.env.AZURE_SPEECH_REGION;
  const key = process.env.AZURE_SPEECH_KEY;
  if (!region || !key) throw new Error("AZURE creds not set");
  const res = await fetch(
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-16khz-64kbitrate-mono-mp3",
        "User-Agent": "urdu-tutor-samples",
      },
      body: buildStudentSsml(speech),
    },
  );
  if (!res.ok) throw new Error(`Azure ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function synthEleven(speech: string): Promise<Uint8Array> {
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

mkdirSync(OUT_DIR, { recursive: true });
for (const [n, name] of SLOTS) {
  const speech = speechForExample(n);
  const audio = provider === "eleven" ? await synthEleven(speech) : await synthAzure(speech);
  const out = path.join(OUT_DIR, `${name}.mp3`);
  writeFileSync(out, audio);
  console.log(`✓ ${path.relative(root, out)} (${audio.length} bytes)`);
}
console.log(`\nDone — ${SLOTS.length} ${provider} clips in ${path.relative(root, OUT_DIR)}`);
