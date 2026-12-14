import { create } from "zustand";
import { initialAnswer } from "../engine/grader";
import { advance, currentQuestion, submitAnswer, startLesson, type LessonState } from "../engine/lessonRunner";
import type { LessonKind, LessonPlan } from "../lessonPlans";

/** The live lesson. Thin wrapper: all rules live in engine/lessonRunner. */
interface SessionStore {
  lessonId: string | null;
  kind: LessonKind;
  title: string;
  lesson: LessonState | null;
  /** Seconds per question for speed rounds; null = untimed. */
  timeLimitSec: number | null;
  answer: string;
  startedAt: number;
  questionShownAt: number;
  start: (plan: LessonPlan) => void;
  setAnswer: (answer: string) => void;
  check: () => void;
  next: () => void;
  end: () => void;
}

export const useSession = create<SessionStore>((set, get) => ({
  lessonId: null,
  kind: "path",
  title: "",
  lesson: null,
  timeLimitSec: null,
  answer: "",
  startedAt: 0,
  questionShownAt: 0,

  start: (plan) => {
    const t = performance.now();
    set({
      lessonId: plan.id,
      kind: plan.kind,
      title: plan.title,
      lesson: startLesson(plan.questions),
      timeLimitSec: plan.timeLimitSec,
      answer: initialAnswer(plan.questions[0]),
      startedAt: t,
      questionShownAt: t,
    });
  },

  setAnswer: (answer) => {
    if (get().lesson?.phase === "answering") set({ answer });
  },

  check: () => {
    const { lesson, answer, questionShownAt } = get();
    if (!lesson) return;
    set({ lesson: submitAnswer(lesson, answer, performance.now() - questionShownAt) });
  },

  next: () => {
    const { lesson } = get();
    if (!lesson) return;
    const next = advance(lesson);
    const q = currentQuestion(next);
    set({ lesson: next, answer: q ? initialAnswer(q) : "", questionShownAt: performance.now() });
  },

  end: () => set({ lessonId: null, lesson: null, answer: "" }),
}));
