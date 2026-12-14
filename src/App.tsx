import { useEffect } from "react";
import { AchievementsScreen } from "./screens/AchievementsScreen";
import { LeagueScreen } from "./screens/LeagueScreen";
import { LessonScreen } from "./screens/LessonScreen";
import { PathScreen } from "./screens/PathScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { SummaryScreen } from "./screens/SummaryScreen";
import { useApp } from "./stores/app";
import { useProfile } from "./stores/profile";

export function App() {
  const screen = useApp((s) => s.screen);
  const { profile, error, load } = useProfile();

  useEffect(() => {
    void load();
    // Left open overnight? Re-check the day (and streak freezes) when the window comes back.
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  return (
    <>
      {error && (
        <div role="alert" className="fixed top-3 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-coral-light px-4 py-2 text-coral-dark">
          {error}
        </div>
      )}
      {!profile ? null : screen.name === "path" ? (
        <PathScreen />
      ) : screen.name === "lesson" ? (
        <LessonScreen key={screen.lessonId} lessonId={screen.lessonId} />
      ) : screen.name === "league" ? (
        <LeagueScreen />
      ) : screen.name === "achievements" ? (
        <AchievementsScreen />
      ) : screen.name === "settings" ? (
        <SettingsScreen />
      ) : (
        <SummaryScreen lessonId={screen.lessonId} score={screen.score} outcome={screen.outcome} />
      )}
    </>
  );
}
