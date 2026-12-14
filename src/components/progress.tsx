import { motion } from "framer-motion";
import { DAILY_GOALS, MAX_FREEZES, type DayMark } from "../engine/streak";
import { useProfile, useProgress } from "../stores/profile";

const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];
const weekday = (day: string) => WEEKDAY[new Date(`${day}T00:00:00Z`).getUTCDay()];

/** Numbloom's streak mark: a sunflower that's in full colour once today's lesson is done. */
export function Sunflower({ lit, size = 28 }: { lit: boolean; size?: number }) {
  const petal = lit ? "var(--color-sun)" : "var(--color-mist-dark)";
  const edge = lit ? "var(--color-sun-dark)" : "#b4ab95";
  return (
    <svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden>
      {Array.from({ length: 10 }, (_, i) => (
        <ellipse key={i} cx="0" cy="-6.6" rx="2.6" ry="4.6" fill={petal} stroke={edge} strokeWidth="0.9" transform={`rotate(${i * 36})`} />
      ))}
      <circle r="4.6" fill={lit ? "#8a5a2b" : "#9b917c"} />
      <circle r="4.6" fill="none" stroke={lit ? "#6b4420" : "#857b66"} strokeWidth="1" />
    </svg>
  );
}

export function FreezeIcon({ size = 20, active = true }: { size?: number; active?: boolean }) {
  const c = active ? "#38bdf8" : "var(--color-mist-dark)";
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      {[0, 60, 120].map((deg) => (
        <g key={deg} transform={`rotate(${deg} 12 12)`} stroke={c} strokeWidth="2.2" strokeLinecap="round">
          <path d="M12 2v20" />
          <path d="M9 4.5l3 2.5 3-2.5M9 19.5l3-2.5 3 2.5" fill="none" />
        </g>
      ))}
    </svg>
  );
}

export function StreakBadge() {
  const { streak } = useProgress();
  return (
    <div
      className={`flex items-center gap-1.5 font-display font-semibold ${streak.activeToday ? "text-sun-dark" : "text-ink-soft"}`}
      title={streak.atRisk ? "Do a lesson today to keep your streak" : "Bloom streak"}
      data-testid="streak"
    >
      <Sunflower lit={streak.activeToday} />
      <span className="text-xl leading-none">{streak.count}</span>
    </div>
  );
}

const MARK_STYLE: Record<DayMark, string> = {
  done: "bg-sun border-sun-dark",
  frozen: "bg-[#e0f4fe] border-[#38bdf8]",
  missed: "bg-mist border-mist",
  today: "bg-paper border-leaf-bright border-dashed",
  future: "bg-paper border-mist",
};

export function WeekStrip({ week }: { week: { day: string; mark: DayMark }[] }) {
  return (
    <ol className="flex justify-between gap-1" aria-label="Last 7 days">
      {week.map(({ day, mark }, i) => (
        <li key={day} className="flex flex-col items-center gap-1" aria-label={`${day}: ${mark}`} data-mark={mark}>
          <span className="text-xs font-display font-semibold text-ink-soft">{weekday(day)}</span>
          <motion.span
            initial={false}
            animate={{ scale: mark === "done" && i === week.length - 1 ? [1, 1.25, 1] : 1 }}
            className={`flex h-8 w-8 items-center justify-center rounded-full border-2 ${MARK_STYLE[mark]}`}
          >
            {mark === "done" && (
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
                <path d="M5 12.5l4.5 4.5L19 7.5" stroke="var(--color-ink)" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {mark === "frozen" && <FreezeIcon size={16} />}
          </motion.span>
        </li>
      ))}
    </ol>
  );
}

export function StreakCard() {
  const { streak, week, freezesOwned } = useProgress();
  const message = streak.activeToday
    ? "Watered today. See you tomorrow!"
    : streak.atRisk
      ? "Do a lesson today to keep it growing."
      : "Finish a lesson to start a streak.";
  return (
    <div className="rounded-3xl border-2 border-mist bg-paper p-5" data-testid="streak-card">
      <div className="flex items-center gap-3">
        <Sunflower lit={streak.activeToday} size={44} />
        <div>
          <p className="font-display text-3xl font-bold leading-none">
            {streak.count} <span className="text-lg text-ink-soft">day{streak.count === 1 ? "" : "s"}</span>
          </p>
          <p className="text-sm text-ink-soft">{message}</p>
        </div>
      </div>
      <div className="mt-4">
        <WeekStrip week={week} />
      </div>
      <div className="mt-4 flex items-center gap-2 text-sm text-ink-soft" data-testid="freezes">
        {Array.from({ length: MAX_FREEZES }, (_, i) => (
          <FreezeIcon key={i} active={i < freezesOwned} />
        ))}
        <span>
          {freezesOwned} of {MAX_FREEZES} streak freezes. Earn one every 7 days; each covers a missed day.
        </span>
      </div>
    </div>
  );
}

export function DailyGoalCard() {
  const { goal } = useProgress();
  const setDailyGoal = useProfile((s) => s.setDailyGoal);
  return (
    <div className="rounded-3xl border-2 border-mist bg-paper p-5" data-testid="goal-card">
      <div className="flex items-baseline justify-between">
        <p className="font-display font-semibold text-ink-soft uppercase text-sm tracking-wider">Daily goal</p>
        <p className="font-display font-semibold" data-testid="goal-progress">
          {goal.xp} / {goal.goal} XP
        </p>
      </div>
      <div className="mt-3 h-4 overflow-hidden rounded-full bg-mist">
        <motion.div
          className={`h-full rounded-full ${goal.met ? "bg-leaf-bright" : "bg-sun"}`}
          initial={false}
          animate={{ width: `${Math.max(goal.fraction * 100, 4)}%` }}
        />
      </div>
      {goal.met && <p className="mt-2 font-display font-semibold text-leaf">Goal reached. Lovely!</p>}
      <div className="mt-4 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Daily goal">
        {DAILY_GOALS.map((g) => (
          <button
            key={g.xp}
            type="button"
            role="radio"
            aria-checked={goal.goal === g.xp}
            onClick={() => void setDailyGoal(g.xp)}
            className={`rounded-xl border-2 py-1.5 text-center cursor-pointer transition-colors ${
              goal.goal === g.xp ? "border-leaf bg-leaf-light text-leaf" : "border-mist hover:bg-white text-ink-soft"
            }`}
          >
            <span className="block font-display text-sm font-semibold">{g.label}</span>
            <span className="block text-xs">{g.xp} XP</span>
          </button>
        ))}
      </div>
    </div>
  );
}
