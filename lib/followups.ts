// Suggested follow-ups per concept prefix — shown as tappable chips under
// the latest answer, for the student who doesn't know what to ask next.
// Curated client-side (no extra model cost or latency); longest matching
// prefix wins; unknown concepts simply show no chips (the sensible
// fallback: never invent a suggestion for a topic we haven't curated).
// Chips are Roman Urdu, lowercase and conversational — it matches what
// students themselves type (per native review).
export const FOLLOW_UPS: [string, string[]][] = [
  ["sci.bio.cell", [
    "cell wall aur cell membrane mein kya farq hai",
    "nucleus kya kaam karta hai",
    "chloroplast kya hota hai",
  ]],
  ["sci.bio.photosynthesis", [
    "photosynthesis raat ko kyun nahi hota",
    "paudon ko pani kyun chahiye",
  ]],
  ["sci.bio.blood", [
    "khoon jism mein kya kaam karta hai",
    "saans lene se khoon ko kya milta hai",
  ]],
  ["sci.phys.gravity", [
    "chand par gravity kam kyun hoti hai",
    "cheezen upar kyun nahi girti",
  ]],
  ["sci.phys.circuit", [
    "parallel circuit kya hota hai",
    "bulb kaise jalta hai",
  ]],
  ["sci.chem.atom_molecule", [
    "H2O mein kitne atom hote hain",
    "atom ke andar kya hota hai",
  ]],
  ["sci.chem.acids_bases", [
    "base kya hota hai",
    "nimbu khatta kyun hota hai",
  ]],
  ["math.fractions", [
    "4/5 aur 3/4 mein se bara kon sa hai",
    "fractions ko jama kaise karte hain",
  ]],
  ["math.area", [
    "ek rectangle 8 metre lamba aur 4 metre chaura hai, iska area kya hoga",
    "perimeter kab kaam aata hai",
  ]],
  ["math.number", [
    "20 ke saare factors kya hain",
    "multiple kya hota hai",
    "36 aur 48 ka HCF kya hai",
  ]],
  ["math.factors", [
    "20 ke saare factors kya hain",
    "multiple kya hota hai",
    "36 aur 48 ka HCF kya hai",
  ]],
];

export function followUpsFor(conceptTag: string | undefined): string[] {
  if (!conceptTag) return [];
  let best: string[] = [];
  let bestLen = 0;
  for (const [prefix, qs] of FOLLOW_UPS) {
    if (conceptTag.startsWith(prefix) && prefix.length > bestLen) {
      best = qs;
      bestLen = prefix.length;
    }
  }
  return best;
}
