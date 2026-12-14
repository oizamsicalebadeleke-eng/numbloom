import { motion } from "framer-motion";
import { useEffect } from "react";
import { Pip } from "../components/Pip";
import { Button } from "../components/ui";
import type { LessonScore } from "../engine/xp";
import { useApp } from "../stores/app";

function formatTime(ms: number) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function SummaryScreen({ score }: { score: LessonScore }) {
  const go = useApp((s) => s.go);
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
    <div className="h-full flex flex-col items-center justify-center gap-8 px-8 text-center">
      <Pip mood="cheer" size={150} />
      <div>
        <h1 className="font-display text-5xl font-bold text-leaf">{score.perfect ? "Perfect lesson!" : "Lesson complete!"}</h1>
        <p className="mt-2 text-lg text-ink-soft">
          {score.perfect ? "Every answer right the first time. Pip is beaming." : "Every mistake is a seed. Keep watering them."}
        </p>
      </div>

      <div className="flex gap-4">
        {tiles.map((t, i) => (
          <motion.div
            key={t.label}
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.15 + i * 0.12, type: "spring", stiffness: 200, damping: 16 }}
            className={`w-40 overflow-hidden rounded-2xl border-2 ${t.tone}`}
          >
            <p className="px-2 py-1.5 font-display text-xs font-semibold uppercase tracking-wider">{t.label}</p>
            <p className="bg-paper py-4 font-display text-3xl font-bold text-ink" data-testid={t.testId}>
              {t.value}
            </p>
          </motion.div>
        ))}
      </div>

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
  );
}
