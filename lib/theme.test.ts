import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The dark palette exists twice in app/globals.css: under the system media
// query and under the chosen-dark selector (the menu «رنگ» switch). CSS has
// no way to share the block, so this test is what keeps them identical.
const css = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "..", "app", "globals.css"),
  "utf8",
);
const decls = (block: string) =>
  block
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("/*"))
    .join("\n");

test("chosen-dark tokens are identical to system-dark tokens", () => {
  const system = css.match(
    /@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme="light"\]\) \{([\s\S]*?)\n  \}\n\}/,
  );
  const chosen = css.match(/\n:root\[data-theme="dark"\] \{([\s\S]*?)\n\}/);
  assert.ok(system && chosen, "both dark blocks present");
  assert.ok(decls(system[1]).includes("--ui-page:"), "tokens found");
  assert.equal(decls(chosen[1]), decls(system[1]));
});
