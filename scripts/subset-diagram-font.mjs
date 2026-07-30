#!/usr/bin/env node
// Regenerates public/fonts/noto-nastaliq-diagram.woff2 from whatever
// Arabic-range glyphs the diagram SVGs actually use. Run after adding or
// editing a diagram (also wired into `npm run diagrams:build`, which runs
// this then the manifest generator then verify-diagrams):
//
//   node scripts/subset-diagram-font.mjs
//
// Requires Python 3 with fonttools + brotli (`pip3 install fonttools
// brotli`) — same tool used to produce the source arabic-slice font in
// public/fonts/noto-nastaliq-urdu-arabic.woff2. This script only re-derives
// the glyph list and re-subsets; it does not fetch new source fonts.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const diagramsDir = path.join(root, "public", "diagrams");
const sourceFont = path.join(
  root,
  "public",
  "fonts",
  "noto-nastaliq-urdu-arabic.woff2",
);
const outputFont = path.join(
  root,
  "public",
  "fonts",
  "noto-nastaliq-diagram.woff2",
);
const glyphListFile = path.join(root, ".diagram-glyphs.txt");

// Collect every Arabic-range codepoint (+ ZWNJ/ZWJ/space) that appears
// anywhere in the diagram SVGs — .ur tspan text and data-title-ur attrs.
const chars = new Set([" ", "‌", "‍"]);
const svgFiles = readdirSync(diagramsDir).filter((f) => f.endsWith(".svg"));
for (const file of svgFiles) {
  const text = readFileSync(path.join(diagramsDir, file), "utf8");
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp >= 0x0600 && cp <= 0x06ff) chars.add(ch);
  }
}

const glyphList = [...chars].sort().join("");
writeFileSync(glyphListFile, glyphList, "utf8");

console.log(
  `${svgFiles.length} diagram SVGs -> ${chars.size} unique glyphs to keep`,
);

try {
  execFileSync(
    "python3",
    [
      "-m",
      "fontTools.subset",
      sourceFont,
      `--text-file=${glyphListFile}`,
      "--flavor=woff2",
      "--layout-features=*", // Nastaliq needs its full GSUB/GPOS shaping tables
      `--output-file=${outputFont}`,
    ],
    { stdio: "inherit" },
  );
} catch (err) {
  console.error(
    "\nFont subsetting failed. Requires: pip3 install fonttools brotli",
  );
  throw err;
}

const outputBytes = readFileSync(outputFont).length;
console.log(`Wrote ${path.relative(root, outputFont)} — ${outputBytes} bytes`);
