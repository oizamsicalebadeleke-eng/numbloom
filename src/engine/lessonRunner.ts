import { grade } from "./grader";
import type { Question } from "./types";

/**
 * A question answered wrong goes to the back of the queue. After MAX_TRIES wrong answers it is
 * retired (it'll show up in mistakes review later) so nobody gets stuck in a loop.
 */
export const MAX_TRIES = 3;

export interface Attempt {
  questionId: string;
  templateId: string;
  skillId: string;
  seed: number;
  lean: number;
  given: string;
  correct: boolean;
  firstTry: boolean;
  msTaken: number;
}

interface QueueItem {
  question: Question;
  tries: number;
}

export interface LessonState {
  queue: QueueItem[];
  total: number;
  finished: number;
  attempts: Attempt[];
  phase: "answering" | "feedback" | "done";
  last: { correct: boolean; given: string } | null;
}

export function startLesson(questions: Question[]): LessonState {
  if (questions.length === 0) throw new Error("A lesson needs at least one question");
  return {
    queue: questions.map((question) => ({ question, tries: 0 })),
    total: questions.length,
    finished: 0,
    attempts: [],
    phase: "answering",
    last: null,
  };
}

export function currentQuestion(state: LessonState): Question | null {
  return state.queue[0]?.question ?? null;
}

export function submitAnswer(state: LessonState, given: string, msTaken: number): LessonState {
  if (state.phase !== "answering") return state;
  const [head, ...rest] = state.queue;
  const correct = grade(head.question, given);
  const attempt: Attempt = {
    questionId: head.question.id,
    templateId: head.question.templateId,
    skillId: head.question.skillId,
    seed: head.question.seed,
    lean: head.question.lean,
    given,
    correct,
    firstTry: head.tries === 0,
    msTaken,
  };
  return {
    ...state,
    queue: [{ ...head, tries: head.tries + 1 }, ...rest],
    attempts: [...state.attempts, attempt],
    phase: "feedback",
    last: { correct, given },
  };
}

export function advance(state: LessonState): LessonState {
  if (state.phase !== "feedback" || !state.last) return state;
  const [head, ...rest] = state.queue;
  const retire = state.last.correct || head.tries >= MAX_TRIES;
  const queue = retire ? rest : [...rest, head];
  const finished = state.finished + (retire ? 1 : 0);
  return { ...state, queue, finished, phase: queue.length === 0 ? "done" : "answering", last: null };
}

/** 0..1, counting a just-answered correct question so the bar moves on "Check", not "Continue". */
export function progress(state: LessonState): number {
  const pending = state.phase === "feedback" && state.last?.correct ? 1 : 0;
  return (state.finished + pending) / state.total;
}
