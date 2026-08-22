// Practice-quiz (مشق) banks — static curated JSON from data/quizzes/,
// typed and indexed here. Product feature; the pre/post quiz in
// app/Quiz.tsx is the study instrument and is untouched by any of this.
import factorsBank from "@/data/quizzes/factors_hcf_lcm.json";
import areaBank from "@/data/quizzes/area_perimeter.json";
import cellBank from "@/data/quizzes/cell.json";
import atomBank from "@/data/quizzes/atom_molecule.json";

export type PracticeQuestion =
  | { type: "mcq"; prompt: string; options: string[]; correctIndex: number }
  | { type: "numeric"; prompt: string; correctAnswer: number };

export type PracticeBank = {
  id: string;
  topicId: string; // lib/topics.ts Topic.id — the browser entry point
  conceptPrefixes: string[]; // concept_tag prefixes the streak signal maps
  label: string;
  questions: PracticeQuestion[];
};

export const PRACTICE_BANKS: PracticeBank[] = [
  factorsBank,
  areaBank,
  cellBank,
  atomBank,
] as PracticeBank[];

export function bankById(id: string): PracticeBank | undefined {
  return PRACTICE_BANKS.find((b) => b.id === id);
}

export function bankForTopic(topicId: string): PracticeBank | undefined {
  return PRACTICE_BANKS.find((b) => b.topicId === topicId);
}

// Longest-prefix match, same convention as followUpsFor.
export function bankForConcept(
  conceptTag: string | undefined,
): PracticeBank | undefined {
  if (!conceptTag) return undefined;
  let best: PracticeBank | undefined;
  let bestLen = 0;
  for (const b of PRACTICE_BANKS) {
    for (const p of b.conceptPrefixes) {
      if (conceptTag.startsWith(p) && p.length > bestLen) {
        best = b;
        bestLen = p.length;
      }
    }
  }
  return best;
}
