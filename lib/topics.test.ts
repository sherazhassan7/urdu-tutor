import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { TOPIC_GROUPS } from "./topics.ts";

// Topic-browser integrity: every diagramId a topic claims must resolve in
// lib/diagram-manifest.json AND exist as public/diagrams/<id>.svg. A broken
// reference fails loudly here instead of silently rendering a dead
// thumbnail (the has-diagram marker must never lie).
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest: { id: string }[] = JSON.parse(
  readFileSync(join(root, "lib", "diagram-manifest.json"), "utf8"),
);
const manifestIds = new Set(manifest.map((d) => d.id));

test("every topic diagramId resolves in the manifest and on disk", () => {
  for (const group of TOPIC_GROUPS) {
    for (const topic of group.topics) {
      for (const id of topic.diagramIds ?? []) {
        assert.ok(
          manifestIds.has(id),
          `${topic.id}: "${id}" missing from lib/diagram-manifest.json`,
        );
        assert.ok(
          existsSync(join(root, "public", "diagrams", `${id}.svg`)),
          `${topic.id}: public/diagrams/${id}.svg does not exist`,
        );
      }
    }
  }
});

test("no diagram is claimed by more than one topic", () => {
  const seen = new Map<string, string>();
  for (const group of TOPIC_GROUPS) {
    for (const topic of group.topics) {
      for (const id of topic.diagramIds ?? []) {
        const prev = seen.get(id);
        assert.ok(!prev, `"${id}" claimed by both ${prev} and ${topic.id}`);
        seen.set(id, topic.id);
      }
    }
  }
});

test("topic ids are unique and every topic has 3-5 questions", () => {
  const ids = new Set<string>();
  for (const group of TOPIC_GROUPS) {
    for (const topic of group.topics) {
      assert.ok(!ids.has(topic.id), `duplicate topic id ${topic.id}`);
      ids.add(topic.id);
      assert.ok(
        topic.questions.length >= 3 && topic.questions.length <= 5,
        `${topic.id}: ${topic.questions.length} questions`,
      );
    }
  }
  assert.equal(ids.size, 24);
});
