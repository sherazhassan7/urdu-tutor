// Service worker — offline shell for the tutor.
//
// HARD RULE: NOTHING under /api/ is ever cached or served from cache.
// A cached tutor response would be stale, and a cached maths answer would
// bypass the server-side verifier on replay. API requests always go to the
// network and fail honestly offline (the client queues the message).
//
// What IS cached:
//  - the app shell ("/", precached at install, refreshed on successful loads)
//  - immutable build assets (/_next/static/*, hashed — cache-first)
//  - fonts, diagram SVGs, icons, manifest (cache-first, small and stable)
// Everything else: network, no caching.
const VERSION = "v5";
const SHELL_CACHE = `shell-${VERSION}`;
const ASSET_CACHE = `assets-${VERSION}`;

const PRECACHE = [
  "/",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/fonts/noto-nastaliq-urdu-arabic.woff2",
  "/fonts/noto-nastaliq-diagram.woff2",
  "/diagrams/plant_cell.svg",
  "/diagrams/animal_cell.svg",
  "/diagrams/photosynthesis_basic.svg",
  "/diagrams/fraction_bars.svg",
  "/diagrams/area_perimeter_rectangle.svg",
  "/diagrams/cell_to_organism_hierarchy.svg",
  "/diagrams/tissue_types.svg",
  "/diagrams/xylem_phloem.svg",
  "/diagrams/flower_parts.svg",
  "/diagrams/pollination.svg",
  "/diagrams/asexual_propagation_methods.svg",
  "/diagrams/food_groups.svg",
  "/diagrams/digestive_system.svg",
  "/diagrams/enzyme_action.svg",
  "/diagrams/particle_model_three_states.svg",
  "/diagrams/changes_of_state.svg",
  "/diagrams/diffusion.svg",
  "/diagrams/atom_structure.svg",
  "/diagrams/element_vs_compound.svg",
  "/diagrams/periodic_table_first_10.svg",
  "/diagrams/filtration.svg",
  "/diagrams/distillation.svg",
  "/diagrams/chromatography.svg",
  "/diagrams/mixture_vs_compound.svg",
  "/diagrams/energy_transfer_bouncing_ball.svg",
  "/diagrams/renewable_vs_nonrenewable.svg",
  "/diagrams/solar_panel.svg",
  "/diagrams/simple_circuit.svg",
  "/diagrams/circuit_symbols.svg",
  "/diagrams/magnetic_field_bar_magnet.svg",
  "/diagrams/electromagnet.svg",
  "/diagrams/earth_magnetic_field.svg",
  "/diagrams/solar_oven.svg",
  "/diagrams/electric_bell.svg",
  "/diagrams/planet_comparison.svg",
  "/diagrams/factor_tree.svg",
  "/diagrams/hcf_lcm_venn.svg",
  "/diagrams/number_line_integers.svg",
  "/diagrams/ratio_bars.svg",
  "/diagrams/percentage_grid.svg",
  "/diagrams/cuboid_volume.svg",
  "/diagrams/surface_area_net.svg",
  "/diagrams/lines_of_symmetry.svg",
  "/diagrams/angle_types.svg",
  "/diagrams/parallel_transversal.svg",
  "/diagrams/bar_chart.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== SHELL_CACHE && k !== ASSET_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return; // never touch cross-origin
  if (event.request.method !== "GET") return; // POSTs (all API calls) untouched
  if (url.pathname.startsWith("/api/")) return; // hard rule: network only

  // Navigations: network first (fresh app), cached shell offline.
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((c) => c.put("/", copy));
          return res;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }

  // Static assets: cache-first (hashed build files are immutable; fonts,
  // diagrams and icons change rarely and re-fetch on cache version bump).
  const cacheable =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/fonts/") ||
    url.pathname.startsWith("/diagrams/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.json";
  if (!cacheable) return;

  event.respondWith(
    caches.match(event.request).then(
      (hit) =>
        hit ??
        fetch(event.request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(ASSET_CACHE).then((c) => c.put(event.request, copy));
          }
          return res;
        }),
    ),
  );
});
