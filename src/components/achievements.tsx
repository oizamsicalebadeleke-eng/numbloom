import { ACHIEVEMENTS } from "../engine/achievements";
import { useApp } from "../stores/app";
import { useAchievements } from "../stores/profile";
import { Button } from "./ui";

export function AchievementsCard() {
  const go = useApp((s) => s.go);
  const { unlocked } = useAchievements();
  const got = ACHIEVEMENTS.filter((a) => unlocked[a.id]).sort((a, b) => unlocked[b.id].localeCompare(unlocked[a.id]));
  return (
    <div className="rounded-3xl border-2 border-mist bg-paper p-5" data-testid="achievements-card">
      <p className="font-display text-sm font-semibold uppercase tracking-wider text-ink-soft">Achievements</p>
      <p className="mt-1 font-display text-2xl font-bold">
        {got.length}
        <span className="text-lg text-ink-soft"> / {ACHIEVEMENTS.length}</span>
      </p>
      {got.length > 0 && (
        <p className="mt-1 text-2xl" aria-label={`Latest: ${got.slice(0, 4).map((a) => a.title).join(", ")}`}>
          {got.slice(0, 4).map((a) => a.icon).join(" ")}
        </p>
      )}
      <Button variant="ghost" className="mt-3 w-full !py-2 text-base" onClick={() => go({ name: "achievements" })}>
        View all
      </Button>
    </div>
  );
}
