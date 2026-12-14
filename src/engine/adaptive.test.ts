import { describe, expect, it } from "vitest";
import { templatesById } from "../content";
import { LEAN_MIN_ANSWERS, leanLabel, skillLean } from "./adaptive";
import { buildLesson, generateQuestion, skew, templateMix } from "./generator";
import { correctResponse } from "./testUtils";
import { grade } from "./grader";
import type { HistoryAttempt } from "./history";
import { createRng } from "./rng";
import type { Template } from "./types";

const answers = (skillId: string, right: number, wrong: number): HistoryAttempt[] =>
  [...Array(right).fill(true), ...Array(wrong).fill(false)].map((correct, i) => ({
    completionId: "c", completedAt: "2026-12-01T10:00:00Z", templateId: "t", skillId, seed: i, lean: 0,
    correct, firstTry: true, msTaken: 3000,
  }));

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe("skew", () => {
  it("leaves draws alone at lean 0 and stays inside [0, 1)", () => {
    for (const u of [0, 0.3, 0.999]) {
      expect(skew(u, 0)).toBe(u);
      for (const lean of [-1, -0.5, 0.5, 1]) {
        expect(skew(u, lean)).toBeGreaterThanOrEqual(0);
        expect(skew(u, lean)).toBeLessThan(1);
      }
    }
  });

  it("pulls draws down for a negative lean and up for a positive one", () => {
    const rng = createRng(1);
    const us = Array.from({ length: 4000 }, () => rng());
    expect(avg(us.map((u) => skew(u, -1)))).toBeLessThan(0.3);
    expect(avg(us.map((u) => skew(u, 1)))).toBeGreaterThan(0.7);
  });
});

describe("skillLean", () => {
  it("is 0 until there's enough evidence", () => {
    expect(skillLean(answers("s", LEAN_MIN_ANSWERS - 1, 0), "s")).toBe(0);
  });

  it("aims at 80% first-try accuracy", () => {
    expect(skillLean(answers("s", 8, 2), "s")).toBe(0);
    expect(skillLean(answers("s", 20, 0), "s")).toBe(1);
    expect(skillLean(answers("s", 6, 4), "s")).toBe(-1);
    expect(skillLean(answers("s", 9, 1), "s")).toBeCloseTo(0.67, 2);
  });

  it("only looks at that skill's recent first tries", () => {
    const old = answers("s", 0, 20);
    const recent = answers("s", 20, 0);
    expect(skillLean([...old, ...recent], "s")).toBe(1);
    expect(skillLean([...answers("other", 0, 20), ...answers("s", 8, 2)], "s")).toBe(0);
    const retries = answers("s", 0, 10).map((a) => ({ ...a, firstTry: false }));
    expect(skillLean([...answers("s", 10, 0), ...retries], "s")).toBe(1);
  });

  it("labels only noticeable leans", () => {
    expect(leanLabel(-1)).toBe("gentle");
    expect(leanLabel(0.2)).toBeNull();
    expect(leanLabel(0.5)).toBe("stretch");
  });
});

describe("generating with a lean", () => {
  it("every template still makes valid, gradable questions at both extremes", () => {
    for (const t of templatesById.values()) {
      for (const lean of [-1, 1]) {
        for (let seed = 0; seed < 60; seed++) {
          const q = generateQuestion(t, seed, lean);
          expect(grade(q, correctResponse(q)), `${q.id}`).toBe(true);
        }
      }
    }
  });

  it("is reproducible from template, seed and lean (mistakes review relies on it)", () => {
    const t = templatesById.get("add20-num")!;
    expect(generateQuestion(t, 42, -0.5)).toEqual(generateQuestion(t, 42, -0.5));
    expect(generateQuestion(t, 42, -0.5).id).toBe("add20-num#42~-0.5");
    expect(generateQuestion(t, 42).id).toBe("add20-num#42");
  });

  it("gives smaller numbers when struggling and bigger ones when cruising", () => {
    const t = templatesById.get("add20-num")!;
    const answerAt = (lean: number) => avg(Array.from({ length: 300 }, (_, s) => Number(generateQuestion(t, s, lean).answer)));
    expect(answerAt(-1)).toBeLessThan(answerAt(0) - 1.5);
    expect(answerAt(1)).toBeGreaterThan(answerAt(0) + 1.5);
  });

  it("uses bigger denominators for fractions when cruising", () => {
    const t = templatesById.get("shade-bar")!;
    const parts = (lean: number) =>
      avg(Array.from({ length: 300 }, (_, s) => (generateQuestion(t, s, lean) as { parts: number }).parts));
    expect(parts(1)).toBeGreaterThan(parts(-1));
  });
});

describe("templateMix", () => {
  const easy = { id: "easy", difficulty: 1 } as Template;
  const hard = { id: "hard", difficulty: 3 } as Template;
  const count = (mix: Template[], id: string) => mix.filter((t) => t.id === id).length;

  it("includes every template at least once and fills the count", () => {
    for (const lean of [-1, 0, 1]) {
      const mix = templateMix([easy, hard], 8, createRng(3), lean);
      expect(mix).toHaveLength(8);
      expect(count(mix, "easy")).toBeGreaterThanOrEqual(1);
      expect(count(mix, "hard")).toBeGreaterThanOrEqual(1);
    }
  });

  it("favours easier templates for a struggling learner and harder ones for a strong one", () => {
    let easyWhenStruggling = 0;
    let easyWhenStrong = 0;
    for (let s = 0; s < 200; s++) {
      easyWhenStruggling += count(templateMix([easy, hard], 8, createRng(s), -1), "easy");
      easyWhenStrong += count(templateMix([easy, hard], 8, createRng(s), 1), "easy");
    }
    expect(easyWhenStruggling / 200).toBeGreaterThan(6);
    expect(easyWhenStrong / 200).toBeLessThan(2);
  });

  it("buildLesson at lean 0 is unchanged by the adaptive code", () => {
    const lesson = { id: "x", title: "x", templates: ["add10-mc", "add10-num"], questionCount: 8 };
    const a = buildLesson(lesson, templatesById, 99);
    const b = buildLesson(lesson, templatesById, 99, 0);
    expect(a).toEqual(b);
    expect(a.every((q) => q.lean === 0)).toBe(true);
  });
});
