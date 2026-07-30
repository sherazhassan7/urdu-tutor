import { notFound } from "next/navigation";

// Blocks every /debug/* route in a real Vercel production deployment —
// students must not be able to reach the SSML comparison page, the bidi
// test grid, or the diagram inspector.
//
// Gated on VERCEL_ENV, not NODE_ENV: `next start` (what this whole project
// has been tested against all session, including via `npm run build &&
// npx next start`) sets NODE_ENV=production locally too — gating on that
// would 404 these pages during ordinary local verification. VERCEL_ENV is
// only set by Vercel itself, and only "production" for the production
// deployment (preview deployments get "preview") — so this check is true
// in exactly the place it needs to be, and nowhere else. ENABLE_DEBUG_ROUTES
// is an explicit escape hatch if a production instance ever needs debug
// pages reachable temporarily (e.g. to show a colleague).
export function requireDebugRoutes(): void {
  const isVercelProduction = process.env.VERCEL_ENV === "production";
  const override = process.env.ENABLE_DEBUG_ROUTES === "1";
  if (isVercelProduction && !override) {
    notFound();
  }
}
