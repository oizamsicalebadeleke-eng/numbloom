import Fraction from "fraction.js";
import type { Question } from "./types";

/** Parse a learner's number: "0.5", ".5", "1/2", "-3", "1,000", "− 4". Returns null if not a number. */
export function parseNumber(input: string): Fraction | null {
  const cleaned = input.trim().replace(/[−–]/g, "-").replace(/,/g, "").replace(/\s+/g, "");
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

export function grade(question: Question, given: string): boolean {
  switch (question.kind) {
    case "multiple_choice":
      return given === question.answer;
    case "numeric":
      return numbersEqual(given, question.answer);
  }
}

/** Whether the input is complete enough to check (drives the Check button). */
export function canSubmit(question: Question, given: string): boolean {
  if (question.kind === "numeric") return parseNumber(given) !== null;
  return given.length > 0;
}
