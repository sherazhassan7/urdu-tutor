"use client";

import { useState } from "react";
import Diagram from "@/components/Diagram";

// Renders all three diagrams through the production Diagram component, with
// toggleable highlights, so Nastaliq shaping and the highlight/palette
// system can be eyeballed (and screenshotted) in a real browser.
const DIAGRAMS: { id: string; highlights: string[] }[] = [
  { id: "photosynthesis_basic", highlights: ["sunlight", "leaf", "water", "air", "food"] },
  { id: "fraction_bars", highlights: ["three_quarters", "two_thirds"] },
  { id: "area_perimeter_rectangle", highlights: ["boundary", "interior"] },
  {
    id: "plant_cell",
    highlights: ["cell_wall", "cell_membrane", "chloroplast", "vacuole", "nucleus", "cytoplasm"],
  },
  {
    id: "animal_cell",
    highlights: ["cell_wall", "cell_membrane", "chloroplast", "vacuole", "nucleus", "cytoplasm"],
  },
  {
    id: "cell_to_organism_hierarchy",
    highlights: ["cell", "tissue", "organ", "organ_system", "organism"],
  },
  {
    id: "tissue_types",
    highlights: ["epithelial_tissue", "muscle_tissue", "nerve_tissue", "blood"],
  },
  {
    id: "xylem_phloem",
    highlights: ["xylem", "phloem", "water", "food", "leaf", "root"],
  },
  {
    id: "flower_parts",
    highlights: ["petal", "sepal", "stamen", "anther", "carpel", "stigma", "style", "ovary", "stem"],
  },
  {
    id: "pollination",
    highlights: ["anther", "stigma", "pollen", "bee"],
  },
  {
    id: "asexual_propagation_methods",
    highlights: ["cutting", "grafting", "layering", "tuber", "bulb", "runner"],
  },
  {
    id: "food_groups",
    highlights: ["carbohydrates", "proteins", "fats", "vitamins", "minerals"],
  },
  {
    id: "digestive_system",
    highlights: ["mouth", "oesophagus", "stomach", "liver", "small_intestine", "large_intestine", "anus"],
  },
  {
    id: "enzyme_action",
    highlights: ["food_molecule", "enzyme", "small_pieces"],
  },
  {
    id: "particle_model_three_states",
    highlights: ["solid", "liquid", "gas"],
  },
  {
    id: "changes_of_state",
    highlights: ["ice", "water", "steam", "melting", "freezing", "evaporation", "condensation", "sublimation"],
  },
  {
    id: "diffusion",
    highlights: ["before", "after"],
  },
  {
    id: "atom_structure",
    highlights: ["nucleus", "proton", "neutron", "electron", "shells"],
  },
  {
    id: "element_vs_compound",
    highlights: ["element", "compound"],
  },
  {
    id: "periodic_table_first_10",
    highlights: ["h", "he", "li", "be", "b", "c", "n", "o", "f", "ne"],
  },
  {
    id: "filtration",
    highlights: ["mixture", "funnel", "filter_paper", "residue", "filtrate"],
  },
  {
    id: "distillation",
    highlights: ["flask", "solution", "vapour", "condenser", "heat", "pure_water"],
  },
  {
    id: "chromatography",
    highlights: ["paper", "ink_spot", "colours", "water"],
  },
  {
    id: "mixture_vs_compound",
    highlights: ["mixture", "compound"],
  },
  {
    id: "energy_transfer_bouncing_ball",
    highlights: ["potential", "kinetic", "bounce", "path"],
  },
  {
    id: "renewable_vs_nonrenewable",
    highlights: ["renewable", "nonrenewable", "sun", "wind", "water", "coal", "oil", "gas"],
  },
  {
    id: "solar_panel",
    highlights: ["sun", "sunlight", "panel", "wire", "fan"],
  },
  {
    id: "simple_circuit",
    highlights: ["battery", "bulb", "switch", "wire"],
  },
  {
    id: "circuit_symbols",
    highlights: ["cell", "battery", "bulb", "switch", "wire"],
  },
  {
    id: "magnetic_field_bar_magnet",
    highlights: ["magnet", "north", "south", "field_lines"],
  },
  {
    id: "electromagnet",
    highlights: ["nail", "coil", "battery", "clips"],
  },
  {
    id: "earth_magnetic_field",
    highlights: ["earth", "field_lines", "compass"],
  },
  {
    id: "solar_oven",
    highlights: ["sun", "foil", "rays", "glass", "pot", "box"],
  },
  {
    id: "electric_bell",
    highlights: ["battery", "switch", "coil", "hammer", "gong"],
  },
  {
    id: "planet_comparison",
    highlights: ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"],
  },
  {
    id: "factor_tree",
    highlights: ["root", "primes", "composite", "result"],
  },
  {
    id: "hcf_lcm_venn",
    highlights: ["factors_34", "factors_51", "common", "hcf", "lcm"],
  },
  {
    id: "number_line_integers",
    highlights: ["line", "negatives", "zero", "positives"],
  },
  {
    id: "ratio_bars",
    highlights: ["milk", "water", "ratio"],
  },
  {
    id: "percentage_grid",
    highlights: ["grid", "shaded", "percent"],
  },
  {
    id: "cuboid_volume",
    highlights: ["cuboid", "length", "width", "height", "volume"],
  },
  {
    id: "surface_area_net",
    highlights: ["cube", "net"],
  },
  {
    id: "lines_of_symmetry",
    highlights: ["square", "rectangle", "triangle", "circle"],
  },
  {
    id: "angle_types",
    highlights: ["acute", "right", "obtuse", "straight"],
  },
  {
    id: "parallel_transversal",
    highlights: ["parallel_lines", "transversal", "corresponding", "alternate"],
  },
  {
    id: "bar_chart",
    highlights: ["axes", "mango", "banana", "orange", "apple"],
  },
];

export default function DiagramsClient() {
  const [active, setActive] = useState<Record<string, string[]>>({});

  return (
    <div className="mx-auto max-w-md p-4">
      <h1 className="mb-4 text-xl font-bold text-neutral-900 dark:text-neutral-100">
        /debug/diagrams
      </h1>
      <div className="flex flex-col gap-8">
        {DIAGRAMS.map((d) => (
          <section key={d.id}>
            <h2 className="mb-1 font-mono text-sm text-neutral-600 dark:text-neutral-400">
              {d.id}
            </h2>
            <Diagram diagramId={d.id} highlight={active[d.id] ?? []} />
            <div className="mt-2 flex flex-wrap gap-2">
              {d.highlights.map((h) => {
                const on = (active[d.id] ?? []).includes(h);
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() =>
                      setActive((prev) => {
                        const cur = prev[d.id] ?? [];
                        return {
                          ...prev,
                          [d.id]: on
                            ? cur.filter((x) => x !== h)
                            : [...cur, h],
                        };
                      })
                    }
                    className={`rounded-full border px-3 py-1 text-xs ${
                      on
                        ? "border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                        : "border-neutral-300 text-neutral-700 dark:border-neutral-700 dark:text-neutral-300"
                    }`}
                  >
                    {h}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
