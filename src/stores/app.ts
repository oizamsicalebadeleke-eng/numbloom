import { create } from "zustand";
import type { LessonScore } from "../engine/xp";
import type { LessonOutcome } from "./profile";

/** Three screens don't justify a router. Add one when deep links matter. */
export type Screen =
  | { name: "path" }
  | { name: "lesson"; lessonId: string }
  | { name: "summary"; lessonId: string; score: LessonScore; outcome: LessonOutcome | null };

interface AppStore {
  screen: Screen;
  go: (screen: Screen) => void;
}

export const useApp = create<AppStore>((set) => ({
  screen: { name: "path" },
  go: (screen) => set({ screen }),
}));
