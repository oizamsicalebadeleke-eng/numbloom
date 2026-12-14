import { describe, expect, it } from "vitest";
import { canSubmit, grade, numbersEqual, parseNumber } from "./grader";
import type { MultipleChoiceQuestion, NumericQuestion } from "./types";

const base = { id: "t#1", templateId: "t", skillId: "s", seed: 1, difficulty: 1, prompt: "", explain: "" };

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
