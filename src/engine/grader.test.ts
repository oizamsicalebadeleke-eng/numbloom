import { describe, expect, it } from "vitest";
import { canSubmit, displayAnswer, grade, initialAnswer, numbersEqual, parseNumber, partsToShade } from "./grader";
import type {
  DragOrderQuestion,
  FillBlankQuestion,
  FractionShadeQuestion,
  MatchPairsQuestion,
  MultipleChoiceQuestion,
  NumberLineQuestion,
  NumericQuestion,
  TrueFalseQuestion,
} from "./types";

const base = { id: "t#1", templateId: "t", skillId: "s", seed: 1, lean: 0, difficulty: 1, prompt: "", explain: "" };

describe("numbersEqual", () => {
  it.each([
    ["0.5", "1/2"],
    [".5", "0.5"],
    ["2/4", "1/2"],
    ["7", "7.0"],
    [" 7 ", "7"],
    ["−3", "-3"],
    ["1,000", "1000"],
  ])("%s equals %s", (a, b) => expect(numbersEqual(a, b)).toBe(true));

  it.each([
    ["0.5", "0.55"],
    ["", "0"],
    ["abc", "1"],
    ["1/0", "1"],
    ["1..2", "1.2"],
  ])("%s does not equal %s", (a, b) => expect(numbersEqual(a, b)).toBe(false));

  it("parseNumber rejects expressions", () => {
    expect(parseNumber("2+2")).toBeNull();
  });
});

describe("grade", () => {
  it("grades numeric questions by value", () => {
    const q: NumericQuestion = { ...base, kind: "numeric", answer: "0.5" };
    expect(grade(q, "1/2")).toBe(true);
    expect(grade(q, "2")).toBe(false);
    expect(canSubmit(q, "")).toBe(false);
    expect(canSubmit(q, "3")).toBe(true);
  });
  it("grades multiple choice by exact choice", () => {
    const q: MultipleChoiceQuestion = { ...base, kind: "multiple_choice", answer: "7", choices: ["7", "8", "6", "5"] };
    expect(grade(q, "7")).toBe(true);
    expect(grade(q, "8")).toBe(false);
  });
});

describe("grade: new question kinds", () => {
  it("accepts mixed numbers without misreading them", () => {
    expect(numbersEqual("1 1/2", "3/2")).toBe(true);
    expect(numbersEqual("1 1/2", "11/2")).toBe(false);
    expect(numbersEqual("-2 1/4", "-9/4")).toBe(true);
    expect(parseNumber("1 1/0")).toBeNull();
  });

  it("fill_blank and number_line grade by value", () => {
    const fb: FillBlankQuestion = { ...base, kind: "fill_blank", before: "1/2 = ", after: "/8", answer: "4" };
    expect(grade(fb, "4")).toBe(true);
    expect(grade(fb, "4.0")).toBe(true);
    const nl: NumberLineQuestion = { ...base, kind: "number_line", min: 0, max: 1, step: 0.25, labelFormat: "frac", answer: "3/4" };
    expect(grade(nl, "0.75")).toBe(true);
    expect(grade(nl, "1/2")).toBe(false);
    expect(canSubmit(nl, "")).toBe(false);
  });

  it("drag_order needs the exact order", () => {
    const q: DragOrderQuestion = { ...base, kind: "drag_order", items: ["3", "1", "2"], answer: JSON.stringify(["1", "2", "3"]) };
    expect(initialAnswer(q)).toBe(JSON.stringify(["3", "1", "2"]));
    expect(grade(q, initialAnswer(q))).toBe(false);
    expect(grade(q, JSON.stringify(["1", "2", "3"]))).toBe(true);
    expect(grade(q, "not json")).toBe(false);
    expect(displayAnswer(q)).toBe("1, 2, 3");
  });

  it("fraction_shade accepts any parts as long as the amount is right", () => {
    const q: FractionShadeQuestion = { ...base, kind: "fraction_shade", shape: "bar", parts: 6, answer: "1/2" };
    expect(partsToShade(q)).toBe(3);
    expect(grade(q, "[0,1,2]")).toBe(true);
    expect(grade(q, "[1,3,5]")).toBe(true);
    expect(grade(q, "[0,1]")).toBe(false);
    expect(grade(q, "[0,0,1]")).toBe(false); // duplicates don't count twice
    expect(canSubmit(q, "")).toBe(false);
  });

  it("match_pairs needs every pair right, in any order", () => {
    const pairs = [["2/4", "1/2"], ["3/9", "1/3"]];
    const q: MatchPairsQuestion = { ...base, kind: "match_pairs", left: ["2/4", "3/9"], right: ["1/3", "1/2"], answer: JSON.stringify(pairs) };
    expect(grade(q, JSON.stringify([...pairs].reverse()))).toBe(true);
    expect(grade(q, JSON.stringify([["2/4", "1/3"], ["3/9", "1/2"]]))).toBe(false);
    expect(canSubmit(q, JSON.stringify([pairs[0]]))).toBe(false);
    expect(displayAnswer(q)).toBe("2/4 = 1/2 · 3/9 = 1/3");
  });

  it("true_false compares the choice", () => {
    const q: TrueFalseQuestion = { ...base, kind: "true_false", answer: "false" };
    expect(grade(q, "false")).toBe(true);
    expect(grade(q, "true")).toBe(false);
    expect(canSubmit(q, "")).toBe(false);
    expect(displayAnswer(q)).toBe("False");
  });
});
