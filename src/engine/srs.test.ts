import { Rating } from "ts-fsrs";
import { describe, expect, it } from "vitest";
import type { HistoryAttempt } from "./history";
import { isDue, parseCard, pickReviewSkills, ratingFor, replayCards, reviewCard, reviewSkills, serializeCard } from "./srs";
import { dayKey } from "./streak";

const ans = (correct: boolean, ms = 3000, firstTry = true) => ({ correct, firstTry, msTaken: ms });
const day = (d: number, hour = 10) => new Date(2026, 11, d, hour);

describe("ratingFor", () => {
  it("rates a lesson by first-try accuracy and speed", () => {
    expect(ratingFor([ans(true), ans(true)])).toBe(Rating.Easy);
    expect(ratingFor([ans(true, 9000), ans(true, 9000)])).toBe(Rating.Good);
    expect(ratingFor([...Array(9).fill(ans(true)), ans(false)])).toBe(Rating.Good);
    expect(ratingFor([...Array(7).fill(ans(true)), ...Array(3).fill(ans(false))])).toBe(Rating.Hard);
    expect(ratingFor([ans(true), ans(false), ans(false)])).toBe(Rating.Again);
  });

  it("ignores retries", () => {
    expect(ratingFor([ans(true), ans(true), ans(false, 3000, false)])).toBe(Rating.Easy);
  });
});

describe("skill cards", () => {
  it("never schedules a review sooner than tomorrow", () => {
    for (const r of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const) {
      const card = reviewCard(undefined, r, day(1));
      expect(dayKey(card.due) > dayKey(day(1))).toBe(true);
    }
  });

  it("spaces reviews further apart as they keep going well, and pulls them in after a bad one", () => {
    let card = reviewCard(undefined, Rating.Good, day(1));
    const first = card.scheduled_days;
    card = reviewCard(card, Rating.Good, card.due);
    expect(card.scheduled_days).toBeGreaterThan(first);
    const long = card.scheduled_days;
    card = reviewCard(card, Rating.Again, card.due);
    expect(card.scheduled_days).toBeLessThan(long);
  });

  it("caps intervals at 180 days", () => {
    let card = reviewCard(undefined, Rating.Easy, day(1));
    for (let i = 0; i < 12; i++) card = reviewCard(card, Rating.Easy, card.due);
    expect(card.scheduled_days).toBeLessThanOrEqual(180);
  });

  it("reviews each touched skill with its own rating", () => {
    const out = reviewSkills({}, [
      { ...ans(true), skillId: "a" }, { ...ans(true), skillId: "a" },
      { ...ans(false), skillId: "b" }, { ...ans(false), skillId: "b" },
    ], day(1));
    expect(Object.keys(out).sort()).toEqual(["a", "b"]);
    expect(out.a.due.getTime()).toBeGreaterThan(out.b.due.getTime());
  });

  it("round-trips through JSON", () => {
    const card = reviewCard(undefined, Rating.Good, day(1));
    expect(parseCard(serializeCard(card))).toEqual(card);
  });

  it("is due from its due day (3am boundary) onwards", () => {
    const card = { ...reviewCard(undefined, Rating.Good, day(1)), due: day(4, 18) };
    expect(isDue(card, "2026-12-03")).toBe(false);
    expect(isDue(card, "2026-12-04")).toBe(true);
    expect(isDue(card, "2026-12-09")).toBe(true);
  });

  it("picks the most overdue skills first", () => {
    const mk = (d: number) => ({ ...reviewCard(undefined, Rating.Good, day(1)), due: day(d) });
    expect(pickReviewSkills({ a: mk(9), b: mk(3), c: mk(5), d: mk(4) }, 3)).toEqual(["b", "d", "c"]);
  });

  it("replays saved history into the same cards as live reviews", () => {
    const h = (completionId: string, d: number, skillId: string, correct: boolean): HistoryAttempt => ({
      completionId, completedAt: day(d).toISOString(), templateId: "t", skillId, seed: 1, lean: 0,
      correct, firstTry: true, msTaken: 3000,
    });
    const history = [h("c1", 1, "a", true), h("c1", 1, "b", false), h("c2", 4, "a", true)];
    let live = reviewSkills({}, [history[0], history[1]], day(1));
    live = { ...live, ...reviewSkills(live, [history[2]], day(4)) };
    expect(replayCards(history)).toEqual(live);
  });
});
