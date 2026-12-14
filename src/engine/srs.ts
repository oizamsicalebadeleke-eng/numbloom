import { Rating, createEmptyCard, fsrs, generatorParameters, type Card, type Grade } from "ts-fsrs";
import { byCompletion, type HistoryAttempt } from "./history";
import { dayKey } from "./streak";

/**
 * Spaced repetition per SKILL (not per question: questions are generated fresh each time).
 * Every lesson that touches a skill counts as a review of it, rated by how it went.
 * FSRS then says when the skill next needs "watering".
 */
export type SkillCard = Card;

const scheduler = fsrs(
  generatorParameters({
    // Day-sized intervals only: a skill is never "due again in 10 minutes" after a lesson.
    enable_short_term: false,
    learning_steps: [],
    relearning_steps: [],
    // Deterministic, so tests and replays agree.
    enable_fuzz: false,
    // Kids' math: nothing should go unpractised for more than half a year.
    maximum_interval: 180,
  }),
);

interface Answer {
  correct: boolean;
  firstTry: boolean;
  msTaken: number;
}

/** A fast, flawless lesson is Easy; 85%+ Good; 60%+ Hard; anything less is Again. */
export const EASY_MAX_AVG_MS = 6000;

export function ratingFor(answers: Answer[]): Grade {
  const first = answers.filter((a) => a.firstTry);
  if (first.length === 0) return Rating.Good;
  const accuracy = first.filter((a) => a.correct).length / first.length;
  const avgMs = first.reduce((n, a) => n + a.msTaken, 0) / first.length;
  if (accuracy < 0.6) return Rating.Again;
  if (accuracy < 0.85) return Rating.Hard;
  if (accuracy === 1 && avgMs <= EASY_MAX_AVG_MS) return Rating.Easy;
  return Rating.Good;
}

export function reviewCard(card: SkillCard | undefined, rating: Grade, at: Date): SkillCard {
  return scheduler.next(card ?? createEmptyCard(at), at, rating).card;
}

/** Review every skill a lesson touched. Returns only the changed cards. */
export function reviewSkills(
  cards: Record<string, SkillCard>,
  answers: (Answer & { skillId: string })[],
  at: Date,
): Record<string, SkillCard> {
  const bySkill = new Map<string, Answer[]>();
  for (const a of answers) bySkill.set(a.skillId, [...(bySkill.get(a.skillId) ?? []), a]);
  const out: Record<string, SkillCard> = {};
  for (const [skillId, list] of bySkill) out[skillId] = reviewCard(cards[skillId], ratingFor(list), at);
  return out;
}

/** Rebuild cards from saved history: for saves from before cards were stored. */
export function replayCards(history: HistoryAttempt[]): Record<string, SkillCard> {
  let cards: Record<string, SkillCard> = {};
  for (const lesson of byCompletion(history)) {
    cards = { ...cards, ...reviewSkills(cards, lesson, new Date(lesson[0].completedAt)) };
  }
  return cards;
}

/** Due on or before the learner's today (same 3am day boundary as streaks). */
export const isDue = (card: SkillCard, today: string) => dayKey(card.due) <= today;

/**
 * Which skills a review lesson should cover: the most overdue first. When nothing is due yet,
 * the ones closest to due, so "practice anyway" still targets what's fading soonest.
 */
export function pickReviewSkills(cards: Record<string, SkillCard>, max = 3): string[] {
  return Object.entries(cards)
    .sort(([, a], [, b]) => a.due.getTime() - b.due.getTime())
    .slice(0, max)
    .map(([id]) => id);
}

export const serializeCard = (card: SkillCard) => JSON.stringify(card);

export function parseCard(json: string): SkillCard {
  const raw = JSON.parse(json);
  return { ...raw, due: new Date(raw.due), last_review: raw.last_review ? new Date(raw.last_review) : undefined };
}
