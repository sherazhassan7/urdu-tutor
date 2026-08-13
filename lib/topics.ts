// Topic browser data — what the tutor covers, grouped by subject, tiered by
// how well it covers it. Sources: lib/diagram-manifest.json (which concepts
// have diagrams), lib/followups.ts (which have curated chips),
// data/pregen/responses.json (which have instant canned answers), and the
// chapter/sub-domain lists in data/curriculum-g6-science.json and
// data/curriculum-g6-maths.json. Distilled statically so the client ships a
// couple of KB instead of the curriculum files; regenerate by hand when the
// curriculum data or diagram set changes.
//
// Tier 1 ("strong"): a diagram AND curated chips (cell, photosynthesis,
// area/perimeter, fractions) or curated chips + verifiers + a canned answer
// (factors/HCF, gravity). Everything else is tier 2 — the tutor answers
// live, presented visually secondary so five well-covered topics aren't
// buried among thirty equals.
//
// `ask` strings are Roman Urdu, lowercase and conversational — what a
// student would type themselves. Tier-1 asks reuse already-approved canned/
// starter phrasings; tier-2 asks are new and pending native review.

export type Topic = {
  label: string; // English/Roman topic name (register rule 2)
  ask: string; // the message sent on tap
  diagramId?: string; // tier-1 card thumbnail, when a diagram exists
};

export type SubjectGroup = {
  subject: string; // section header
  strong: Topic[];
  more: Topic[];
};

export const TOPIC_GROUPS: SubjectGroup[] = [
  {
    subject: "سائنس",
    strong: [
      {
        label: "plant & animal cell",
        ask: "sir plant cell aur animal cell mein kya farq hai",
        diagramId: "plant_cell",
      },
      {
        label: "photosynthesis",
        ask: "photosynthesis kya hota hai",
        diagramId: "photosynthesis_basic",
      },
      {
        label: "gravity",
        ask: "gravity kya hoti hai",
      },
    ],
    // Remaining G6 science chapters (curriculum-g6-science.json). Chapter 11
    // (Technology in Everyday Life) appears as THREE concrete topics (dahi,
    // solar oven, khad) rather than one diffuse entry — per review, it is
    // the most rural-relevant content in the book.
    //
    // NATIVE-CHECK FLAG: asks below marked [gender?] hinge on grammatical
    // gender for an English loanword (hoti/hota, hote/hoti) — loanword
    // gender in Urdu is inconsistent and none of these calls is reliable
    // until a native speaker confirms them.
    more: [
      { label: "pollination", ask: "pollination kya hoti hai" }, // [gender?]
      { label: "balanced diet", ask: "balanced diet kya hoti hai" }, // [gender?]
      { label: "digestion", ask: "khana pet mein kaise hazam hota hai" },
      { label: "matter", ask: "matter kya hota hai" },
      { label: "element & compound", ask: "element aur compound mein kya farq hai" },
      { label: "mixtures", ask: "mixture kya hota hai" },
      { label: "energy", ask: "energy kitni tarah ki hoti hai" },
      { label: "electricity", ask: "series circuit kya hota hai" },
      { label: "magnets", ask: "magnet cheezon ko kyun khenchta hai" },
      { label: "dahi & microorganisms", ask: "dahi kaise banta hai" },
      { label: "solar oven", ask: "solar oven kaise kaam karta hai" },
      { label: "khad (fertiliser)", ask: "khad se paudon ko kya faida hota hai" },
      { label: "solar system", ask: "solar system mein kitne planets hain" },
    ],
  },
  {
    subject: "maths",
    strong: [
      {
        label: "area & perimeter",
        ask: "area aur perimeter mein farq kya hai",
        diagramId: "area_perimeter_rectangle",
      },
      {
        label: "fractions",
        ask: "sir 3/4 aur 2/3 mein se bara kon sa hai",
        diagramId: "fraction_bars",
      },
      {
        label: "factor · multiple · HCF",
        ask: "sir factor kya hota hai",
      },
    ],
    // Remaining G6 maths sub-domains (curriculum-g6-maths.json). Laws of
    // Integers folds into integers (same conversation); Geometrical
    // Constructions is omitted (hands-on drawing — chat teaches it badly).
    more: [
      { label: "integers", ask: "negative numbers kya hote hain" },
      { label: "ratio & percentage", ask: "percentage kaise nikalte hain" },
      { label: "sets", ask: "sets kya hote hain" },
      { label: "algebra", ask: "algebra kya hoti hai" }, // [gender?]
      { label: "equations", ask: "equation kaise solve karte hain" },
      { label: "volume", ask: "volume kaise nikalte hain" },
      { label: "symmetry", ask: "symmetry kya hoti hai" }, // [gender?]
      { label: "data & charts", ask: "bar chart kaise parhte hain" },
      { label: "probability", ask: "probability kya hoti hai" }, // [gender?]
    ],
  },
];
