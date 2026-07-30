#!/usr/bin/env node
// Committed CI-grade check for the diagram system (SPEC.md section 4).
// Starts a real dev server, loads /debug/diagrams in a real Chromium via
// Playwright, and for every diagram:
//
//   1. FAILS (exit 1) if any <text> label's SVG-space bounding box falls
//      outside the diagram's viewBox — a clipped label, reported with the
//      label's own id (or text content, when no id exists on that node)
//      and the overflow amount in user units on each side that clips.
//   2. FAILS if the "Noto Nastaliq Diagram" subset font did not reach
//      document.fonts with status "loaded" — i.e. it silently fell back
//      to a different font (broken shaping or the wrong, unsubsetted file).
//   3. WARNS (does not fail) on any pair of overlapping label bounding
//      boxes within the same diagram — readable but crowded.
//
// Run: node scripts/verify-diagrams.mjs   (or: npm run verify:diagrams)
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 4173;
const BASE_URL = `http://localhost:${PORT}`;

function waitForServer(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = async () => {
      try {
        const res = await fetch(url);
        if (res.ok || res.status === 404) return resolve();
      } catch {
        // not up yet
      }
      if (Date.now() > deadline) {
        return reject(new Error(`Dev server didn't respond within ${timeoutMs}ms`));
      }
      setTimeout(attempt, 300);
    };
    attempt();
  });
}

async function main() {
  console.log(`Starting dev server on :${PORT}...`);
  const server = spawn(
    "npx",
    ["next", "dev", "--turbopack", "--port", String(PORT)],
    { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
  );
  let serverOutput = "";
  server.stdout.on("data", (d) => (serverOutput += d));
  server.stderr.on("data", (d) => (serverOutput += d));

  const failures = [];
  const warnings = [];

  try {
    await waitForServer(BASE_URL, 45000);

    const browser = await chromium.launch();
    const page = await browser.newPage({
      viewport: { width: 380, height: 1500 },
      deviceScaleFactor: 2,
    });
    await page.goto(`${BASE_URL}/debug/diagrams`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);

    // Turn on every highlight toggle so highlight-state glyphs/strokes are
    // covered by the same pass, matching what a student actually sees.
    for (const b of await page.$$("button")) await b.click();
    await page.waitForTimeout(200);

    // 2. Font-resolution check — once, globally (the family either loaded
    // or it didn't; not per-diagram).
    const fontStatus = await page.evaluate(() => {
      const face = [...document.fonts].find(
        (f) => f.family === "Noto Nastaliq Diagram",
      );
      return face ? face.status : "not-in-document-fonts";
    });
    if (fontStatus !== "loaded") {
      failures.push(
        `Font check: "Noto Nastaliq Diagram" status is "${fontStatus}", not "loaded" — ` +
          `.ur text is falling back to a different font.`,
      );
    } else {
      console.log(`✓ Noto Nastaliq Diagram subset font: loaded`);
    }

    const cards = await page.$$(".diagram-card");
    console.log(`Found ${cards.length} diagram card(s) on /debug/diagrams\n`);

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const result = await card.evaluate((cardEl) => {
        const svg = cardEl.querySelector("svg");
        if (!svg) return { id: "(unknown)", error: "no <svg> found in card" };

        const vb = svg.viewBox.baseVal; // {x, y, width, height} in user units
        const texts = [...svg.querySelectorAll("text")];
        const boxes = texts.map((t, idx) => {
          const b = t.getBBox();
          const label =
            t.id || t.textContent.trim().split("\n")[0] || `text#${idx}`;
          return { label, x: b.x, y: b.y, width: b.width, height: b.height };
        });

        const overflowLabels = boxes.map((b) => {
          const overflow = {
            left: Math.max(0, vb.x - b.x),
            top: Math.max(0, vb.y - b.y),
            right: Math.max(0, b.x + b.width - (vb.x + vb.width)),
            bottom: Math.max(0, b.y + b.height - (vb.y + vb.height)),
          };
          const clipped = Object.values(overflow).some((v) => v > 0.5); // >0.5 user-unit tolerance
          return { ...b, overflow, clipped };
        });

        const overlaps = [];
        for (let a = 0; a < boxes.length; a++) {
          for (let bI = a + 1; bI < boxes.length; bI++) {
            const A = boxes[a];
            const B = boxes[bI];
            const ix = Math.min(A.x + A.width, B.x + B.width) - Math.max(A.x, B.x);
            const iy = Math.min(A.y + A.height, B.y + B.height) - Math.max(A.y, B.y);
            if (ix > 1 && iy > 1) {
              overlaps.push({ a: A.label, b: B.label, ix, iy });
            }
          }
        }

        return {
          id: svg.getAttribute("aria-label") || svg.id || "(unnamed)",
          viewBox: { x: vb.x, y: vb.y, width: vb.width, height: vb.height },
          overflowLabels,
          overlaps,
        };
      });

      if (result.error) {
        failures.push(`Diagram ${i}: ${result.error}`);
        continue;
      }

      console.log(
        `[${result.id}] viewBox=${result.viewBox.x} ${result.viewBox.y} ${result.viewBox.width} ${result.viewBox.height}`,
      );

      const clipped = result.overflowLabels.filter((b) => b.clipped);
      if (clipped.length === 0) {
        console.log(`  ✓ all ${result.overflowLabels.length} labels within viewBox`);
      } else {
        for (const b of clipped) {
          const sides = Object.entries(b.overflow)
            .filter(([, v]) => v > 0.5)
            .map(([side, v]) => `${side}=${v.toFixed(1)}`)
            .join(", ");
          const msg = `Diagram "${result.id}": label "${b.label}" clipped (overflow ${sides})`;
          failures.push(msg);
          console.log(`  ✗ ${msg}`);
        }
      }

      if (result.overlaps.length > 0) {
        for (const o of result.overlaps) {
          const msg = `Diagram "${result.id}": labels "${o.a}" and "${o.b}" overlap (${o.ix.toFixed(1)}x${o.iy.toFixed(1)} user units)`;
          warnings.push(msg);
          console.log(`  ⚠ ${msg}`);
        }
      }
      console.log("");
    }

    await browser.close();
  } finally {
    server.kill();
  }

  console.log("─".repeat(60));
  console.log(`${warnings.length} warning(s), ${failures.length} failure(s)`);
  if (failures.length > 0) {
    console.log("\nFAILURES:");
    for (const f of failures) console.log(`  - ${f}`);
    console.log(`\nverify-diagrams: FAILED\n`);
    process.exitCode = 1;
  } else {
    console.log(`\nverify-diagrams: PASSED\n`);
  }
}

main().catch((err) => {
  console.error("verify-diagrams: crashed —", err);
  process.exitCode = 1;
});
