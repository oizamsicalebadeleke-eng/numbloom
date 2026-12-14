/**
 * Achievements: milestones computed from what the learner has done. Each one is a threshold on a
 * stat, so progress towards it can be shown ("7 / 10").
 */

export interface Stats {
  lessons: number;
  perfectLessons: number;
  totalXp: number;
  longestStreak: number;
  speedRounds: number;
  reviews: number;
  mistakesFixed: number;
  unitsCompleted: number;
  checkpointsPassed: number;
  promotions: number;
  leagueWins: number;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  stat: keyof Stats;
  goal: number;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-sprout", title: "First Sprout", description: "Finish your first lesson", icon: "🌱", stat: "lessons", goal: 1 },
  { id: "green-thumb", title: "Green Thumb", description: "Finish 25 lessons", icon: "🧤", stat: "lessons", goal: 25 },
  { id: "clean-sweep", title: "Clean Sweep", description: "Get every answer right first time in a lesson", icon: "✨", stat: "perfectLessons", goal: 1 },
  { id: "spotless", title: "Spotless", description: "Have 10 perfect lessons", icon: "💎", stat: "perfectLessons", goal: 10 },
  { id: "taking-root", title: "Taking Root", description: "Reach a 3-day streak", icon: "🌻", stat: "longestStreak", goal: 3 },
  { id: "week-in-bloom", title: "Week in Bloom", description: "Reach a 7-day streak", icon: "🌼", stat: "longestStreak", goal: 7 },
  { id: "evergreen", title: "Evergreen", description: "Reach a 30-day streak", icon: "🌲", stat: "longestStreak", goal: 30 },
  { id: "hundred-club", title: "Hundred Club", description: "Earn 100 XP", icon: "☀️", stat: "totalXp", goal: 100 },
  { id: "thousand-petals", title: "Thousand Petals", description: "Earn 1,000 XP", icon: "🏵️", stat: "totalXp", goal: 1000 },
  { id: "quick-draw", title: "Quick Draw", description: "Finish a speed round", icon: "⚡", stat: "speedRounds", goal: 1 },
  { id: "gardener", title: "Gardener", description: "Finish 5 reviews", icon: "💧", stat: "reviews", goal: 5 },
  { id: "comeback", title: "Comeback", description: "Fix 10 mistakes", icon: "🩹", stat: "mistakesFixed", goal: 10 },
  { id: "unit-done", title: "Full Bed", description: "Complete a unit", icon: "🪴", stat: "unitsCompleted", goal: 1 },
  { id: "trophy", title: "Trophy Case", description: "Pass a unit checkpoint", icon: "🏆", stat: "checkpointsPassed", goal: 1 },
  { id: "moving-up", title: "Moving Up", description: "Get promoted to a new league", icon: "🚀", stat: "promotions", goal: 1 },
  { id: "top-of-the-bunch", title: "Top of the Bunch", description: "Finish a league week in 1st place", icon: "🥇", stat: "leagueWins", goal: 1 },
];

export const isEarned = (a: Achievement, stats: Stats) => stats[a.stat] >= a.goal;

/** Achievements the stats earn that aren't recorded yet, in list order. */
export function newlyEarned(stats: Stats, unlocked: Record<string, string>): Achievement[] {
  return ACHIEVEMENTS.filter((a) => !unlocked[a.id] && isEarned(a, stats));
}

export const progressTowards = (a: Achievement, stats: Stats) => Math.min(1, stats[a.stat] / a.goal);
