import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { client } from "./supabase";

// Production fix: the original cache wrote to path.join(process.cwd(), ...)
// — on Vercel serverless, process.cwd() is the deployed bundle directory,
// which is READ-ONLY. That wasn't just "cache silently misses in
// production" (SPEC section 1's whole cost case), it was mkdirSync/
// writeFileSync throwing EROFS uncaught on every cache-miss request — a
// crash AFTER already paying for the Azure call, on every single audio
// request in production, forever.
//
// Primary cache: Supabase Storage (same project/credentials as
// lib/supabase.ts — one "is Supabase configured?" check for the app, no
// new service to provision). Falls back to a filesystem cache in
// os.tmpdir() — NOT process.cwd() — when Supabase isn't configured, so
// local dev keeps working without a project, and even in an unconfigured
// production deploy this never throws (tmpdir is always writable, though
// on serverless it's ephemeral per-instance — a same-invocation fallback,
// not a real fix; Supabase is the fix).
const BUCKET = "tts-cache";
const TMP_CACHE_DIR = path.join(tmpdir(), "urdu-tutor-audio-cache");

let bucketEnsured = false;
async function ensureBucket(): Promise<void> {
  if (bucketEnsured) return;
  bucketEnsured = true; // attempt once per process lifetime, not per request
  const db = client();
  if (!db) return;
  const { error } = await db.storage.createBucket(BUCKET, {
    public: false,
    fileSizeLimit: "5MB",
  });
  // "already exists" is the expected steady-state outcome after the first
  // successful creation — not an error worth logging.
  if (error && !/already exists/i.test(error.message)) {
    console.error("AUDIO_CACHE_BUCKET_ERROR", error.message);
  }
}

export async function getCachedAudio(
  hash: string,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const db = client();
  if (db) {
    await ensureBucket();
    const { data, error } = await db.storage.from(BUCKET).download(`${hash}.mp3`);
    if (!error && data) {
      return new Uint8Array(await data.arrayBuffer());
    }
    if (error && !/not found|not_found|404/i.test(error.message)) {
      console.error("AUDIO_CACHE_READ_ERROR", error.message);
    }
    return null; // do NOT fall through to tmpdir when Supabase IS configured —
    // that would silently split the cache across two backends.
  }

  const tmpPath = path.join(TMP_CACHE_DIR, `${hash}.mp3`);
  if (existsSync(tmpPath)) {
    try {
      return new Uint8Array(readFileSync(tmpPath));
    } catch (err) {
      console.error(
        "AUDIO_CACHE_READ_ERROR",
        err instanceof Error ? err.message : String(err),
      );
    }
  }
  return null;
}

export async function putCachedAudio(
  hash: string,
  audio: Uint8Array,
): Promise<void> {
  const db = client();
  if (db) {
    await ensureBucket();
    const { error } = await db.storage
      .from(BUCKET)
      .upload(`${hash}.mp3`, audio, {
        contentType: "audio/mpeg",
        upsert: false,
      });
    // "already exists" happens under concurrent first-requests for the same
    // text — not an error, the cache is populated either way.
    if (error && !/already exists|duplicate/i.test(error.message)) {
      console.error("AUDIO_CACHE_WRITE_ERROR", error.message);
    }
    return;
  }

  // Best-effort tmpdir fallback — never throws into the caller. Audio
  // generation must succeed for the student even if caching fails.
  try {
    mkdirSync(TMP_CACHE_DIR, { recursive: true });
    writeFileSync(path.join(TMP_CACHE_DIR, `${hash}.mp3`), audio);
  } catch (err) {
    console.error(
      "AUDIO_CACHE_WRITE_ERROR",
      err instanceof Error ? err.message : String(err),
    );
  }
}
