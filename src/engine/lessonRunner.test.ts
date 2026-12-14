import { describe, expect, it } from "vitest";
import { MAX_TRIES, advance, currentQuestion, progress, startLesson, submitAnswer } from "./lessonRunner";
import type { NumericQuestion } from "./types";

const q = (n: number): NumericQuestion => ({
  id: `q${n}`, templateId: "t", skillId: "s", seed: n, lean: 0, difficulty: 1,
  kind: "numeric", prompt: `q${n}`, answer: String(n), explain: "",
});

describe("lessonRunner", () => {
  it("finishes when every question is answered right", () => {
    let s = startLesson([q(1), q(2)]);
    s = advance(submitAnswer(s, "1", 100));
    expect(progress(s)).toBe(0.5);
    s = advance(submitAnswer(s, "2", 100));
    expect(s.phase).toBe("done");
    expect(s.attempts.every((a) => a.firstTry && a.correct)).toBe(true);
  });

  it("requeues a wrong answer at the end of the lesson (unlimited hearts)", () => {
    let s = startLesson([q(1), q(2), q(3)]);
    s = submitAnswer(s, "9", 100);
    expect(s.phase).toBe("feedback");
    expect(s.last?.correct).toBe(false);
    expect(progress(s)).toBe(0);
    s = advance(s);
    expect(s.queue.map((i) => i.question.id)).toEqual(["q2", "q3", "q1"]);
    s = advance(submitAnswer(s, "2", 1));
    s = advance(submitAnswer(s, "3", 1));
    s = submitAnswer(s, "1", 1);
    expect(s.attempts.at(-1)).toMatchObject({ questionId: "q1", correct: true, firstTry: false });
    s = advance(s);
    expect(s.phase).toBe("done");
  });

  it(`retires a question after ${MAX_TRIES} misses so no one gets stuck`, () => {
    let s = startLesson([q(1)]);
    for (let i = 0; i < MAX_TRIES; i++) {
      expect(currentQuestion(s)?.id).toBe("q1");
      s = advance(submitAnswer(s, "wrong", 1));
    }
    expect(s.phase).toBe("done");
    expect(s.attempts).toHaveLength(MAX_TRIES);
  });

  it("ignores submit during feedback and advance during answering", () => {
    const s0 = startLesson([q(1)]);
    expect(advance(s0)).toBe(s0);
    const s1 = submitAnswer(s0, "1", 1);
    expect(submitAnswer(s1, "1", 1)).toBe(s1);
  });
});
