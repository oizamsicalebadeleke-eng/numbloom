import { createRng, hashSeed, randInt, shuffle } from "./rng";
import { DAY_ROLLOVER_HOUR, addDays, dayKey } from "./streak";

/**
 * Weekly leagues against local bots. Nothing goes over the network: the 19 rivals are generated
 * from (profile, week, tier), and their XP is a pure function of the clock, so the board looks
 * alive without storing anything.
 *
 * Rules:
 * - A league week runs Monday to Monday, changing over at 3am local like days do.
 * - You join a week by earning XP in it. A week you sit out changes nothing.
 * - Top 5 move up a tier, bottom 5 move down. Nobody drops out of the first tier or rises past the last.
 * - Ties go to the learner.
 */

export const TIERS = [
  { id: "seed", name: "Seed League", icon: "🌰", color: "#a16207" },
  { id: "sprout", name: "Sprout League", icon: "🌱", color: "#16a34a" },
  { id: "bud", name: "Bud League", icon: "🌷", color: "#db2777" },
  { id: "bloom", name: "Bloom League", icon: "🌼", color: "#ca8a04" },
  { id: "blossom", name: "Blossom League", icon: "🌸", color: "#e11d48" },
  { id: "grove", name: "Grove League", icon: "🌳", color: "#0f766e" },
] as const;
export const TOP_TIER = TIERS.length - 1;
export const BRACKET_SIZE = 20;
export const PROMOTE = 5;
export const DEMOTE = 5;

/** Each tier up, rivals earn this much more. */
const TIER_GROWTH = 1.45;

const NAMES = [
  "Maple", "Juniper", "Ollie", "Priya", "Kofi", "Hana", "Mateo", "Zara", "Ines", "Tomasz", "Amara", "Leo",
  "Noor", "Felix", "Yuki", "Sol", "Ada", "Ravi", "Elif", "Bram", "Lumi", "Kai", "Nia", "Otto", "Rosa",
  "Idris", "Mei", "Finn", "Asha", "Cyrus", "Wren", "Tariq", "Lena", "Dov", "Isla", "Arjun", "Skye", "Malik",
  "Clem", "Freya", "Omar", "Tess",
];
const AVATARS = ["🦊", "🐢", "🦉", "🐝", "🐞", "🦔", "🐸", "🐙", "🦋", "🐼", "🐨", "🦁", "🐧", "🐳", "🦜", "🐌"];

export interface Bot {
  id: string;
  name: string;
  avatar: string;
  /** XP on each day of the week, Monday first. */
  daily: number[];
  /** XP per lesson, so the bot's total grows in believable steps. */
  lessonXp: number;
}

export interface Standing {
  id: string;
  name: string;
  avatar: string;
  xp: number;
  rank: number;
  isLearner: boolean;
  zone: "promote" | "demote" | null;
}

export type WeekOutcome = "promoted" | "stayed" | "demoted";

/** Monday of the league week containing this day key. */
export function weekOf(day: string): string {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(day, -((dow + 6) % 7));
}

export const weekDays = (week: string) => Array.from({ length: 7 }, (_, i) => addDays(week, i));

/** The moment this league week ends: next Monday at the 3am rollover, local time. */
export function weekEndsAt(week: string): Date {
  const [y, m, d] = addDays(week, 7).split("-").map(Number);
  return new Date(y, m - 1, d, DAY_ROLLOVER_HOUR);
}

export function makeBots(profileId: string, week: string, tier: number): Bot[] {
  const rng = createRng(hashSeed(`${profileId}|${week}|${tier}`));
  const names = shuffle(rng, NAMES);
  const scale = TIER_GROWTH ** tier;
  return Array.from({ length: BRACKET_SIZE - 1 }, (_, i) => {
    // A long tail: most rivals are casual, a few grind. Roughly 10-230 XP a week in the first tier,
    // so a lesson a day usually wins promotion there and the higher tiers ask for more.
    const weekly = Math.round(scale * (10 + 220 * rng() ** 2.2));
    const activeCount = Math.min(7, Math.max(1, Math.round(1 + (weekly / scale / 230) * 6 * (0.6 + rng() * 0.6))));
    const activeDays = new Set(shuffle(rng, [0, 1, 2, 3, 4, 5, 6]).slice(0, activeCount));
    const lessonXp = randInt(rng, 12, 21);
    const weights = Array.from({ length: 7 }, (_, d) => (activeDays.has(d) ? 0.5 + rng() : 0));
    const total = weights.reduce((a, b) => a + b, 0);
    return {
      id: `bot-${i}`,
      name: names[i % names.length],
      avatar: AVATARS[randInt(rng, 0, AVATARS.length - 1)],
      daily: weights.map((w) => Math.round((weekly * w) / total)),
      lessonXp,
    };
  });
}

/** How much of today's XP a bot has earned by now: they play between 8am and 10pm, a lesson at a time. */
function dayFraction(now: Date): number {
  const shifted = new Date(now.getTime() - DAY_ROLLOVER_HOUR * 3600_000);
  const hours = shifted.getHours() + shifted.getMinutes() / 60; // hours since the 3am rollover
  return Math.min(1, Math.max(0, (hours - 5) / 14));
}

export function botXp(bot: Bot, week: string, now: Date): number {
  const today = dayKey(now);
  return weekDays(week).reduce((sum, day, i) => {
    if (day < today) return sum + bot.daily[i];
    if (day > today) return sum;
    const partial = bot.daily[i] * dayFraction(now);
    return sum + Math.min(bot.daily[i], Math.floor(partial / bot.lessonXp) * bot.lessonXp);
  }, 0);
}

export function learnerWeekXp(xpByDay: Record<string, number>, week: string): number {
  return weekDays(week).reduce((n, d) => n + (xpByDay[d] ?? 0), 0);
}

/** The board at a moment in time. Pass `now` past the week's end for final standings. */
export function standings(
  bots: Bot[],
  learner: { name: string; xp: number },
  week: string,
  tier: number,
  now: Date,
): Standing[] {
  const rows = [
    { id: "you", name: learner.name, avatar: "🪴", xp: learner.xp, isLearner: true },
    ...bots.map((b) => ({ id: b.id, name: b.name, avatar: b.avatar, xp: botXp(b, week, now), isLearner: false })),
  ].sort((a, b) => b.xp - a.xp || Number(b.isLearner) - Number(a.isLearner));
  return rows.map((r, i) => ({
    ...r,
    rank: i + 1,
    zone: i < PROMOTE && tier < TOP_TIER ? "promote" : i >= BRACKET_SIZE - DEMOTE && tier > 0 ? "demote" : null,
  }));
}

export function outcomeFor(rank: number, tier: number): { outcome: WeekOutcome; tier: number } {
  if (rank <= PROMOTE && tier < TOP_TIER) return { outcome: "promoted", tier: tier + 1 };
  if (rank > BRACKET_SIZE - DEMOTE && tier > 0) return { outcome: "demoted", tier: tier - 1 };
  return { outcome: "stayed", tier };
}

export interface LeagueWeek {
  week: string;
  tier: number;
  rank: number;
  xp: number;
  outcome: WeekOutcome;
}

/** The tier you're in now: where the last finished week sent you. */
export function currentTier(weeks: LeagueWeek[]): number {
  const last = [...weeks].sort((a, b) => a.week.localeCompare(b.week)).at(-1);
  return last ? outcomeFor(last.rank, last.tier).tier : 0;
}

/**
 * Finish every past week you played in that hasn't been settled yet, in order.
 * Returns the new rows; each week's tier follows from the one before.
 */
export function settleWeeks(
  profileId: string,
  name: string,
  xpByDay: Record<string, number>,
  settled: LeagueWeek[],
  today: string,
): LeagueWeek[] {
  const done = new Set(settled.map((w) => w.week));
  const thisWeek = weekOf(today);
  const pending = [...new Set(Object.keys(xpByDay).filter((d) => xpByDay[d] > 0).map(weekOf))]
    .filter((w) => w < thisWeek && !done.has(w))
    .sort();
  const all = [...settled];
  const added: LeagueWeek[] = [];
  for (const week of pending) {
    const tier = currentTier(all.filter((w) => w.week < week));
    const xp = learnerWeekXp(xpByDay, week);
    const final = standings(makeBots(profileId, week, tier), { name, xp }, week, tier, weekEndsAt(week));
    const rank = final.find((s) => s.isLearner)!.rank;
    const row = { week, tier, rank, xp, outcome: outcomeFor(rank, tier).outcome };
    all.push(row);
    added.push(row);
  }
  return added;
}
