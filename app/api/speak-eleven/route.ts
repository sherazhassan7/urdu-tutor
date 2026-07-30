import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";

// Benchmark route, alongside app/api/speak/route.ts (Azure) — not a
// replacement. Same interface, same SHA-256 cache pattern, separate cache
// directory so the two never collide or share a hit-rate count.
//
// TODO(production): filesystem cache works in dev / single-box; Vercel
// serverless has no persistent disk — swap for object storage before
// launch, same as the Azure route's TODO.
const CACHE_DIR = path.join(process.cwd(), ".audio-cache-eleven");

// eleven_multilingual_v2, not v3 or flash: ElevenLabs' own docs recommend
// multilingual_v2 for "e-learning" and "multilingual projects requiring
// consistent voice quality across languages" — this is exactly that. v3
// targets character/audiobook dialogue with high emotional range (wrong
// register for a calm explaining teacher); flash targets low-latency
// real-time agents (irrelevant here — this is cached batch generation).
// Verified live against the API before committing (all three models 200'd
// on a code-switched Urdu string; picked on ElevenLabs' stated use-case
// guidance, not on which one happened to work).
const MODEL_ID = "eleven_multilingual_v2";

// "George" — a premade default-library voice (male, middle-aged, British,
// warm narration tone). This is ElevenLabs' own canonical example voice_id
// in their API reference docs, confirming it's a stable, always-available
// ID rather than a guess. Chosen over other defaults for the "narration"
// tag, which fits a tutor reading an explanation. Note the asymmetry with
// Azure: this is an English-native voice's timbre reused cross-lingually
// via the multilingual model, not a voice built for Urdu the way
// ur-PK-UzmaNeural is — worth listening for in the benchmark.
const VOICE_ID = "JBFqnCBsd6RMkjVDRZzb";

// 44.1kHz/64kbps mono mp3 — ElevenLabs has no 16kHz mp3 tier (Azure's
// format), so this is the closest bitrate match for a fair size comparison.
const OUTPUT_FORMAT = "mp3_44100_64";

let cacheHits = 0;
let cacheMisses = 0;

const RequestSchema = z.object({
  text: z.string().min(1).max(2000),
});

function logCacheEvent(hit: boolean) {
  if (hit) cacheHits += 1;
  else cacheMisses += 1;
  const total = cacheHits + cacheMisses;
  console.log(
    "TTS_ELEVEN_CACHE " +
      JSON.stringify({
        timestamp: new Date().toISOString(),
        hit,
        hits: cacheHits,
        misses: cacheMisses,
        hit_rate: Number((cacheHits / total).toFixed(3)),
      }),
  );
}

function mp3Response(data: Uint8Array<ArrayBuffer>): NextResponse {
  return new NextResponse(new Blob([data], { type: "audio/mpeg" }), {
    headers: { "content-type": "audio/mpeg" },
  });
}

export async function POST(request: Request) {
  // Not linked from student-facing UI — Azure won the provider decision,
  // this route is kept for the record only. Gated the same way as /debug/*
  // so it can't be discovered and hit repeatedly against the ElevenLabs
  // free-tier character quota in a real production deployment.
  const isVercelProduction = process.env.VERCEL_ENV === "production";
  const override = process.env.ENABLE_DEBUG_ROUTES === "1";
  if (isVercelProduction && !override) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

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

  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) {
    console.error("TTS_CONFIG_ERROR ELEVENLABS_API_KEY not set");
    return NextResponse.json(
      { error: "TTS not configured" },
      { status: 503 },
    );
  }

  const elevenResponse = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=${OUTPUT_FORMAT}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text, model_id: MODEL_ID }),
    },
  );

  if (!elevenResponse.ok) {
    console.error(
      "TTS_ELEVEN_ERROR " +
        JSON.stringify({
          status: elevenResponse.status,
          detail: (await elevenResponse.text()).slice(0, 200),
        }),
    );
    return NextResponse.json({ error: "TTS failed" }, { status: 502 });
  }

  const audio = new Uint8Array(await elevenResponse.arrayBuffer());
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(cachePath, audio);
  logCacheEvent(false);
  return mp3Response(audio);
}
