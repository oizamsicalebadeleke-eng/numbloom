import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Device-level preferences. Kept in localStorage: they belong to this computer, not the profile. */
interface SettingsStore {
  /** Speed-round timers. Off = every lesson is untimed (timed maths makes some learners anxious). */
  timersOn: boolean;
  setTimersOn: (on: boolean) => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      timersOn: true,
      setTimersOn: (timersOn) => set({ timersOn }),
    }),
    { name: "numbloom:settings" },
  ),
);
