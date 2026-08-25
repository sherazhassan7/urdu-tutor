// Generates lib/diagram-manifest.json from whatever SVGs actually exist in
// public/diagrams/. Run after adding or editing a diagram:
//
//   node scripts/generate-diagram-manifest.mjs
//
// The manifest is injected into the DYNAMIC (uncached) portion of the
// system prompt at request time (app/api/explain/route.ts), so the model is
// told exactly which diagram_ids exist and which element ids each one
// exposes for `highlight` — instead of guessing and being told to leave the
// field empty when unsure. Keeping it in the dynamic block (not the cached
// system.md) means adding a diagram doesn't invalidate the ~8k-token cache.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const diagramsDir = path.join(root, "public", "diagrams");

const attr = (svg, name) => svg.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? "";

const manifest = readdirSync(diagramsDir)
  .filter((f) => f.endsWith(".svg"))
  .sort()
  .map((file) => {
    const svg = readFileSync(path.join(diagramsDir, file), "utf8");
    // Highlightable elements are marked with data-hl; their id is the token
    // the response contract's `highlight` array uses.
    const highlights = [...svg.matchAll(/<[^>]*\bid="([^"]+)"[^>]*\bdata-hl\b/g)]
      .map((m) => m[1]);
    // data-hl can appear before id in source order too — catch both.
    const highlightsAlt = [...svg.matchAll(/<[^>]*\bdata-hl\b[^>]*\bid="([^"]+)"/g)]
      .map((m) => m[1]);
    const ids = [...new Set([...highlights, ...highlightsAlt])].sort();
    return {
      id: path.basename(file, ".svg"),
      title_en: attr(svg, "data-title-en"),
      title_ur: attr(svg, "data-title-ur"),
      // The inline renderer reserves the diagram's exact aspect before the
      // SVG arrives, so the check question below never shifts.
      viewBox: attr(svg, "viewBox"),
      highlights: ids,
    };
  });

writeFileSync(
  path.join(root, "lib", "diagram-manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(`Wrote lib/diagram-manifest.json — ${manifest.length} diagrams:`);
for (const d of manifest) {
  console.log(`  ${d.id}  [${d.highlights.join(", ")}]`);
}
