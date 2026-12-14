import { useMemo } from "react";
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { repo, type Profile } from "../data";
import { HISTORY_LIMIT, type CompletionInput, type CompletionSummary } from "../data/repo";
import { computeStats, doneLessons, leagueBoard } from "../derived";
import { ACHIEVEMENTS, newlyEarned, type Achievement } from "../engine/achievements";
import { settleWeeks, type LeagueWeek } from "../engine/league";
import { checkpointPassed, checkpointUnit } from "../engine/practice";
import { skillLean } from "../engine/adaptive";
import { outstandingMistakes, type HistoryAttempt } from "../engine/history";
import { isDue, replayCards, reviewSkills, type SkillCard } from "../engine/srs";
import {
  MAX_FREEZES,
  dayKey,
  freezesEarned,
  freezesToUse,
  goalProgress,
  streakState,
  weekStrip,
  type StreakHistory,
} from "../engine/streak";

/** What a finished lesson changed, for the summary screen. */
export interface LessonOutcome {
  streak: number;
  /** First lesson today: the streak went up (or started). */
  streakExtended: boolean;
  xpToday: number;
  goal: number;
  /** This lesson pushed today's XP over the goal. */
  goalJustMet: boolean;
  freezesEarned: number;
  /** Earlier mistakes this lesson got right first time. */
  mistakesFixed: number;
  /** Achievements this lesson unlocked. */
  achievements: Achievement[];
  /** This week's league rank before and after the lesson. */
  league: { before: number; after: number; tier: number };
  /** Set when the lesson was a unit checkpoint. */
  checkpoint: { unitId: string; passed: boolean; accuracy: number } | null;
}

interface ProfileStore {
  profile: Profile | null;
  /** Path lessons done: finished, or skipped by testing out of their unit. Also practice lesson ids. */
  completed: Set<string>;
  completions: CompletionSummary[];
  leagueWeeks: LeagueWeek[];
  /** Achievement id → unlocked at. */
  achievements: Record<string, string>;
  /** The most recently settled league week, until the learner dismisses the notice. */
  leagueNotice: LeagueWeek | null;
  xpByDay: Record<string, number>;
  frozenDays: string[];
  /** Recent answers, oldest first: drives mistakes review and adaptive difficulty. */
  history: HistoryAttempt[];
  /** Spaced-repetition card per practised skill. */
  cards: Record<string, SkillCard>;
  today: string;
  /** Freezes spent automatically at the last load, so the path can say so. Cleared once shown. */
  freezesJustUsed: number;
  error: string | null;
  load: () => Promise<void>;
  recordLesson: (input: Omit<CompletionInput, "day">) => Promise<LessonOutcome | null>;
  setDailyGoal: (xp: number) => Promise<void>;
  dismissFreezeNotice: () => void;
  dismissLeagueNotice: () => void;
}

const history = (s: Pick<ProfileStore, "xpByDay" | "frozenDays" | "today">): StreakHistory => ({
  activeDays: Object.keys(s.xpByDay),
  frozenDays: s.frozenDays,
  today: s.today,
});

export const useProfile = create<ProfileStore>((set, get) => ({
  profile: null,
  completed: new Set(),
  completions: [],
  leagueWeeks: [],
  achievements: {},
  leagueNotice: null,
  xpByDay: {},
  frozenDays: [],
  history: [],
  cards: {},
  today: dayKey(new Date()),
  freezesJustUsed: 0,
  error: null,

  load: async () => {
    try {
      const today = dayKey(new Date());
      let profile = await repo.loadProfile();
      const [completions, xpByDay] = await Promise.all([repo.completions(profile.id), repo.xpByDay(profile.id)]);
      let frozenDays = await repo.frozenDays(profile.id);

      // Missed a day or two? Spend freezes now, if they can save the streak.
      const toFreeze = freezesToUse({ activeDays: Object.keys(xpByDay), frozenDays, today, freezesOwned: profile.freezesOwned });
      let used = 0;
      if (toFreeze.length) {
        used = await repo.useFreezes(profile.id, toFreeze);
        [profile, frozenDays] = await Promise.all([repo.loadProfile(), repo.frozenDays(profile.id)]);
      }

      const history = await repo.recentHistory(profile.id, HISTORY_LIMIT);
      let cards = await repo.skillCards(profile.id);
      // Saves from before spaced review (or a failed card write): rebuild missing cards from history.
      const replayed = replayCards(history);
      const missing = Object.fromEntries(Object.entries(replayed).filter(([id]) => !cards[id]));
      if (Object.keys(missing).length) {
        await repo.saveSkillCards(profile.id, missing);
        cards = { ...cards, ...missing };
      }

      // League weeks that finished since last time: settle them (in order) and remember the latest.
      let leagueWeeks = await repo.leagueWeeks(profile.id);
      const settled = settleWeeks(profile.id, "You", xpByDay, leagueWeeks, today);
      if (settled.length) {
        await repo.saveLeagueWeeks(profile.id, settled);
        leagueWeeks = [...leagueWeeks, ...settled];
      }

      // Achievements: anything the record now earns gets unlocked (once; the repo keeps the first date).
      let achievements = await repo.achievements(profile.id);
      const stats = computeStats({ completions, xpByDay, frozenDays, history, leagueWeeks, totalXp: profile.totalXp });
      const earned = newlyEarned(stats, achievements);
      if (earned.length) {
        const at = new Date().toISOString();
        await repo.unlockAchievements(profile.id, earned.map((a) => a.id), at);
        achievements = { ...achievements, ...Object.fromEntries(earned.map((a) => [a.id, at])) };
      }

      set((s) => ({
        profile,
        completed: doneLessons(completions),
        completions,
        leagueWeeks,
        achievements,
        leagueNotice: settled.at(-1) ?? s.leagueNotice,
        xpByDay,
        frozenDays,
        history,
        cards,
        today,
        freezesJustUsed: s.freezesJustUsed + used,
        error: null,
      }));
    } catch (e) {
      set({ error: `Couldn't load your progress: ${String(e)}` });
    }
  },

  recordLesson: async (input) => {
    const { profile } = get();
    if (!profile) return null;
    try {
      const before = get();
      const streakBefore = streakState(history(before));
      const xpBefore = before.xpByDay[before.today] ?? 0;
      const mistakesBefore = outstandingMistakes(before.history).map((m) => m.key);
      const achievementsBefore = before.achievements;
      const board = (st: ProfileStore) =>
        leagueBoard({ profileId: profile.id, name: "You", xpByDay: st.xpByDay, leagueWeeks: st.leagueWeeks, today: st.today, now: new Date() });
      const rankBefore = board(before).you.rank;

      const at = new Date();
      await repo.saveCompletion(profile.id, { ...input, day: dayKey(at) });
      // Completion first (it's what XP and streaks need); the review schedule follows it.
      await repo.saveSkillCards(profile.id, reviewSkills(before.cards, input.attempts, at));
      await get().load();

      const after = get();
      const streakAfter = streakState(history(after));
      const earned = freezesEarned(streakBefore.count, streakAfter.count, after.profile!.freezesOwned);
      if (earned > 0) {
        await repo.addFreezes(profile.id, earned, MAX_FREEZES);
        await get().load();
      }

      const open = new Set(outstandingMistakes(after.history).map((m) => m.key));
      const unitId = checkpointUnit(input.lessonId);
      const xpToday = after.xpByDay[after.today] ?? 0;
      const goal = after.profile!.dailyGoalXp;
      return {
        streak: streakAfter.count,
        streakExtended: !streakBefore.activeToday,
        xpToday,
        goal,
        goalJustMet: xpBefore < goal && xpToday >= goal,
        freezesEarned: earned,
        mistakesFixed: mistakesBefore.filter((k) => !open.has(k)).length,
        achievements: ACHIEVEMENTS.filter((a) => after.achievements[a.id] && !achievementsBefore[a.id]),
        league: { before: rankBefore, after: board(get()).you.rank, tier: board(get()).tier },
        checkpoint: unitId ? { unitId, passed: checkpointPassed(input.score.accuracy), accuracy: input.score.accuracy } : null,
      };
    } catch (e) {
      set({ error: `Couldn't save that lesson: ${String(e)}` });
      return null;
    }
  },

  setDailyGoal: async (xp) => {
    const { profile } = get();
    if (!profile) return;
    await repo.setDailyGoal(profile.id, xp);
    set({ profile: { ...profile, dailyGoalXp: xp } });
  },

  dismissFreezeNotice: () => set({ freezesJustUsed: 0 }),
  dismissLeagueNotice: () => set({ leagueNotice: null }),
}));

/**
 * Streak, week strip and daily goal, derived from the store. Memoised on the raw slices:
 * returning fresh objects straight from a Zustand selector would re-render forever.
 */
export function useProgress() {
  const { xpByDay, frozenDays, today, profile } = useProfile(
    useShallow((s) => ({ xpByDay: s.xpByDay, frozenDays: s.frozenDays, today: s.today, profile: s.profile })),
  );
  return useMemo(() => {
    const h = history({ xpByDay, frozenDays, today });
    return {
      streak: streakState(h),
      week: weekStrip(h),
      goal: goalProgress(xpByDay[today] ?? 0, profile?.dailyGoalXp ?? 20),
      freezesOwned: profile?.freezesOwned ?? 0,
    };
  }, [xpByDay, frozenDays, today, profile]);
}

/** Spaced review, mistakes and adaptive levels, derived from history and cards. */
export function usePractice() {
  const { history, cards, today } = useProfile(useShallow((s) => ({ history: s.history, cards: s.cards, today: s.today })));
  return useMemo(() => {
    const dueSkills = Object.entries(cards)
      .filter(([, c]) => isDue(c, today))
      .map(([id]) => id);
    return {
      dueSkills: new Set(dueSkills),
      practisedSkills: Object.keys(cards).length,
      mistakes: outstandingMistakes(history),
      leanFor: (skillId: string) => skillLean(history, skillId),
    };
  }, [history, cards, today]);
}

/** This week's league board. Pass a ticking `now` to keep the rivals' XP moving. */
export function useLeague(now: Date) {
  const { profile, xpByDay, leagueWeeks, today } = useProfile(
    useShallow((s) => ({ profile: s.profile, xpByDay: s.xpByDay, leagueWeeks: s.leagueWeeks, today: s.today })),
  );
  return useMemo(
    () => leagueBoard({ profileId: profile?.id ?? "none", name: "You", xpByDay, leagueWeeks, today, now }),
    [profile?.id, xpByDay, leagueWeeks, today, now],
  );
}

/** Stats for achievements, plus what's unlocked. */
export function useAchievements() {
  const { profile, completions, xpByDay, frozenDays, history, leagueWeeks, achievements } = useProfile(
    useShallow((s) => ({
      profile: s.profile, completions: s.completions, xpByDay: s.xpByDay, frozenDays: s.frozenDays,
      history: s.history, leagueWeeks: s.leagueWeeks, achievements: s.achievements,
    })),
  );
  return useMemo(
    () => ({
      stats: computeStats({ completions, xpByDay, frozenDays, history, leagueWeeks, totalXp: profile?.totalXp ?? 0 }),
      unlocked: achievements,
    }),
    [profile, completions, xpByDay, frozenDays, history, leagueWeeks, achievements],
  );
}
