import { partsToShade } from "./grader";
import type { Question } from "./types";

/** What a learner who knows the answer would submit, per kind. Test helper. */
export function correctResponse(q: Question): string {
  if (q.kind === "fraction_shade") return JSON.stringify(Array.from({ length: partsToShade(q) }, (_, i) => i));
  return q.answer;
}
