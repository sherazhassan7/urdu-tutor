// «میں نے کیا سیکھا» — a local, account-free record of what the student has
// covered, built from the concept tags of completed tutor turns. Stored
// separately from the conversation (which is capped at 50 messages and
// cleared by نئی بات) so progress survives both.
//
// The model INVENTS tags at runtime (math.number.hcf, math.number_theory.hcf
// and sci.phys.moonlight all appeared in testing), so raw tags must never
// reach a child: longest-prefix mapping below covers the curated families
// (labels shared with the topic browser's register — English technical
// nouns), and anything unmapped falls back to its last tag segment,
// prettified ("number_theory" → "number theory"). FOLLOWUP_GAP logging on
// the server records which unmapped tags actually occur, so this map can
// grow from data.

export type LearnedEntry = { tag: string; count: number; last: number };

const KEY = "learned_topics_v1";

const PREFIX_LABELS: [string, string][] = [
  ["sci.bio.cell", "cell"],
  ["sci.bio.photosynthesis", "photosynthesis"],
  ["sci.bio.blood", "blood"],
  ["sci.bio.digest", "digestion"],
  ["sci.phys.gravity", "gravity"],
  ["sci.phys.circuit", "circuits"],
  ["sci.phys.pressure", "pressure"],
  ["sci.phys.energy", "energy"],
  ["sci.chem.atom_molecule", "atom & molecule"],
  ["sci.chem.acids_bases", "acids"],
  ["sci.chem.matter", "matter"],
  ["sci.earth", "earth & sky"],
  ["math.fractions", "fractions"],
  ["math.area", "area & perimeter"],
  ["math.number", "factors & multiples"],
  ["math.factors", "factors & multiples"],
  ["math.hcf", "factors & multiples"],
  ["math.integers", "integers"],
  ["math.percentage", "ratio & percentage"],
  ["math.algebra", "algebra"],
  ["math.sets", "sets"],
];

export function labelFor(tag: string): string {
  let best = "";
  let bestLen = 0;
  for (const [prefix, label] of PREFIX_LABELS) {
    if (tag.startsWith(prefix) && prefix.length > bestLen) {
      best = label;
      bestLen = prefix.length;
    }
  }
  if (best) return best;
  // Fallback: last segment, prettified — an English technical noun, never a
  // raw dotted tag.
  const seg = tag.split(".").pop() ?? tag;
  return seg.replace(/_/g, " ");
}

export function subjectOf(tag: string): "science" | "maths" | null {
  if (tag.startsWith("sci.")) return "science";
  if (tag.startsWith("math.")) return "maths";
  return null; // meta.* and anything else: not a learned topic
}

export function recordLearned(tag: string) {
  if (!subjectOf(tag)) return;
  try {
    const raw = localStorage.getItem(KEY);
    const list: LearnedEntry[] = raw ? JSON.parse(raw) : [];
    const hit = list.find((e) => e.tag === tag);
    if (hit) {
      hit.count += 1;
      hit.last = Date.now();
    } else {
      list.push({ tag, count: 1, last: Date.now() });
    }
    localStorage.setItem(KEY, JSON.stringify(list.slice(-200)));
  } catch {
    // Storage unavailable — progress view is an enhancement.
  }
}

export function readLearned(): LearnedEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as LearnedEntry[]) : [];
  } catch {
    return [];
  }
}
