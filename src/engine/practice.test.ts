import { describe, expect, it } from "vitest";
import { templatesById } from "../content";
import { generateQuestion } from "./generator";
import type { Mistake } from "./history";
import { MISTAKES_MAX, buildMistakes, buildReview } from "./practice";

const t = (id: string) => templatesById.get(id)!;

describe("buildReview", () => {
  it("shares the questions out across skills, each at its own lean", () => {
    const qs = buildReview(
      [
        { skillId: "add-10", templates: [t("add10-mc"), t("add10-num")], lean: -1 },
        { skillId: "frac-intro", templates: [t("shade-bar")], lean: 1 },
        { skillId: "sub-10", templates: [t("sub10-num")], lean: 0 },
      ],
      7,
    );
    expect(qs).toHaveLength(10);
    const per = (s: string) => qs.filter((q) => q.skillId === s);
    expect(per("add-10")).toHaveLength(4);
    expect(per("frac-intro")).toHaveLength(3);
    expect(per("sub-10")).toHaveLength(3);
    expect(per("add-10").every((q) => q.lean === -1)).toBe(true);
    expect(per("frac-intro").every((q) => q.lean === 1)).toBe(true);
    expect(new Set(qs.map((q) => q.id)).size).toBe(10);
  });

  it("skips skills without templates", () => {
    expect(buildReview([{ skillId: "x", templates: [], lean: 0 }], 1)).toEqual([]);
  });
});

describe("buildMistakes", () => {
  const mistake = (templateId: string, seed: number, lean = 0): Mistake => ({
    key: "", templateId, skillId: "s", seed, lean, lastMissedAt: "",
  });

  it("brings back exactly the questions that were missed", () => {
    const qs = buildMistakes([mistake("add20-num", 5, -0.5), mistake("shade-pie", 9)], templatesById);
    expect(qs[0]).toEqual(generateQuestion(t("add20-num"), 5, -0.5));
    expect(qs[1]).toEqual(generateQuestion(t("shade-pie"), 9));
  });

  it("caps the lesson and drops templates that no longer exist", () => {
    const many = Array.from({ length: 12 }, (_, i) => mistake("add10-num", i));
    expect(buildMistakes(many, templatesById)).toHaveLength(MISTAKES_MAX);
    expect(buildMistakes([mistake("gone", 1)], templatesById)).toEqual([]);
  });
});
