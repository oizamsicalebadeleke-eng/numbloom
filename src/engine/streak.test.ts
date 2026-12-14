import { describe, expect, it } from "vitest";
import {
  MAX_FREEZES,
  addDays,
  dayKey,
  daysBetween,
  freezesEarned,
  freezesToUse,
  goalProgress,
  streakState,
  weekStrip,
} from "./streak";

const T = "2026-12-14";
const days = (...offsets: number[]) => offsets.map((n) => addDays(T, n));

describe("day keys", () => {
  it("rolls over at 3am local time, not midnight", () => {
    expect(dayKey(new Date(2026, 11, 14, 2, 59))).toBe("2026-12-13");
    expect(dayKey(new Date(2026, 11, 14, 3, 0))).toBe("2026-12-14");
    expect(dayKey(new Date(2026, 11, 14, 23, 59))).toBe("2026-12-14");
  });
  it("does day maths across month, year and leap-day boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
  });
  it("is not thrown by daylight-saving changes", () => {
    // Every consecutive day key over a full year differs by exactly one day.
    for (let d = "2026-01-01"; d < "2027-01-01"; d = addDays(d, 1)) expect(daysBetween(d, addDays(d, 1))).toBe(1);
  });
});

describe("streakState", () => {
  it("is zero for a new learner", () => {
    expect(streakState({ activeDays: [], frozenDays: [], today: T })).toEqual({ count: 0, activeToday: false, atRisk: false });
  });
  it("counts consecutive days ending today", () => {
    expect(streakState({ activeDays: days(-2, -1, 0), frozenDays: [], today: T })).toMatchObject({ count: 3, activeToday: true });
  });
  it("stays alive but at risk if today isn't done yet", () => {
    expect(streakState({ activeDays: days(-2, -1), frozenDays: [], today: T })).toEqual({ count: 2, activeToday: false, atRisk: true });
  });
  it("breaks after a missed day", () => {
    expect(streakState({ activeDays: days(-3, -2), frozenDays: [], today: T }).count).toBe(0);
    expect(streakState({ activeDays: days(-5, -4, -2, -1, 0), frozenDays: [], today: T }).count).toBe(3);
  });
  it("frozen days bridge the gap without adding to the count", () => {
    expect(streakState({ activeDays: days(-3, -2, 0), frozenDays: days(-1), today: T }).count).toBe(3);
  });
});

describe("freezesToUse", () => {
  const base = { frozenDays: [] as string[], today: T };
  it("covers a one-day gap with one freeze", () => {
    expect(freezesToUse({ ...base, activeDays: days(-3, -2), freezesOwned: 1 })).toEqual(days(-1));
  });
  it("covers a two-day gap with two freezes", () => {
    expect(freezesToUse({ ...base, activeDays: days(-3), freezesOwned: 2 })).toEqual(days(-2, -1));
  });
  it("uses none if it can't save the streak (and keeps them)", () => {
    expect(freezesToUse({ ...base, activeDays: days(-3), freezesOwned: 1 })).toEqual([]);
  });
  it("uses none when there's no gap or no history", () => {
    expect(freezesToUse({ ...base, activeDays: days(-1), freezesOwned: 2 })).toEqual([]);
    expect(freezesToUse({ ...base, activeDays: days(0), freezesOwned: 2 })).toEqual([]);
    expect(freezesToUse({ ...base, activeDays: [], freezesOwned: 2 })).toEqual([]);
  });
  it("is idempotent: once frozen, nothing more to freeze", () => {
    expect(freezesToUse({ activeDays: days(-2), frozenDays: days(-1), today: T, freezesOwned: 1 })).toEqual([]);
  });
});

describe("freezesEarned", () => {
  it("earns one per 7-day milestone, capped", () => {
    expect(freezesEarned(6, 7, 0)).toBe(1);
    expect(freezesEarned(7, 8, 0)).toBe(0);
    expect(freezesEarned(13, 14, MAX_FREEZES)).toBe(0);
    expect(freezesEarned(0, 1, 0)).toBe(0);
  });
});

describe("weekStrip and goalProgress", () => {
  it("marks the last 7 days", () => {
    const strip = weekStrip({ activeDays: days(-6, -5, -2), frozenDays: days(-1), today: T });
    expect(strip.map((s) => s.mark)).toEqual(["done", "done", "missed", "missed", "done", "frozen", "today"]);
    expect(strip.at(-1)!.day).toBe(T);
  });
  it("tracks the daily goal", () => {
    expect(goalProgress(15, 20)).toEqual({ xp: 15, goal: 20, met: false, fraction: 0.75 });
    expect(goalProgress(25, 20)).toMatchObject({ met: true, fraction: 1 });
  });
});
