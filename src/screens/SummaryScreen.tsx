import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { Confetti } from "../components/Confetti";
import { ordinal } from "../components/league";
import { Pip, type PipMood } from "../components/Pip";
import { FreezeIcon, Sunflower, WeekStrip } from "../components/progress";
import { Button } from "../components/ui";
import { TIERS } from "../engine/league";
import { CHECKPOINT_PASS, MISTAKES_ID, REVIEW_ID } from "../engine/practice";
import { play } from "../sound";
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

function heading(lessonId: string, score: LessonScore, outcome: LessonOutcome | null): [string, string] {
  if (outcome?.checkpoint) {
    const pct = Math.round(outcome.checkpoint.accuracy * 100);
    return outcome.checkpoint.passed
      ? ["Checkpoint passed! 🏆", `${pct}% first time. Every lesson in this unit is ticked off.`]
      : ["Not quite this time", `You scored ${pct}% and need ${Math.round(CHECKPOINT_PASS * 100)}%. The lessons will get you there, then try again.`];
  }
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
  const [title, subtitle] = heading(lessonId, score, outcome);
  const unlocked = outcome?.achievements ?? [];
  const celebrate =
    score.perfect || !!outcome?.goalJustMet || unlocked.length > 0 || !!outcome?.checkpoint?.passed;
  const mood: PipMood = outcome?.checkpoint && !outcome.checkpoint.passed ? "idle" : score.perfect ? "cheer" : "happy";

  useEffect(() => {
    play("complete");
    if (!unlocked.length) return;
    const t = setTimeout(() => play("unlock"), 900);
    return () => clearTimeout(t);
    // Once, when the summary opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = useApp((s) => s.go);
  const { week } = useProgress();
  const done = () => go({ name: "path" });
  const continueRef = useRef<HTMLButtonElement>(null);
  // Focus Continue for Enter/Space, without scrolling Pip and the heading out of view.
  useEffect(() => continueRef.current?.focus({ preventScroll: true }), []);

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
      <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center gap-5 px-8 py-8 text-center">
        {celebrate && <Confetti />}
        <Pip mood={mood} size={unlocked.length ? 90 : 120} />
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

        {outcome && outcome.league.after < outcome.league.before && (
          <motion.p {...pop(0.45)} data-testid="summary-league" className="font-display font-semibold text-ink-soft">
            {TIERS[outcome.league.tier].icon} You climbed to {ordinal(outcome.league.after)} in {TIERS[outcome.league.tier].name}
          </motion.p>
        )}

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

        {unlocked.length > 0 && (
          <motion.div {...pop(0.85)} className="w-full max-w-2xl">
            <p className="font-display text-sm font-semibold uppercase tracking-wider text-sun-dark">
              Achievement{unlocked.length > 1 ? "s" : ""} unlocked
            </p>
            <ul className="mt-2 flex flex-wrap justify-center gap-3">
              {unlocked.map((a) => (
                <li
                  key={a.id}
                  data-testid="achievement-unlocked"
                  className="flex items-center gap-3 rounded-2xl border-2 border-sun-dark bg-sun-light px-4 py-2 text-left"
                >
                  <span className="text-3xl" aria-hidden>
                    {a.icon}
                  </span>
                  <span>
                    <span className="block font-display font-semibold">{a.title}</span>
                    <span className="text-sm text-ink-soft">{a.description}</span>
                  </span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}

        <ul className="w-80 space-y-1 text-left text-ink-soft">
          {score.breakdown.map((b) => (
            <li key={b.label} className="flex justify-between">
              <span>{b.label}</span>
              <span className="font-display font-semibold text-ink">+{b.xp}</span>
            </li>
          ))}
        </ul>

        <Button onClick={done} ref={continueRef} className="w-80">
          Continue
        </Button>
      </div>
    </div>
  );
}
