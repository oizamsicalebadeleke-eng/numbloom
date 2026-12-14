import { create } from "zustand";
import { templatesById, findLesson } from "../content";
import { buildLesson } from "../engine/generator";
import { initialAnswer } from "../engine/grader";
import { advance, currentQuestion, submitAnswer, startLesson, type LessonState } from "../engine/lessonRunner";
import { newSeed } from "../engine/rng";

/** The live lesson. Thin wrapper: all rules live in engine/lessonRunner. */
interface SessionStore {
  lessonId: string | null;
  lesson: LessonState | null;
  /** Seconds per question for speed rounds; null = untimed. */
  timeLimitSec: number | null;
  answer: string;
  startedAt: number;
  questionShownAt: number;
  start: (lessonId: string, seed?: number) => void;
  setAnswer: (answer: string) => void;
  check: () => void;
  next: () => void;
  end: () => void;
}

export const useSession = create<SessionStore>((set, get) => ({
  lessonId: null,
  lesson: null,
  timeLimitSec: null,
  answer: "",
  startedAt: 0,
  questionShownAt: 0,

  start: (lessonId, seed = newSeed()) => {
    const found = findLesson(lessonId);
    if (!found) throw new Error(`Unknown lesson ${lessonId}`);
    const questions = buildLesson(found.lesson, templatesById, seed);
    const t = performance.now();
    const lesson = startLesson(questions);
    set({
      lessonId,
      lesson,
      timeLimitSec: found.lesson.timeLimitSec ?? null,
      answer: initialAnswer(questions[0]),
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
