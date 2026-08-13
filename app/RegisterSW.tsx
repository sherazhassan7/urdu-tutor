"use client";

import { useEffect } from "react";

// Registers the offline-shell service worker (public/sw.js). Production
// only — in dev, turbopack's hashed assets churn every rebuild and a
// caching SW makes hot reload lie to you.
export default function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline shell is an enhancement — a failed registration must never
      // affect the app.
    });
  }, []);
  return null;
}
