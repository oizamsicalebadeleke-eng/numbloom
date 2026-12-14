import { roundLean } from "./generator";
import type { HistoryAttempt } from "./history";

/**
 * Adaptive difficulty. Each skill gets a lean from -1 (easier) to 1 (harder), from the learner's
 * recent first-try accuracy on it. The target is about 80% right first time: comfortably
 * winnable but still a stretch. The loop corrects itself: a harder lesson lowers accuracy,
 * which brings the lean back down.
 */
export const TARGET_ACCURACY = 0.8;
/** Accuracy this far above/below the target gives a full lean of ±1. */
const SPREAD = 0.15;
/** Recent first-try answers per skill that count. */
export const LEAN_WINDOW = 20;
/** Below this many answers there's not enough evidence: no lean. */
export const LEAN_MIN_ANSWERS = 6;

export function skillLean(history: HistoryAttempt[], skillId: string): number {
  const recent = history.filter((a) => a.skillId === skillId && a.firstTry).slice(-LEAN_WINDOW);
  if (recent.length < LEAN_MIN_ANSWERS) return 0;
  const accuracy = recent.filter((a) => a.correct).length / recent.length;
  return roundLean((accuracy - TARGET_ACCURACY) / SPREAD);
}

export type LeanLabel = "gentle" | "stretch" | null;

/** What to tell the learner: only worth saying when the lean is noticeable. */
export function leanLabel(lean: number): LeanLabel {
  if (lean <= -0.34) return "gentle";
  if (lean >= 0.34) return "stretch";
  return null;
}
