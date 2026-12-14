/**
 * Streaks and daily goals. Pure functions over "day keys" (YYYY-MM-DD in the learner's local time).
 *
 * Rules:
 * - A day counts once the learner finishes any lesson that day.
 * - The day rolls over at 3am, not midnight, so a late-night lesson still counts for "today".
 * - The streak survives until the end of today: if you practised yesterday, it's still alive (but at risk).
 * - A streak freeze covers one missed day. Freezes are used automatically, only when they can
 *   save the whole gap (two missed days and one freeze = streak lost, and the freeze is kept).
 * - Frozen days keep the chain unbroken but don't add to the count.
 * - Every 7 days of streak earns a freeze, holding at most MAX_FREEZES.
 */

export const DAY_ROLLOVER_HOUR = 3;
export const MAX_FREEZES = 2;
export const FREEZE_EVERY_DAYS = 7;
export const DAILY_GOALS = [
  { xp: 10, label: "Easy" },
  { xp: 20, label: "Steady" },
  { xp: 30, label: "Keen" },
  { xp: 50, label: "Mighty" },
] as const;

/** The learner's day for a moment in time, in their local time zone, rolling over at 3am. */
export function dayKey(at: Date): string {
  const shifted = new Date(at.getTime() - DAY_ROLLOVER_HOUR * 3600_000);
  const y = shifted.getFullYear();
  const m = String(shifted.getMonth() + 1).padStart(2, "0");
  const d = String(shifted.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Day arithmetic on keys, done in UTC so daylight-saving changes can't skip or repeat a day. */
export function addDays(day: string, n: number): string {
  const t = Date.parse(`${day}T00:00:00Z`) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export interface StreakHistory {
  /** Days with at least one finished lesson. */
  activeDays: Iterable<string>;
  /** Days covered by a streak freeze. */
  frozenDays: Iterable<string>;
  today: string;
}

export interface StreakState {
  count: number;
  activeToday: boolean;
  /** Alive, but nothing done yet today. */
  atRisk: boolean;
}

export function streakState({ activeDays, frozenDays, today }: StreakHistory): StreakState {
  const active = new Set(activeDays);
  const frozen = new Set(frozenDays);
  const activeToday = active.has(today);
  let count = 0;
  // Start from today if it counts already, otherwise from yesterday (today isn't over yet).
  for (let day = activeToday ? today : addDays(today, -1); active.has(day) || frozen.has(day); day = addDays(day, -1)) {
    if (active.has(day)) count++;
  }
  return { count, activeToday, atRisk: !activeToday && count > 0 };
}

/**
 * Which missed days (before today) should be frozen now. Empty if there's no gap, no earlier
 * streak, or not enough freezes to cover the whole gap.
 */
export function freezesToUse({ activeDays, frozenDays, today, freezesOwned }: StreakHistory & { freezesOwned: number }): string[] {
  const covered = new Set([...activeDays, ...frozenDays]);
  const before = [...covered].filter((d) => d < today).sort();
  const last = before.at(-1);
  if (!last) return [];
  const gap = daysBetween(last, today) - 1;
  if (gap <= 0 || gap > freezesOwned) return [];
  return Array.from({ length: gap }, (_, i) => addDays(last, i + 1));
}

/** Freezes earned by growing the streak from `before` to `after` days. */
export function freezesEarned(before: number, after: number, owned: number): number {
  const milestones = Math.floor(after / FREEZE_EVERY_DAYS) - Math.floor(before / FREEZE_EVERY_DAYS);
  return Math.max(0, Math.min(milestones, MAX_FREEZES - owned));
}

export type DayMark = "done" | "frozen" | "missed" | "today" | "future";

/** The 7 days ending today, for the little week strip. */
export function weekStrip({ activeDays, frozenDays, today }: StreakHistory): { day: string; mark: DayMark }[] {
  const active = new Set(activeDays);
  const frozen = new Set(frozenDays);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    const mark: DayMark = active.has(day) ? "done" : frozen.has(day) ? "frozen" : day === today ? "today" : "missed";
    return { day, mark };
  });
}

export function goalProgress(xpToday: number, goal: number) {
  return { xp: xpToday, goal, met: xpToday >= goal, fraction: Math.min(1, xpToday / goal) };
}

/** The longest run of consecutive practised-or-frozen days ever, counting only practised ones. */
export function longestStreak(activeDays: string[], frozenDays: string[]): number {
  const active = new Set(activeDays);
  const days = [...new Set([...activeDays, ...frozenDays])].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of days) {
    if (prev === null || daysBetween(prev, day) !== 1) run = 0;
    if (active.has(day)) run++;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}
