import { ScreenFrame } from "../components/ScreenFrame";
import { ACHIEVEMENTS, progressTowards } from "../engine/achievements";
import { useAchievements } from "../stores/profile";

export function AchievementsScreen() {
  const { stats, unlocked } = useAchievements();
  const count = ACHIEVEMENTS.filter((a) => unlocked[a.id]).length;
  return (
    <ScreenFrame title="Achievements">
      <div className="mx-auto max-w-4xl px-8 py-8">
        <p className="text-ink-soft" data-testid="achievements-count">
          {count} of {ACHIEVEMENTS.length} unlocked
        </p>
        <ul className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3">
          {ACHIEVEMENTS.map((a) => {
            const at = unlocked[a.id];
            const value = Math.min(stats[a.stat], a.goal);
            return (
              <li
                key={a.id}
                data-testid={`achievement-${a.id}`}
                data-unlocked={!!at || undefined}
                className={`flex flex-col gap-2 rounded-3xl border-2 p-4 ${at ? "border-sun-dark bg-sun-light" : "border-mist bg-paper"}`}
              >
                <span className={`text-4xl ${at ? "" : "grayscale opacity-40"}`} aria-hidden>
                  {a.icon}
                </span>
                <span className="font-display text-lg font-semibold leading-tight">{a.title}</span>
                <span className="text-sm text-ink-soft">{a.description}</span>
                {at ? (
                  <span className="mt-auto text-xs font-semibold text-sun-dark">Unlocked {new Date(at).toLocaleDateString()}</span>
                ) : (
                  <span className="mt-auto">
                    <span className="block h-2 overflow-hidden rounded-full bg-mist">
                      <span className="block h-full rounded-full bg-leaf" style={{ width: `${progressTowards(a, stats) * 100}%` }} />
                    </span>
                    <span className="mt-1 block text-xs text-ink-soft">
                      {value} / {a.goal}
                    </span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </ScreenFrame>
  );
}
