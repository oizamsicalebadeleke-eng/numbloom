import { useMemo } from "react";
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { repo, type Profile } from "../data";
import type { CompletionInput } from "../data/repo";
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
}

interface ProfileStore {
  profile: Profile | null;
  completed: Set<string>;
  xpByDay: Record<string, number>;
  frozenDays: string[];
  today: string;
  /** Freezes spent automatically at the last load, so the path can say so. Cleared once shown. */
  freezesJustUsed: number;
  error: string | null;
  load: () => Promise<void>;
  recordLesson: (input: Omit<CompletionInput, "day">) => Promise<LessonOutcome | null>;
  setDailyGoal: (xp: number) => Promise<void>;
  dismissFreezeNotice: () => void;
}

const history = (s: Pick<ProfileStore, "xpByDay" | "frozenDays" | "today">): StreakHistory => ({
  activeDays: Object.keys(s.xpByDay),
  frozenDays: s.frozenDays,
  today: s.today,
});

export const useProfile = create<ProfileStore>((set, get) => ({
  profile: null,
  completed: new Set(),
  xpByDay: {},
  frozenDays: [],
  today: dayKey(new Date()),
  freezesJustUsed: 0,
  error: null,

  load: async () => {
    try {
      const today = dayKey(new Date());
      let profile = await repo.loadProfile();
      const [completedIds, xpByDay] = await Promise.all([repo.completedLessonIds(profile.id), repo.xpByDay(profile.id)]);
      let frozenDays = await repo.frozenDays(profile.id);

      // Missed a day or two? Spend freezes now, if they can save the streak.
      const toFreeze = freezesToUse({ activeDays: Object.keys(xpByDay), frozenDays, today, freezesOwned: profile.freezesOwned });
      let used = 0;
      if (toFreeze.length) {
        used = await repo.useFreezes(profile.id, toFreeze);
        [profile, frozenDays] = await Promise.all([repo.loadProfile(), repo.frozenDays(profile.id)]);
      }

      set((s) => ({
        profile,
        completed: new Set(completedIds),
        xpByDay,
        frozenDays,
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

      await repo.saveCompletion(profile.id, { ...input, day: dayKey(new Date()) });
      await get().load();

      const after = get();
      const streakAfter = streakState(history(after));
      const earned = freezesEarned(streakBefore.count, streakAfter.count, after.profile!.freezesOwned);
      if (earned > 0) {
        await repo.addFreezes(profile.id, earned, MAX_FREEZES);
        await get().load();
      }

      const xpToday = after.xpByDay[after.today] ?? 0;
      const goal = after.profile!.dailyGoalXp;
      return {
        streak: streakAfter.count,
        streakExtended: !streakBefore.activeToday,
        xpToday,
        goal,
        goalJustMet: xpBefore < goal && xpToday >= goal,
        freezesEarned: earned,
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
