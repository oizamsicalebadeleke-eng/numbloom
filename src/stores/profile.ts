import { create } from "zustand";
import { repo, type Profile } from "../data";
import type { CompletionInput } from "../data/repo";

interface ProfileStore {
  profile: Profile | null;
  completed: Set<string>;
  error: string | null;
  load: () => Promise<void>;
  recordLesson: (input: CompletionInput) => Promise<void>;
}

export const useProfile = create<ProfileStore>((set, get) => ({
  profile: null,
  completed: new Set(),
  error: null,

  load: async () => {
    try {
      const profile = await repo.loadProfile();
      const completed = new Set(await repo.completedLessonIds(profile.id));
      set({ profile, completed, error: null });
    } catch (e) {
      set({ error: `Couldn't load your progress: ${String(e)}` });
    }
  },

  recordLesson: async (input) => {
    const { profile } = get();
    if (!profile) return;
    try {
      await repo.saveCompletion(profile.id, input);
      await get().load();
    } catch (e) {
      set({ error: `Couldn't save that lesson: ${String(e)}` });
    }
  },
}));
