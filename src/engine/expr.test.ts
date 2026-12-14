import { describe, expect, it } from "vitest";
import { evaluate, interpolate } from "./expr";

describe("evaluate", () => {
  it("respects precedence and parentheses", () => {
    expect(evaluate("2 + 3 * 4", {})).toBe(14);
    expect(evaluate("(2 + 3) * 4", {})).toBe(20);
    expect(evaluate("-a + 10 % 3", { a: 4 })).toBe(-3);
  });
  it("handles comparisons and logic as 1/0", () => {
    expect(evaluate("a + b <= 10 && a > 0", { a: 3, b: 7 })).toBe(1);
    expect(evaluate("a == 2 || !b", { a: 1, b: 0 })).toBe(1);
  });
  it("supports whitelisted functions only", () => {
    expect(evaluate("max(a, b) - min(a, b)", { a: 3, b: 9 })).toBe(6);
    expect(() => evaluate("constructor(1)", {})).toThrow(/Unknown function/);
  });
  it("rejects unknown variables and junk", () => {
    expect(() => evaluate("x + 1", {})).toThrow(/Unknown variable/);
    expect(() => evaluate("toString", {})).toThrow(/Unknown variable/);
    expect(() => evaluate("1 +", {})).toThrow();
    expect(() => evaluate("a.b", { a: 1 })).toThrow();
  });
  it("interpolates placeholders", () => {
    expect(interpolate("{a} + {b} = {a + b}", { a: 2, b: 5 })).toBe("2 + 5 = 7");
    expect(interpolate("{a / b}", { a: 1, b: 3 })).toBe("0.3333");
  });
});
