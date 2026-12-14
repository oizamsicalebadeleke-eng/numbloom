import { describe, expect, it } from "vitest";
import {
  BRACKET_SIZE, TOP_TIER, botXp, currentTier, learnerWeekXp, makeBots, outcomeFor, settleWeeks, standings,
  weekEndsAt, weekOf, type LeagueWeek,
} from "./league";

const WEEK = "2026-12-07"; // a Monday
const at = (day: number, hour: number) => new Date(2026, 11, day, hour);

describe("league weeks", () => {
  it("run Monday to Monday", () => {
    expect(weekOf("2026-12-07")).toBe(WEEK);
    expect(weekOf("2026-12-13")).toBe(WEEK); // Sunday
    expect(weekOf("2026-12-14")).toBe("2026-12-14");
    expect(weekOf("2027-01-01")).toBe("2026-12-28");
  });

  it("end at the 3am rollover on the next Monday", () => {
    expect(weekEndsAt(WEEK)).toEqual(new Date(2026, 11, 14, 3));
  });
});

describe("bots", () => {
  it("are the same every time for the same profile, week and tier", () => {
    expect(makeBots("p", WEEK, 1)).toEqual(makeBots("p", WEEK, 1));
    expect(makeBots("p", WEEK, 1)).not.toEqual(makeBots("p", "2026-12-14", 1));
    const bots = makeBots("p", WEEK, 0);
    expect(bots).toHaveLength(BRACKET_SIZE - 1);
    expect(new Set(bots.map((b) => b.name)).size).toBe(bots.length);
  });

  it("earn XP through the week in lesson-sized steps, never going backwards", () => {
    for (const bot of makeBots("p", WEEK, 2)) {
      let last = 0;
      for (let day = 7; day <= 14; day++) {
        for (const hour of [4, 9, 13, 18, 23]) {
          const xp = botXp(bot, WEEK, at(day, hour));
          expect(xp).toBeGreaterThanOrEqual(last);
          last = xp;
        }
      }
      expect(botXp(bot, WEEK, weekEndsAt(WEEK))).toBe(bot.daily.reduce((a, b) => a + b, 0));
      expect(botXp(bot, WEEK, at(6, 12))).toBe(0);
    }
  });

  // Calibration: a lesson a day (~140 XP a week) should usually climb out of the first league,
  // and the top leagues should ask for a lot more.
  const promotionRate = (tier: number, xp: number) => {
    let promoted = 0;
    for (let i = 0; i < 200; i++) {
      const s = standings(makeBots(`p${i}`, WEEK, tier), { name: "you", xp }, WEEK, tier, weekEndsAt(WEEK));
      if (s.find((r) => r.isLearner)!.zone === "promote") promoted++;
    }
    return promoted / 200;
  };
  it("are beatable at the bottom and tough at the top", () => {
    expect(promotionRate(0, 140)).toBeGreaterThan(0.5);
    expect(promotionRate(0, 250)).toBeGreaterThan(0.95);
    expect(promotionRate(1, 250)).toBeGreaterThan(0.8);
    expect(promotionRate(4, 250)).toBeLessThan(0.1);
  });
});

describe("standings", () => {
  const bots = makeBots("p", WEEK, 2);
  const end = weekEndsAt(WEEK);

  it("ranks everyone, marks the zones, and gives ties to the learner", () => {
    const top = Math.max(...bots.map((b) => botXp(b, WEEK, end)));
    const s = standings(bots, { name: "You", xp: top }, WEEK, 2, end);
    expect(s).toHaveLength(BRACKET_SIZE);
    expect(s[0]).toMatchObject({ isLearner: true, rank: 1 });
    expect(s.filter((r) => r.zone === "promote")).toHaveLength(5);
    expect(s.filter((r) => r.zone === "demote")).toHaveLength(5);
    expect(s.map((r) => r.rank)).toEqual(Array.from({ length: BRACKET_SIZE }, (_, i) => i + 1));
  });

  it("has no demotion zone in the first league and no promotion zone in the last", () => {
    expect(standings(bots, { name: "You", xp: 0 }, WEEK, 0, end).some((r) => r.zone === "demote")).toBe(false);
    expect(standings(bots, { name: "You", xp: 0 }, WEEK, TOP_TIER, end).some((r) => r.zone === "promote")).toBe(false);
  });

  it("decides outcomes from rank", () => {
    expect(outcomeFor(5, 1)).toEqual({ outcome: "promoted", tier: 2 });
    expect(outcomeFor(6, 1)).toEqual({ outcome: "stayed", tier: 1 });
    expect(outcomeFor(16, 1)).toEqual({ outcome: "demoted", tier: 0 });
    expect(outcomeFor(20, 0)).toEqual({ outcome: "stayed", tier: 0 });
    expect(outcomeFor(1, TOP_TIER)).toEqual({ outcome: "stayed", tier: TOP_TIER });
  });
});

describe("settleWeeks", () => {
  it("settles past weeks you played in, in order, carrying the tier forward", () => {
    const xpByDay = { "2026-11-24": 2000, "2026-12-02": 2000, "2026-12-08": 50 };
    const rows = settleWeeks("p", "You", xpByDay, [], "2026-12-09");
    expect(rows.map((r) => [r.week, r.tier, r.outcome])).toEqual([
      ["2026-11-23", 0, "promoted"],
      ["2026-11-30", 1, "promoted"],
    ]);
    expect(currentTier(rows)).toBe(2);
    expect(learnerWeekXp(xpByDay, WEEK)).toBe(50); // this week is still running
  });

  it("skips weeks you sat out and never settles a week twice", () => {
    const settled: LeagueWeek[] = [{ week: "2026-11-23", tier: 3, rank: 20, xp: 1, outcome: "demoted" }];
    const xpByDay = { "2026-11-24": 1, "2026-12-08": 5 };
    const rows = settleWeeks("p", "You", xpByDay, settled, "2026-12-15");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ week: WEEK, tier: 2 });
    expect(rows[0].outcome).toBe("demoted");
    expect(settleWeeks("p", "You", xpByDay, [...settled, ...rows], "2026-12-15")).toEqual([]);
  });

  it("starts everyone in the first league", () => {
    expect(currentTier([])).toBe(0);
  });
});
