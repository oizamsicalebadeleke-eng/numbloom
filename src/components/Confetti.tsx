import { motion, useReducedMotion } from "framer-motion";
import { useMemo } from "react";

const COLORS = ["#0F766E", "#FACC15", "#FB7185", "#2DD4BF", "#FDE68A", "#F472B6"];

/** A one-off burst of falling petals and confetti. Skipped when the system asks for reduced motion. */
export function Confetti({ count = 70 }: { count?: number }) {
  const reduce = useReducedMotion();
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        drift: (Math.random() - 0.5) * 30,
        delay: Math.random() * 0.4,
        duration: 1.8 + Math.random() * 1.4,
        rotate: (Math.random() - 0.5) * 720,
        size: 7 + Math.random() * 7,
        round: Math.random() < 0.35,
        color: COLORS[i % COLORS.length],
      })),
    [count],
  );
  if (reduce) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden data-testid="confetti">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute top-0"
          style={{
            left: `${p.x}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.45,
            background: p.color,
            borderRadius: p.round ? "50%" : 2,
          }}
          initial={{ y: -20, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: "105vh", x: `${p.drift}vw`, rotate: p.rotate, opacity: [1, 1, 0.8] }}
          transition={{ delay: p.delay, duration: p.duration, ease: "easeIn" }}
        />
      ))}
    </div>
  );
}
