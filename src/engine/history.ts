import { questionId } from "./generator";
import type { Attempt } from "./lessonRunner";

/** One saved answer, with the lesson it belongs to. Oldest first when it comes from the repo. */
export interface HistoryAttempt extends Omit<Attempt, "questionId" | "given"> {
  completionId: string;
  completedAt: string;
}

export interface Mistake {
  /** templateId#seed(~lean): enough to regenerate the exact question. */
  key: string;
  templateId: string;
  skillId: string;
  seed: number;
  lean: number;
  lastMissedAt: string;
}

const keyOf = (a: Pick<HistoryAttempt, "templateId" | "seed" | "lean">) => questionId(a.templateId, a.seed, a.lean);

/** Split history into lessons, keeping order. */
export function byCompletion(history: HistoryAttempt[]): HistoryAttempt[][] {
  const groups: HistoryAttempt[][] = [];
  for (const a of history) {
    const last = groups.at(-1);
    if (last && last[0].completionId === a.completionId) last.push(a);
    else groups.push([a]);
  }
  return groups;
}

/**
 * Questions still waiting to be fixed, most recent first.
 * A question becomes a mistake when it's answered wrong (even if a retry got it right), and is
 * fixed when a LATER lesson gets it right on the first try.
 */
export function outstandingMistakes(history: HistoryAttempt[]): Mistake[] {
  return mistakeLedger(history).open;
}

/** Open mistakes (most recent first) and how many have ever been fixed. */
export function mistakeLedger(history: HistoryAttempt[]): { open: Mistake[]; fixed: number } {
  const open = new Map<string, Mistake>();
  let fixed = 0;
  for (const lesson of byCompletion(history)) {
    const missed = new Set<string>();
    const firstTryRight = new Set<string>();
    for (const a of lesson) {
      if (!a.correct) missed.add(keyOf(a));
      else if (a.firstTry) firstTryRight.add(keyOf(a));
    }
    for (const a of lesson) {
      const key = keyOf(a);
      if (missed.has(key)) {
        open.delete(key); // re-insert so Map order tracks the latest miss
        open.set(key, { key, templateId: a.templateId, skillId: a.skillId, seed: a.seed, lean: a.lean, lastMissedAt: a.completedAt });
      } else if (firstTryRight.has(key) && open.delete(key)) {
        fixed++;
      }
    }
  }
  return { open: [...open.values()].reverse(), fixed };
}
