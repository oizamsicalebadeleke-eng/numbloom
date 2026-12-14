import Fraction from "fraction.js";
import type { FractionShadeQuestion, Question } from "./types";

/** Parse a learner's number: "0.5", ".5", "1/2", "-3", "1,000", "− 4". Returns null if not a number. */
export function parseNumber(input: string): Fraction | null {
  const trimmed = input.trim().replace(/[−–]/g, "-").replace(/,/g, "");
  // Mixed number "1 1/2" → 3/2. Must run before spaces are stripped, or it reads as 11/2.
  const mixed = /^(-?)(\d+)\s+(\d+)\/(\d+)$/.exec(trimmed);
  if (mixed) {
    const [, sign, whole, num, den] = mixed;
    if (Number(den) === 0) return null;
    const f = new Fraction(Number(whole)).add(new Fraction(Number(num), Number(den)));
    return sign ? f.neg() : f;
  }
  const cleaned = trimmed.replace(/\s+/g, "");
  if (!/^-?(\d+\.?\d*|\.\d+)(\/-?\d+)?$/.test(cleaned)) return null;
  try {
    const f = new Fraction(cleaned);
    return Number.isFinite(f.valueOf()) ? f : null;
  } catch {
    return null; // e.g. division by zero
  }
}

export function numbersEqual(given: string, expected: string): boolean {
  const a = parseNumber(given);
  const b = parseNumber(expected);
  return a !== null && b !== null && a.equals(b);
}

/** Parse a JSON array answer; anything malformed counts as no answer. */
export function parseList<T = unknown>(value: string): T[] | null {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

const pairKey = ([l, r]: [string, string]) => `${l}\u0000${r}`;

/** How many parts of a fraction_shade question must be shaded, e.g. 1/2 of 6 parts → 3. */
export function partsToShade(q: FractionShadeQuestion): number {
  return Math.round(new Fraction(q.answer).mul(q.parts).valueOf());
}

export function grade(question: Question, given: string): boolean {
  switch (question.kind) {
    case "multiple_choice":
    case "true_false":
      return given === question.answer;
    case "numeric":
    case "fill_blank":
    case "number_line":
      return numbersEqual(given, question.answer);
    case "drag_order": {
      const order = parseList<string>(given);
      return order !== null && JSON.stringify(order) === question.answer;
    }
    case "fraction_shade": {
      // Any parts will do, as long as the right amount is shaded: 2 of 4 counts for 1/2.
      const shaded = parseList<number>(given);
      return shaded !== null && new Set(shaded).size === partsToShade(question);
    }
    case "match_pairs": {
      const pairs = parseList<[string, string]>(given);
      const expected = parseList<[string, string]>(question.answer)!;
      if (!pairs || pairs.length !== expected.length) return false;
      const want = new Set(expected.map(pairKey));
      return pairs.every((p) => want.has(pairKey(p)));
    }
  }
}

/** Whether the input is complete enough to check (drives the Check button). */
export function canSubmit(question: Question, given: string): boolean {
  switch (question.kind) {
    case "numeric":
    case "fill_blank":
    case "number_line":
      return parseNumber(given) !== null;
    case "drag_order":
      return parseList(given)?.length === question.items.length;
    case "fraction_shade":
      return (parseList(given)?.length ?? 0) > 0;
    case "match_pairs":
      return parseList(given)?.length === question.left.length;
    case "multiple_choice":
    case "true_false":
      return given.length > 0;
  }
}

/** The right answer in words, for the feedback bar. */
export function displayAnswer(question: Question): string {
  switch (question.kind) {
    case "drag_order":
      return parseList<string>(question.answer)!.join(", ");
    case "fraction_shade":
      return `${question.answer}: shade ${partsToShade(question)} of the ${question.parts} parts`;
    case "match_pairs":
      return parseList<[string, string]>(question.answer)!
        .map(([l, r]) => `${l} = ${r}`)
        .join(" · ");
    case "true_false":
      return question.answer === "true" ? "True" : "False";
    default:
      return question.answer;
  }
}

/** What the answer starts as when a question appears. Drag-order starts as the shown order. */
export function initialAnswer(question: Question): string {
  return question.kind === "drag_order" ? JSON.stringify(question.items) : "";
}
