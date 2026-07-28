import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";

// TODO(production): a filesystem cache works in dev and on any single box,
// but Vercel serverless has no persistent disk — swap this for object
// storage (Vercel Blob / S3 / Supabase Storage) before launch. The cache
// key stays the same: SHA-256 of the speech text.
const CACHE_DIR = path.join(process.cwd(), ".audio-cache");

const VOICE = "ur-PK-UzmaNeural";
// 16kHz/64kbps mono: small enough for 3G, fine for speech.
const OUTPUT_FORMAT = "audio-16khz-64kbitrate-mono-mp3";
// Slightly brisk — a teacher explaining, not a voice reciting. Prosody rate
// is supported by every neural voice; ur-PK-UzmaNeural has no style tags
// (StyleList is null in the voices-list API), so rate is the only lever.
const SPEAKING_RATE = "+8.00%";

// Hit rate resets per server instance — good enough until the Supabase
// logging phase persists it. Explanations repeat across students, so this
// number is the whole cost case for the cache (SPEC section 1).
let cacheHits = 0;
let cacheMisses = 0;

const RequestSchema = z.object({
  // ALWAYS the speech field, never display — display carries Latin-script
  // terms the ur-PK voice mangles (SPEC section 2).
  text: z.string().min(1).max(2000),
});

function logCacheEvent(hit: boolean) {
  if (hit) cacheHits += 1;
  else cacheMisses += 1;
  const total = cacheHits + cacheMisses;
  console.log(
    "TTS_CACHE " +
      JSON.stringify({
        timestamp: new Date().toISOString(),
        hit,
        hits: cacheHits,
        misses: cacheMisses,
        hit_rate: Number((cacheHits / total).toFixed(3)),
      }),
  );
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function mp3Response(data: Uint8Array<ArrayBuffer>): NextResponse {
  return new NextResponse(new Blob([data], { type: "audio/mpeg" }), {
    headers: { "content-type": "audio/mpeg" },
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Expected { text }" }, { status: 400 });
  }
  const { text } = parsed.data;

  const hash = createHash("sha256").update(text, "utf8").digest("hex");
  const cachePath = path.join(CACHE_DIR, `${hash}.mp3`);

  if (existsSync(cachePath)) {
    logCacheEvent(true);
    return mp3Response(new Uint8Array(readFileSync(cachePath)));
  }

  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) {
    console.error(
      "TTS_CONFIG_ERROR AZURE_SPEECH_KEY / AZURE_SPEECH_REGION not set",
    );
    return NextResponse.json(
      { error: "TTS not configured" },
      { status: 503 },
    );
  }

  const ssml =
    `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='ur-PK'>` +
    `<voice name='${VOICE}'>` +
    `<prosody rate='${SPEAKING_RATE}'>${escapeXml(text)}</prosody>` +
    `</voice></speak>`;

  const azureResponse = await fetch(
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": OUTPUT_FORMAT,
        "User-Agent": "urdu-tutor",
      },
      body: ssml,
    },
  );

  if (!azureResponse.ok) {
    console.error(
      "TTS_AZURE_ERROR " +
        JSON.stringify({
          status: azureResponse.status,
          detail: (await azureResponse.text()).slice(0, 200),
        }),
    );
    return NextResponse.json({ error: "TTS failed" }, { status: 502 });
  }

  const audio = new Uint8Array(await azureResponse.arrayBuffer());
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(cachePath, audio);
  logCacheEvent(false);
  return mp3Response(audio);
}
