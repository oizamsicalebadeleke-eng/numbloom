import { describe, expect, it } from "vitest";
import { pathLessons, templatesById, units } from "../content";
import { evaluate } from "./expr";
import { buildLesson, generateQuestion } from "./generator";
import { parseNumber } from "./grader";
import { createRng } from "./rng";
import type { Template } from "./types";

describe("rng", () => {
  it("is deterministic per seed", () => {
    const a = createRng(42), b = createRng(42), c = createRng(43);
    const seqA = [a(), a(), a()], seqB = [b(), b(), b()];
    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual([c(), c(), c()]);
  });
});

describe("generateQuestion", () => {
  it("is reproducible for the same seed", () => {
    const t = templatesById.get("add10-mc")!;
    expect(generateQuestion(t, 123)).toEqual(generateQuestion(t, 123));
  });

  it("throws a clear error when constraints can't be met", () => {
    const impossible: Template = {
      id: "bad", type: "numeric", skill: "s", difficulty: 1,
      params: { a: { int: [1, 3] } }, constraints: ["a > 5"], derive: {},
      prompt: "{a}", answer: "a", distractors: [], explain: "",
    };
    expect(() => generateQuestion(impossible, 1)).toThrow(/no params satisfied/);
  });

  // Fuzz every template in the course: this is what catches bad content before a learner does.
  const all = units.flatMap((u) => u.templates);
  it.each(all.map((t) => [t.id, t] as const))("template %s generates valid questions", (_, t) => {
    for (let seed = 0; seed < 300; seed++) {
      const q = generateQuestion(t, seed);
      expect(q.prompt).not.toMatch(/[{}]/);
      expect(q.explain).not.toMatch(/[{}]/);
      expect(parseNumber(q.answer)).not.toBeNull();
      if (q.kind === "multiple_choice") {
        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices).toContain(q.answer);
        for (const c of q.choices) expect(Number(c)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("answers are actually correct (spot-check by re-evaluating prompts)", () => {
    const t = templatesById.get("add10-num")!;
    for (let seed = 0; seed < 50; seed++) {
      const q = generateQuestion(t, seed);
      const [, a, b] = /(\d+) \+ (\d+)/.exec(q.prompt)!;
      expect(Number(q.answer)).toBe(evaluate("a + b", { a: Number(a), b: Number(b) }));
    }
  });
});

describe("content", () => {
  it("every skill belongs to a template and every lesson's templates exist", () => {
    for (const { lesson } of pathLessons) {
      for (const id of lesson.templates) expect(templatesById.has(id), `${lesson.id} → ${id}`).toBe(true);
    }
    const ids = pathLessons.map((l) => l.lesson.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("buildLesson", () => {
  it("builds the requested count with no repeated prompts", () => {
    for (const { lesson } of pathLessons) {
      for (let seed = 0; seed < 25; seed++) {
        const qs = buildLesson(lesson, templatesById, seed);
        expect(qs).toHaveLength(lesson.questionCount);
        expect(new Set(qs.map((q) => q.prompt)).size).toBe(qs.length);
      }
    }
  });
  it("mixes the lesson's templates", () => {
    const { lesson } = pathLessons[0];
    const qs = buildLesson(lesson, templatesById, 7);
    expect(new Set(qs.map((q) => q.templateId))).toEqual(new Set(lesson.templates));
  });
});
