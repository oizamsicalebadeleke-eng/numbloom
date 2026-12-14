import { motion } from "framer-motion";
import { useEffect } from "react";
import { Pip } from "../components/Pip";
import { FreezeIcon, Sunflower, WeekStrip } from "../components/progress";
import { Button } from "../components/ui";
import { MISTAKES_ID, REVIEW_ID } from "../engine/practice";
import type { LessonScore } from "../engine/xp";
import { useApp } from "../stores/app";
import { useProgress, type LessonOutcome } from "../stores/profile";

function formatTime(ms: number) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const pop = (delay: number) => ({
  initial: { y: 20, opacity: 0 },
  animate: { y: 0, opacity: 1 },
  transition: { delay, type: "spring" as const, stiffness: 200, damping: 16 },
});

function heading(lessonId: string, score: LessonScore): [string, string] {
  if (lessonId === MISTAKES_ID) {
    return score.perfect
      ? ["Mistakes mended!", "Every one right first time. Those are yours now."]
      : ["Mistakes practised", "The ones that tripped you up again will come back for another go."];
  }
  if (lessonId === REVIEW_ID) return ["Skills watered!", "Pip will tell you when they need another drink."];
  return score.perfect
    ? ["Perfect lesson!", "Every answer right the first time. Pip is beaming."]
    : ["Lesson complete!", "Every mistake is a seed. Keep watering them."];
}

export function SummaryScreen({ lessonId, score, outcome }: { lessonId: string; score: LessonScore; outcome: LessonOutcome | null }) {
  const [title, subtitle] = heading(lessonId, score);
  const go = useApp((s) => s.go);
  const { week } = useProgress();
  const done = () => go({ name: "path" });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Enter" && done();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const tiles = [
    { label: "XP earned", value: `+${score.xp}`, tone: "bg-sun border-sun-dark text-ink", testId: "summary-xp" },
    { label: "First-try accuracy", value: `${Math.round(score.accuracy * 100)}%`, tone: "bg-leaf border-leaf-dark text-white", testId: "summary-accuracy" },
    { label: "Time", value: formatTime(score.durationMs), tone: "bg-coral border-coral-dark text-white", testId: "summary-time" },
  ];

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center gap-7 px-8 py-10 text-center">
        <Pip mood="cheer" size={120} />
        <div>
          <h1 className="font-display text-5xl font-bold text-leaf">{title}</h1>
          <p className="mt-2 text-lg text-ink-soft">{subtitle}</p>
        </div>

        <div className="flex gap-4">
          {tiles.map((t, i) => (
            <motion.div key={t.label} {...pop(0.15 + i * 0.12)} className={`w-40 overflow-hidden rounded-2xl border-2 ${t.tone}`}>
              <p className="px-2 py-1.5 font-display text-xs font-semibold uppercase tracking-wider">{t.label}</p>
              <p className="bg-paper py-4 font-display text-3xl font-bold text-ink" data-testid={t.testId}>
                {t.value}
              </p>
            </motion.div>
          ))}
        </div>

        {!!outcome?.mistakesFixed && (
          <motion.p
            {...pop(0.5)}
            data-testid="mistakes-fixed"
            className="rounded-full bg-coral/15 px-4 py-1.5 font-display font-semibold text-coral-dark"
          >
            You fixed {outcome.mistakesFixed} {outcome.mistakesFixed === 1 ? "mistake" : "mistakes"}. Nice comeback!
          </motion.p>
        )}

        {outcome && (
          <div className="grid w-full max-w-2xl grid-cols-2 gap-4 text-left">
            <motion.div {...pop(0.55)} className="rounded-3xl border-2 border-mist bg-paper p-5" data-testid="summary-streak">
              <div className="flex items-center gap-3">
                <motion.div
                  animate={outcome.streakExtended ? { rotate: [0, 360], scale: [0.6, 1.15, 1] } : {}}
                  transition={{ delay: 0.7, duration: 0.9 }}
                >
                  <Sunflower lit size={48} />
                </motion.div>
                <div>
                  <p className="font-display text-2xl font-bold">
                    {outcome.streak === 1 && outcome.streakExtended ? "Streak started!" : `${outcome.streak}-day streak`}
                  </p>
                  <p className="text-sm text-ink-soft">
                    {outcome.streakExtended ? "Today's lesson is in. Come back tomorrow!" : "Already watered today."}
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <WeekStrip week={week} />
              </div>
            </motion.div>

            <motion.div {...pop(0.7)} className="flex flex-col rounded-3xl border-2 border-mist bg-paper p-5" data-testid="summary-goal">
              <p className="font-display text-2xl font-bold">
                {outcome.xpToday >= outcome.goal ? (outcome.goalJustMet ? "Daily goal reached!" : "Goal already met") : "Daily goal"}
              </p>
              <p className="text-sm text-ink-soft">
                {outcome.xpToday} of {outcome.goal} XP today
              </p>
              <div className="mt-4 h-4 overflow-hidden rounded-full bg-mist">
                <motion.div
                  className={`h-full rounded-full ${outcome.xpToday >= outcome.goal ? "bg-leaf-bright" : "bg-sun"}`}
                  initial={{ width: `${Math.min(100, ((outcome.xpToday - score.xp) / outcome.goal) * 100)}%` }}
                  animate={{ width: `${Math.min(100, (outcome.xpToday / outcome.goal) * 100)}%` }}
                  transition={{ delay: 0.9, duration: 0.8 }}
                />
              </div>
              {outcome.freezesEarned > 0 && (
                <p className="mt-auto flex items-center gap-2 pt-4 font-display font-semibold text-[#0369a1]" data-testid="freeze-earned">
                  <FreezeIcon size={22} /> You earned a streak freeze!
                </p>
              )}
            </motion.div>
          </div>
        )}

        <ul className="w-80 space-y-1 text-left text-ink-soft">
          {score.breakdown.map((b) => (
            <li key={b.label} className="flex justify-between">
              <span>{b.label}</span>
              <span className="font-display font-semibold text-ink">+{b.xp}</span>
            </li>
          ))}
        </ul>

        <Button onClick={done} autoFocus className="w-80">
          Continue
        </Button>
      </div>
    </div>
  );
}
