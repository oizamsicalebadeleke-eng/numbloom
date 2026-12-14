import { describe, expect, it } from "vitest";
import type { Attempt } from "./lessonRunner";
import { XP_RULES, scoreLesson } from "./xp";

const attempt = (correct: boolean, firstTry = true): Attempt => ({
  questionId: "q", templateId: "t", skillId: "s", seed: 0, lean: 0, given: "", correct, firstTry, msTaken: 1000,
});

describe("scoreLesson", () => {
  it("rewards a perfect, fast lesson with every bonus", () => {
    const s = scoreLesson(Array.from({ length: 8 }, () => attempt(true)), 8, 30_000);
    expect(s.perfect).toBe(true);
    expect(s.fast).toBe(true);
    expect(s.xp).toBe(XP_RULES.completion + 8 + XP_RULES.perfect + XP_RULES.fast);
  });

  it("gives no XP for retries, so guessing doesn't pay", () => {
    const attempts = [attempt(false), attempt(false, false), attempt(true, false), attempt(true)];
    const s = scoreLesson(attempts, 2, 999_999);
    expect(s.firstTryCorrect).toBe(1);
    expect(s.perfect).toBe(false);
    expect(s.fast).toBe(false);
    expect(s.xp).toBe(XP_RULES.completion + 1);
    expect(s.accuracy).toBe(0.5);
  });

  it("denies the speed bonus to fast but sloppy runs", () => {
    const attempts = [...Array.from({ length: 4 }, () => attempt(true)), ...Array.from({ length: 4 }, () => attempt(false))];
    expect(scoreLesson(attempts, 8, 10_000).fast).toBe(false);
  });

  it("breakdown adds up to the total", () => {
    const s = scoreLesson([attempt(true), attempt(false)], 2, 5000);
    expect(s.breakdown.reduce((n, b) => n + b.xp, 0)).toBe(s.xp);
  });
});
