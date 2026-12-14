import { describe, expect, it } from "vitest";
import { outstandingMistakes, type HistoryAttempt } from "./history";

let n = 0;
const at = (completionId: string, day: number, seed: number, correct: boolean, firstTry = true): HistoryAttempt => ({
  completionId, completedAt: `2026-12-${String(day).padStart(2, "0")}T10:00:00Z`,
  templateId: "t", skillId: "s", seed, lean: 0, correct, firstTry, msTaken: 1000 + n++,
});

describe("outstandingMistakes", () => {
  it("counts a question missed then fixed on a retry in the same lesson", () => {
    const m = outstandingMistakes([at("c1", 1, 1, false), at("c1", 1, 2, true), at("c1", 1, 1, true, false)]);
    expect(m.map((x) => x.seed)).toEqual([1]);
    expect(m[0].key).toBe("t#1");
  });

  it("is fixed by a first-try right answer in a later lesson", () => {
    const h = [at("c1", 1, 1, false), at("c1", 1, 1, true, false), at("c2", 2, 1, true)];
    expect(outstandingMistakes(h)).toEqual([]);
  });

  it("stays open if the later lesson needed a retry", () => {
    const h = [at("c1", 1, 1, false), at("c1", 1, 1, true, false), at("c2", 2, 1, false), at("c2", 2, 1, true, false)];
    expect(outstandingMistakes(h)).toHaveLength(1);
    expect(outstandingMistakes(h)[0].lastMissedAt).toContain("2026-12-02");
  });

  it("lists the most recent misses first and keeps lean in the key", () => {
    const h = [at("c1", 1, 1, false), at("c2", 2, 2, false), { ...at("c3", 3, 3, false), lean: -0.5 }];
    const m = outstandingMistakes(h);
    expect(m.map((x) => x.seed)).toEqual([3, 2, 1]);
    expect(m[0].key).toBe("t#3~-0.5");
    expect(m[0].lean).toBe(-0.5);
  });

  it("the same seed with a different lean is a different question", () => {
    const h = [at("c1", 1, 1, false), { ...at("c2", 2, 1, true), lean: 1 }];
    expect(outstandingMistakes(h)).toHaveLength(1);
  });
});
