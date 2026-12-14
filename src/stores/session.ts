import { create } from "zustand";
import { templatesById, findLesson } from "../content";
import { buildLesson } from "../engine/generator";
import { advance, submitAnswer, startLesson, type LessonState } from "../engine/lessonRunner";
import { newSeed } from "../engine/rng";

/** The live lesson. Thin wrapper: all rules live in engine/lessonRunner. */
interface SessionStore {
  lessonId: string | null;
  lesson: LessonState | null;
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
  answer: "",
  startedAt: 0,
  questionShownAt: 0,

  start: (lessonId, seed = newSeed()) => {
    const found = findLesson(lessonId);
    if (!found) throw new Error(`Unknown lesson ${lessonId}`);
    const questions = buildLesson(found.lesson, templatesById, seed);
    const t = performance.now();
    set({ lessonId, lesson: startLesson(questions), answer: "", startedAt: t, questionShownAt: t });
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
    set({ lesson: advance(lesson), answer: "", questionShownAt: performance.now() });
  },

  end: () => set({ lessonId: null, lesson: null, answer: "" }),
}));
