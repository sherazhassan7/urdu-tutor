// Topic browser data — the FULL Grade 6 syllabus: all 12 science chapters
// (data/curriculum-g6-science.json) and all 12 maths sub-domains
// (data/curriculum-g6-maths.json), each with 3-5 tappable starter questions.
//
// CURATION RULE (review, 2026-08-16): every question must map to a line in
// that chapter's `outcomes` field in the curriculum files. A question that
// sounds on-topic but answers from beyond the syllabus is worse in a
// recommended list than one a student types themselves. Each question below
// carries its outcome mapping in a comment.
//
// `strong` marks topics with curated follow-up chips (lib/followups.ts) —
// they sort first within their subject and get the coverage badge, so five
// well-covered topics are never presented as equals of thirty.
// `diagramIds` drives the has-diagram marker and the expanded thumbnails.
//
// Question strings are Roman Urdu, lowercase, conversational — what a
// student types themselves. Strings marked [NEW] entered at the Phase 3
// rework and are rendered pending native review, same convention as the
// earlier tier-2 asks. [gender?] flags loanword-gender calls needing a
// native speaker.
//
// Notable exclusions, per the curation rule:
//  - photosynthesis: not a Grade 6 chapter (see register_example_audit) —
//    stays available in chat/starters, absent from the syllabus browser.
//  - fractions: Grade 5 (curriculum _headline) — same treatment.

export type Topic = {
  id: string;
  label: string; // English/Roman topic name (register rule 2)
  strong: boolean; // curated follow-ups exist — badge + sort-first
  diagramIds?: string[]; // marker + thumbnails, only diagrams that exist
  questions: string[]; // each sent as a chat message on tap
};

export type SubjectGroup = {
  subject: string;
  key: "science" | "maths"; // drives the subject tint + icon
  topics: Topic[]; // strong topics first, then book order
};

export const TOPIC_GROUPS: SubjectGroup[] = [
  {
    subject: "سائنس",
    key: "science",
    topics: [
      // — strong first —
      {
        id: "sci_cell",
        label: "cell & tissue", // Ch 1 — Cellular Organization
        strong: true,
        diagramIds: [
          "plant_cell",
          "animal_cell",
          "cell_to_organism_hierarchy",
          "tissue_types",
          "xylem_phloem",
        ],
        questions: [
          // outcome: "animal vs plant cell under a microscope"
          "sir plant cell aur animal cell mein kya farq hai",
          // outcome: same line — approved follow-up chip phrasing
          "cell wall aur cell membrane mein kya farq hai",
          // outcome: "hierarchy from cell to organism" [NEW]
          "cell, tissue aur organ mein kya farq hai",
          // outcome: "structures of nerve, muscle, epithelium and blood cells" [NEW]
          "hamare jism mein kitni tarah ke tissue hote hain",
          // outcome: same line [NEW]
          "neuron kya hota hai",
        ],
      },
      {
        id: "sci_elements",
        label: "elements & compounds", // Ch 6
        strong: true,
        diagramIds: [
          "atom_structure",
          "element_vs_compound",
          "periodic_table_first_10",
        ],
        questions: [
          // outcome: "structure of matter as atoms and molecules" (register ex. 7)
          "atom aur molecule mein kya farq hai",
          // outcome: "compounds formed by chemical combination"
          "element aur compound mein kya farq hai",
          // outcome: same line — approved follow-up chip phrasing
          "H2O mein kitne atom hote hain",
          // outcome: "metals vs non-metals" [NEW]
          "metal aur non-metal mein kya farq hai",
        ],
      },
      {
        id: "sci_electricity",
        label: "electricity", // Ch 9
        strong: true,
        diagramIds: [
          "simple_circuit",
          "circuit_symbols",
        ],
        questions: [
          // outcome: "series vs parallel"
          "series circuit kya hota hai",
          // outcome: same line — approved follow-up chip phrasing
          "parallel circuit kya hota hai",
          // outcome: "open vs closed" [NEW]
          "switch dabane se bulb kaise jalta hai",
          // outcome: "electric current as flow of charge" [NEW]
          "current kya hota hai",
        ],
      },
      // — book order —
      {
        id: "sci_reproduction",
        label: "reproduction in plants", // Ch 2
        strong: false,
        diagramIds: ["flower_parts", "pollination", "asexual_propagation_methods"],
        questions: [
          // outcome: "sexual vs asexual reproduction in plants" [NEW]
          "paude naye paude kaise banate hain",
          // outcome: same line (its mechanism) [gender?]
          "pollination kya hoti hai",
          // outcome: "artificial vs natural asexual propagation" [NEW]
          "qalam se naya podha kaise ugta hai",
          // outcome: "how artificial propagation improves agricultural yield" [NEW]
          "grafting se kisano ko kya faida hota hai",
        ],
      },
      {
        id: "sci_diet",
        label: "balanced diet", // Ch 3
        strong: false,
        diagramIds: ["food_groups"],
        questions: [
          // outcome: "constituents of a balanced diet" [gender?]
          "balanced diet kya hoti hai",
          // outcome: "nutrient functions and food sources" [NEW]
          "protein kis khane mein hota hai",
          // outcome: "deficiency disorders" [NEW]
          "vitamin D ki kami se kya hota hai",
          // outcome: "diet and fitness" [NEW]
          "sehat ke liye kaisa khana khana chahiye",
        ],
      },
      {
        id: "sci_digestion",
        label: "digestion", // Ch 4
        strong: false,
        diagramIds: ["digestive_system", "enzyme_action"],
        questions: [
          // outcome: "importance of digestion"
          "khana pet mein kaise hazam hota hai",
          // outcome: "role of enzymes" [NEW]
          "enzyme kya kaam karta hai",
          // outcome: "sequence of the alimentary canal" [NEW]
          "khana munh se pet tak kaise pohanchta hai",
          // outcome: "blood transports products of digestion" [NEW]
          "hazam hua khana jism mein kahan jata hai",
        ],
      },
      {
        id: "sci_matter",
        label: "matter", // Ch 5
        strong: false,
        diagramIds: [
          "particle_model_three_states",
          "changes_of_state",
          "diffusion",
        ],
        questions: [
          // outcome: "particle theory"
          "matter kya hota hai",
          // outcome: "changes of state" — approved replacement (review 2026-08-16)
          "barf pighalti kyun hai",
          // outcome: "diffusion" [NEW]
          "khushboo puray kamray mein kaise phailti hai",
          // outcome: "why liquids and gases flow" [NEW]
          "pani behta kyun hai",
        ],
      },
      {
        id: "sci_mixtures",
        label: "mixtures", // Ch 7
        strong: false,
        diagramIds: [
          "filtration",
          "distillation",
          "chromatography",
          "mixture_vs_compound",
        ],
        questions: [
          // outcome: "mixtures form without a new substance"
          "mixture kya hota hai",
          // outcome: "separation methods" (filtration ↔ chai straining) [NEW]
          "chai ki patti ko kaise alag karte hain",
          // outcome: "solution formation with water as universal solvent" [NEW]
          "cheeni pani mein ghul kar kahan jati hai",
          // outcome: "air as a mixture of gases" [NEW]
          "hawa kis kis cheez se banti hai",
        ],
      },
      {
        id: "sci_energy",
        label: "energy", // Ch 8
        strong: false,
        diagramIds: [
          "energy_transfer_bouncing_ball",
          "renewable_vs_nonrenewable",
          "solar_panel",
        ],
        questions: [
          // outcome: "energy as the ability to do work"
          "energy kitni tarah ki hoti hai",
          // outcome: "energy transfer diagrams (bouncing ball)" [NEW]
          "ball gir kar wapis kyun uchalti hai",
          // outcome: "build a solar panel fan / solar water heater"
          "solar panel kaise kaam karta hai",
          // outcome: "conservation of energy" [NEW]
          "ball rukne ke baad uski energy kahan jati hai",
        ],
      },
      {
        id: "sci_magnets",
        label: "magnets", // Ch 10
        strong: false,
        diagramIds: [
          "magnetic_field_bar_magnet",
          "electromagnet",
          "earth_magnetic_field",
        ],
        questions: [
          // vocabulary "attractive force" / outcome "magnetic field via compass"
          "magnet cheezon ko kyun khenchta hai",
          // outcome: "freely moving magnet points north-south" / "Earth's magnetic field" [NEW]
          "compass hamesha north kyun batata hai",
          // outcome: "building an electromagnet" [NEW]
          "electromagnet kaise banta hai",
          // outcome: "magnetizing and de-magnetizing" [NEW]
          "loha magnet kaise ban jata hai",
        ],
      },
      {
        id: "sci_technology",
        label: "technology in daily life", // Ch 11
        strong: false,
        diagramIds: [
          "solar_oven",
          "electric_bell",
        ],
        questions: [
          // outcome: "make yoghurt and cheese to demonstrate beneficial microorganisms"
          "dahi kaise banta hai",
          // outcome: "observe fertilizer effect"
          "khad se paudon ko kya faida hota hai",
          // outcome: "design a solar oven"
          "solar oven kaise kaam karta hai",
          // outcome: "assemble an electric bell" [NEW]
          "electric bell kaise bajti hai",
        ],
      },
      {
        id: "sci_solar_system",
        label: "solar system", // Ch 12
        strong: false,
        diagramIds: [
          "planet_comparison",
        ],
        questions: [
          // outcome: "characteristics of the planets"
          "solar system mein kitne planets hain",
          // outcome: "uses of satellites" — approved replacement (review 2026-08-16)
          "satellite kya kaam karta hai",
          // outcome: "asteroids, meteorites and comets" [NEW]
          "comet kya hota hai",
          // outcome: "characteristics of the planets" [NEW]
          "sab se bara planet kon sa hai",
        ],
      },
    ],
  },
  {
    subject: "maths",
    key: "maths",
    topics: [
      // — strong first —
      {
        id: "math_factors",
        label: "factor · multiple · HCF", // sub-domain 1
        strong: true,
        diagramIds: [
          "factor_tree",
          "hcf_lcm_venn",
        ],
        questions: [
          // outcome: "factors of numbers up to 3 digits"
          "sir factor kya hota hai",
          // outcome: "multiples of numbers up to 2 digits" — approved chip phrasing
          "multiple kya hota hai",
          // outcome: "factors …" — approved chip phrasing
          "20 ke saare factors kya hain",
          // outcome: "HCF and LCM" [NEW]
          "LCM kis kaam aata hai",
        ],
      },
      {
        id: "math_area",
        label: "area · perimeter · volume", // sub-domain 8
        strong: true,
        diagramIds: [
          "area_perimeter_rectangle",
          "cuboid_volume",
          "surface_area_net",
        ],
        questions: [
          // outcome: "state and differentiate between area and perimeter"
          "area aur perimeter mein farq kya hai",
          // outcome: "formulae for area" — approved chip phrasing
          "ek rectangle 8 metre lamba aur 4 metre chaura hai, iska area kya hoga",
          // outcome: "volume of … 3D shapes"
          "volume kaise nikalte hain",
          // outcome: same line [NEW]
          "cube ka volume kaise nikalte hain",
        ],
      },
      // — book order —
      {
        id: "math_integers",
        label: "integers", // sub-domain 2
        strong: false,
        diagramIds: [
          "number_line_integers",
        ],
        questions: [
          // outcome: "negative numbers"
          "negative numbers kya hote hain",
          // outcome: "ordering and comparison" [NEW]
          "minus 5 aur minus 2 mein bara kon sa hai",
          // outcome: "number line" [NEW] [gender?]
          "number line kya hoti hai",
        ],
      },
      {
        id: "math_integer_laws",
        label: "laws of integers", // sub-domain 3
        strong: false,
        questions: [
          // outcome: "operations on integers and their laws" [NEW]
          "minus aur minus mila kar plus kyun banta hai",
          // outcome: same line [NEW]
          "do negative numbers ko jama kaise karte hain",
          // outcome: same line [NEW]
          "minus 3 mein se minus 1 kaise nikalte hain",
        ],
      },
      {
        id: "math_ratio",
        label: "ratio & percentage", // sub-domain 4
        strong: false,
        diagramIds: [
          "ratio_bars",
          "percentage_grid",
        ],
        questions: [
          // outcome: "percentage"
          "percentage kaise nikalte hain",
          // outcome: "ratio" [NEW]
          "ratio kya hota hai",
          // outcome: "rate … proportion" [NEW]
          "agar 3 cheezein 60 rupay ki hain to 5 kitne ki hongi",
        ],
      },
      {
        id: "math_sets",
        label: "sets", // sub-domain 5
        strong: false,
        questions: [
          // outcome: "set notation"
          "sets kya hote hain",
          // outcome: "membership" [NEW]
          "set mein member hone ka kya matlab hai",
          // outcome: "basic set operations" [NEW]
          "do sets ko jama karne se kya banta hai",
        ],
      },
      {
        id: "math_algebra",
        label: "algebra", // sub-domain 6
        strong: false,
        questions: [
          // outcome: "forming … algebraic expressions" [gender?]
          "algebra kya hoti hai",
          // outcome: same line [NEW]
          "x aur y ka matlab kya hota hai",
          // outcome: "simplifying" [NEW]
          "2x + 3x kitna hota hai",
        ],
      },
      {
        id: "math_equations",
        label: "equations", // sub-domain 7
        strong: false,
        questions: [
          // outcome: "linear equations in one variable"
          "equation kaise solve karte hain",
          // outcome: same line [NEW]
          "x + 5 = 9 mein x kya hoga",
          // outcome: same line (differentiate-between drill shape) [NEW]
          "equation aur expression mein kya farq hai",
        ],
      },
      {
        id: "math_symmetry",
        label: "symmetry", // sub-domain 9
        strong: false,
        diagramIds: [
          "lines_of_symmetry",
          "angle_types",
          "parallel_transversal",
        ],
        questions: [
          // outcome: "rotational symmetry / 2D and 3D shapes" [gender?]
          "symmetry kya hoti hai",
          // outcome: "parallel vs intersecting lines" [NEW]
          "parallel lines kya hoti hain",
          // outcome: "2D … shapes and their characteristics" [NEW]
          "square mein kitni symmetry lines hoti hain",
        ],
      },
      {
        id: "math_constructions",
        label: "constructions", // sub-domain 10
        strong: false,
        questions: [
          // outcome: "construct angles of given measures" [NEW]
          "compass se angle kaise banate hain",
          // outcome: "angle bisectors" [NEW]
          "angle bisector kya hota hai",
          // outcome: "perpendicular bisectors of line segments" [NEW]
          "perpendicular line kaise kheenchte hain",
        ],
      },
      {
        id: "math_data",
        label: "data & charts", // sub-domain 11
        strong: false,
        diagramIds: [
          "bar_chart",
        ],
        questions: [
          // outcome: "representing data"
          "bar chart kaise parhte hain",
          // outcome: "organising" [NEW]
          "data ko table mein kaise likhte hain",
          // outcome: "collecting" [NEW]
          "class ke bachon ki height ka data kaise jama karte hain",
        ],
      },
      {
        id: "math_probability",
        label: "probability", // sub-domain 12
        strong: false,
        questions: [
          // outcome: "basic probability" [gender?]
          "probability kya hoti hai",
          // outcome: same line [NEW]
          "sikka uchalne par heads anay ka chance kitna hota hai",
          // outcome: same line [NEW]
          "dice par 6 anay ka chance kitna hai",
        ],
      },
    ],
  },
];
