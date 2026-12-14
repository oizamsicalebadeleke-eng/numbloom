import { describe, expect, it } from "vitest";
import { pathLessons, templatesById, units } from "../content";
import { evaluate, formatFraction, interpolate } from "./expr";
import { buildLesson, generateQuestion } from "./generator";
import { canSubmit, displayAnswer, grade, initialAnswer, parseList, parseNumber, partsToShade } from "./grader";
import { createRng } from "./rng";
import type { Question, Template } from "./types";

/** What a learner who knows the answer would submit, per kind. */
export function correctResponse(q: Question): string {
  if (q.kind === "fraction_shade") return JSON.stringify(Array.from({ length: partsToShade(q) }, (_, i) => i));
  return q.answer;
}

function checkQuestion(q: Question) {
  for (const text of [q.prompt, q.explain]) {
    expect(text).not.toMatch(/[{}]|NaN|Infinity|undefined/);
  }
  expect(grade(q, correctResponse(q)), `${q.id} correct answer must grade correct`).toBe(true);
  expect(canSubmit(q, correctResponse(q))).toBe(true);
  expect(displayAnswer(q).length).toBeGreaterThan(0);

  switch (q.kind) {
    case "multiple_choice": {
      expect(q.choices).toHaveLength(4);
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices).toContain(q.answer);
      for (const c of q.choices) expect(parseNumber(c)!.valueOf()).toBeGreaterThanOrEqual(0);
      break;
    }
    case "numeric":
      expect(parseNumber(q.answer)).not.toBeNull();
      break;
    case "fill_blank":
      expect(`${q.before}__${q.after}`).toBe(q.prompt);
      expect(parseNumber(q.answer)).not.toBeNull();
      break;
    case "number_line": {
      const v = parseNumber(q.answer)!.valueOf();
      expect(v).toBeGreaterThanOrEqual(q.min);
      expect(v).toBeLessThanOrEqual(q.max);
      const jumps = (v - q.min) / q.step;
      expect(Math.abs(jumps - Math.round(jumps))).toBeLessThan(1e-9);
      break;
    }
    case "drag_order": {
      const correct = parseList<string>(q.answer)!;
      expect([...q.items].sort()).toEqual([...correct].sort());
      expect(q.items).not.toEqual(correct); // never starts solved
      expect(grade(q, initialAnswer(q))).toBe(false);
      break;
    }
    case "fraction_shade": {
      const k = partsToShade(q);
      expect(k).toBeGreaterThanOrEqual(1);
      expect(k).toBeLessThanOrEqual(q.parts);
      break;
    }
    case "match_pairs": {
      const pairs = parseList<[string, string]>(q.answer)!;
      expect(q.left).toEqual(pairs.map(([l]) => l));
      expect([...q.right].sort()).toEqual(pairs.map(([, r]) => r).sort());
      expect(new Set(q.right).size).toBe(q.right.length);
      break;
    }
    case "true_false":
      expect(["true", "false"]).toContain(q.answer);
      break;
  }
}

describe("rng", () => {
  it("is deterministic per seed", () => {
    const a = createRng(42), b = createRng(42), c = createRng(43);
    const seqA = [a(), a(), a()], seqB = [b(), b(), b()];
    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual([c(), c(), c()]);
  });
});

describe("expr formatting", () => {
  it("formats fractions exactly despite float noise", () => {
    expect(formatFraction(0.1 + 0.2)).toBe("3/10");
    expect(formatFraction(2 / 4)).toBe("1/2");
    expect(formatFraction(7 / 3)).toBe("7/3");
    expect(interpolate("{n/d|frac} and {n/d}", { n: 3, d: 4 })).toBe("3/4 and 0.75");
    expect(evaluate("gcd(12, 18) + lcm(4, 6)", {})).toBe(18);
  });
});

describe("generateQuestion", () => {
  it("is reproducible for the same seed", () => {
    for (const t of templatesById.values()) expect(generateQuestion(t, 123)).toEqual(generateQuestion(t, 123));
  });

  it("throws a clear error when constraints can't be met", () => {
    const impossible: Template = {
      id: "bad", type: "numeric", skill: "s", difficulty: 1, answerFormat: "number",
      params: { a: { int: [1, 3] } }, constraints: ["a > 5"], derive: {},
      prompt: "{a}", answer: "a", explain: "",
    };
    expect(() => generateQuestion(impossible, 1)).toThrow(/no params satisfied/);
  });

  // Fuzz every template in the course: this is what catches bad content before a learner does.
  const all = units.flatMap((u) => u.templates);
  it.each(all.map((t) => [t.id, t] as const))("template %s generates valid questions", (_, t) => {
    for (let seed = 0; seed < 300; seed++) checkQuestion(generateQuestion(t, seed));
  });

  it.each(all.filter((t) => t.type === "true_false").map((t) => [t.id, t] as const))(
    "true/false template %s is balanced (25–75% true)",
    (_, t) => {
      let trues = 0;
      for (let seed = 0; seed < 400; seed++) if (generateQuestion(t, seed).answer === "true") trues++;
      expect(trues / 400).toBeGreaterThan(0.25);
      expect(trues / 400).toBeLessThan(0.75);
    },
  );

  it("addition answers are actually correct (re-derived from the prompt)", () => {
    const t = templatesById.get("add10-num")!;
    for (let seed = 0; seed < 50; seed++) {
      const q = generateQuestion(t, seed);
      const [, a, b] = /(\d+) \+ (\d+)/.exec(q.prompt)!;
      expect(Number(q.answer)).toBe(Number(a) + Number(b));
    }
  });

  it("fraction answers are actually correct (re-derived from the prompt)", () => {
    const t = templatesById.get("fill-equiv")!;
    for (let seed = 0; seed < 50; seed++) {
      const q = generateQuestion(t, seed);
      const [, a, b, d] = /(\d+)\/(\d+) = __\/(\d+)/.exec(q.prompt)!.map(Number);
      expect((Number(q.answer) / d)).toBeCloseTo(a / b, 9);
    }
  });
});

describe("content", () => {
  it("every lesson's templates exist and lesson ids are unique", () => {
    for (const { lesson } of pathLessons) {
      for (const id of lesson.templates) expect(templatesById.has(id), `${lesson.id} → ${id}`).toBe(true);
    }
    const ids = pathLessons.map((l) => l.lesson.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every template is used by at least one lesson", () => {
    const used = new Set(pathLessons.flatMap((l) => l.lesson.templates));
    for (const id of templatesById.keys()) expect(used.has(id), `${id} is never used`).toBe(true);
  });

  it("every question type appears somewhere in the course", () => {
    const kinds = new Set([...templatesById.values()].map((t) => t.type));
    expect([...kinds].sort()).toEqual(
      ["drag_order", "fill_blank", "fraction_shade", "match_pairs", "multiple_choice", "number_line", "numeric", "true_false"],
    );
  });
});

describe("buildLesson", () => {
  it("builds the requested count with no repeated questions", () => {
    for (const { lesson } of pathLessons) {
      for (let seed = 0; seed < 25; seed++) {
        const qs = buildLesson(lesson, templatesById, seed);
        expect(qs).toHaveLength(lesson.questionCount);
        expect(new Set(qs.map((q) => q.prompt + q.answer)).size).toBe(qs.length);
      }
    }
  });
  it("mixes the lesson's templates", () => {
    const { lesson } = pathLessons[0];
    const qs = buildLesson(lesson, templatesById, 7);
    expect(new Set(qs.map((q) => q.templateId))).toEqual(new Set(lesson.templates));
  });
});
