import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS, newlyEarned, progressTowards, type Stats } from "./achievements";
import { mistakeLedger, type HistoryAttempt } from "./history";
import { longestStreak } from "./streak";

const zero: Stats = {
  lessons: 0, perfectLessons: 0, totalXp: 0, longestStreak: 0, speedRounds: 0, reviews: 0,
  mistakesFixed: 0, unitsCompleted: 0, checkpointsPassed: 0, promotions: 0, leagueWins: 0,
};

describe("achievements", () => {
  it("have unique ids and positive goals", () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) expect(a.goal).toBeGreaterThan(0);
  });

  it("unlock at their thresholds, once", () => {
    expect(newlyEarned(zero, {})).toEqual([]);
    const stats = { ...zero, lessons: 1, totalXp: 120, perfectLessons: 1 };
    expect(newlyEarned(stats, {}).map((a) => a.id)).toEqual(["first-sprout", "clean-sweep", "hundred-club"]);
    expect(newlyEarned(stats, { "first-sprout": "x", "clean-sweep": "x" }).map((a) => a.id)).toEqual(["hundred-club"]);
  });

  it("report progress", () => {
    const green = ACHIEVEMENTS.find((a) => a.id === "green-thumb")!;
    expect(progressTowards(green, { ...zero, lessons: 10 })).toBe(0.4);
    expect(progressTowards(green, { ...zero, lessons: 99 })).toBe(1);
  });
});

describe("longestStreak", () => {
  it("finds the best run, bridging frozen days without counting them", () => {
    expect(longestStreak([], [])).toBe(0);
    expect(longestStreak(["2026-12-01", "2026-12-02", "2026-12-05"], [])).toBe(2);
    expect(longestStreak(["2026-12-01", "2026-12-02", "2026-12-04"], ["2026-12-03"])).toBe(3);
    expect(longestStreak(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-03"], [])).toBe(3);
  });
});

describe("mistakeLedger", () => {
  const a = (c: string, seed: number, correct: boolean, firstTry = true): HistoryAttempt => ({
    completionId: c, completedAt: c, templateId: "t", skillId: "s", seed, lean: 0, correct, firstTry, msTaken: 1,
  });
  it("counts fixed mistakes over time", () => {
    const h = [a("1", 1, false), a("1", 2, false), a("2", 1, true), a("3", 2, true), a("4", 1, true)];
    expect(mistakeLedger(h)).toEqual({ open: [], fixed: 2 });
  });
});
