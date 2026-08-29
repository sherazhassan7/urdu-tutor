// WCAG contrast checker for the Phase 1 palette. Pairs are the REAL
// text/surface combinations in the app, enumerated from the colour
// inventory. Run: node contrast.mjs [path-to-globals.css]
// With a CSS path it parses --ui-* vars from :root and the dark block and
// checks the live file; without, it checks the candidate palette below.
import { readFileSync } from "node:fs";

const CANDIDATE = {
  light: {
    page: "#ffffff",
    pageDim: "#edeae2",
    paper: "#f7f4ec",
    line: "#e3ddcd",
    ink: "#262521",
    ink2: "#615d51",
    accent: "#0a6a52",
    accentInk: "#0a5b46",
    accentTint: "#e7f2ec",
    mathTint: "#eeeade",
    amberBg: "#fbf1d8",
    amberInk: "#6e5310",
    danger: "#a93226",
    white: "#ffffff",
    accentText: "#ffffff",
  },
  dark: {
    page: "#1b1b1e",
    pageDim: "#0f0f11",
    paper: "#26262b",
    line: "#3a3a41",
    ink: "#ededf0",
    ink2: "#a9a9b4",
    accent: "#0c7258",
    accentInk: "#5ecfa6",
    accentTint: "#24352d",
    mathTint: "#32323a",
    amberBg: "#3b3420",
    amberInk: "#e5d391",
    danger: "#e58a80",
    white: "#ffffff",
    accentText: "#ffffff",
  },
};

function lum(hex) {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(fg, bg) {
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

// Every text-on-surface pair that exists in the UI (from the inventory).
const PAIRS = [
  ["body/menu/title text", "ink", "page"],
  ["tutor bubble text + check question", "ink", "paper"],
  ["captions, secondary icons on page", "ink2", "page"],
  ["loading text, action icons on paper", "ink2", "paper"],
  ["student bubble / send / CTA text", "accentText", "accent"],
  ["links on page (نیا سوال)", "accentInk", "page"],
  ["play button on tutor bubble", "accentInk", "paper"],
  ["chip pressed / MCQ selected text", "accentInk", "accentTint"],
  ["offline banner", "amberInk", "amberBg"],
  ["maths chip text in tutor bubble", "ink", "mathTint"],
  ["jump FAB label", "page", "ink"],
  ["stop button glyph (page-on-ink2)", "page", "ink2"],
  ["danger text on page", "danger", "page"],
  ["starter/follow-up card text", "ink", "paper"],
  ["science text on page", "sciInk", "page"],
  ["science text on science tint", "sciInk", "sciBg"],
  ["maths text on page", "mathInk", "page"],
  ["maths text on maths tint", "mathInk", "mathBg"],
  ["accent text on gradient top", "accentText", "accentHi"],
  ["ink on the ground's glow", "ink", "glow"],
];

// Non-text separation checks (informational, 3:1 UI-component target).
const SEPARATION = [
  ["column vs backdrop", "page", "pageDim"],
  ["tutor bubble vs page", "paper", "page"],
  ["border vs page", "line", "page"],
  ["student bubble vs page", "accent", "page"],
];

function parseCss(path) {
  const css = readFileSync(path, "utf8");
  const grab = (block) => {
    const out = {};
    for (const m of block.matchAll(/--ui-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)) {
      const key = m[1].replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
      out[key] = m[2];
    }
    return out;
  };
  const darkStart = css.indexOf("prefers-color-scheme: dark");
  const light = grab(css.slice(0, darkStart));
  const ff = css.indexOf("@font-face");
  const darkBlockEnd = ff > darkStart ? ff : css.length;
  const dark = grab(css.slice(darkStart, darkBlockEnd));
  // --ui-accent-text is optional: the colour that sits ON the accent
  // (white for deep accents, ink for warm/light ones). Defaults to white.
  const norm = (p) => ({
    ...p,
    ink2: p.ink2 ?? p["ink2"],
    white: "#ffffff",
    accentText: p.accentText ?? "#ffffff",
  });
  return { light: norm(light), dark: norm(dark) };
}

const cssPath = process.argv[2];
const palette = cssPath ? parseCss(cssPath) : CANDIDATE;

let failures = 0;
for (const mode of ["light", "dark"]) {
  const p = palette[mode];
  console.log(`\n== ${mode.toUpperCase()} — text pairs (need >= 4.5) ==`);
  for (const [label, fg, bg] of PAIRS) {
    if (!p[fg] || !p[bg]) { console.log(`  ?? missing ${fg}/${bg} for "${label}"`); failures++; continue; }
    const r = ratio(p[fg], p[bg]);
    const ok = r >= 4.5;
    if (!ok) failures++;
    console.log(`  ${ok ? "PASS" : "FAIL"}  ${r.toFixed(2)}:1  ${label}  (${p[fg]} on ${p[bg]})`);
  }
  console.log(`-- ${mode} separation (info, want >= ~1.1 visible / 3:1 strong) --`);
  for (const [label, a, b] of SEPARATION) {
    console.log(`  info  ${ratio(p[a], p[b]).toFixed(2)}:1  ${label}`);
  }
}
console.log(failures ? `\n${failures} FAILURE(S)` : "\nALL PASS");
process.exit(failures ? 1 : 0);
