# Pre-generated first-turn responses

The pre-generation path: freeze the canonical response for the highest-traffic
first-turn questions and pre-render their audio with the better (ElevenLabs)
voice, once. Produced by `scripts/pregen-firstturn.mts`.

- **`responses.json`** — canonical response per top question. `/api/explain`
  serves it verbatim for an exact first-turn match (no model call), so the
  speech string is deterministic and its audio is a guaranteed cache hit.
  Only these exact first-turn questions are frozen; everything else stays live
  and re-phrases freely.
- **`audio/<sha256(speech)>.mp3`** — pre-rendered ElevenLabs audio, keyed by
  the raw speech string. `/api/speak` serves it directly when present
  (ElevenLabs voice, zero ongoing cost), regardless of the live provider;
  otherwise the request falls through to Azure.

**Status:** `responses.json` is populated (10 questions). The `audio/` files are
**not yet rendered** — generating them exhausted the ElevenLabs free tier
(10,000 chars/month) mid-run. Re-run the script when the quota resets (it is
idempotent — it skips hashes already on disk):

```
# dev server running on :4175
set -a; . ./.env.local; set +a
node --experimental-strip-types scripts/pregen-firstturn.mts
```
