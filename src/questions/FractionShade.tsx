import { motion } from "framer-motion";
import { parseList, partsToShade } from "../engine/grader";
import type { FractionShadeQuestion } from "../engine/types";
import type { QuestionViewProps } from "./types";
import { useKeys } from "./useKeys";

/** Click parts of a bar or pie to shade them. Keys 1–9 toggle parts too. */
export function FractionShade({ question, value, onChange, result }: QuestionViewProps<FractionShadeQuestion>) {
  const locked = result !== null;
  const shaded = new Set(parseList<number>(value) ?? []);

  const toggle = (i: number) => {
    if (locked || i < 0 || i >= question.parts) return;
    const next = new Set(shaded);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    onChange(next.size ? JSON.stringify([...next].sort((a, b) => a - b)) : "");
  };
  useKeys((key) => {
    if (/^[1-9]$/.test(key)) toggle(Number(key) - 1);
  }, !locked);

  const fill = (i: number) => {
    if (!shaded.has(i)) return "var(--color-paper)";
    if (!locked) return "var(--color-sun)";
    return result.correct ? "var(--color-leaf-bright)" : "var(--color-coral)";
  };
  const partProps = (i: number) => ({
    fill: fill(i),
    stroke: "var(--color-ink)",
    strokeWidth: 3,
    strokeLinejoin: "round" as const,
    onClick: () => toggle(i),
    role: "checkbox",
    "aria-checked": shaded.has(i),
    "aria-label": `Part ${i + 1}`,
    "data-testid": `part-${i}`,
    className: locked ? "" : "cursor-pointer hover:brightness-95",
    style: { transition: "fill 150ms" },
  });

  return (
    <div className="flex flex-col items-center gap-4">
      {question.shape === "bar" ? (
        <svg viewBox="0 0 600 120" className="w-[600px] max-w-full">
          {Array.from({ length: question.parts }, (_, i) => {
            const w = 580 / question.parts;
            return <rect key={i} x={10 + i * w} y={10} width={w} height={100} rx={i === 0 || i === question.parts - 1 ? 10 : 0} {...partProps(i)} />;
          })}
        </svg>
      ) : (
        <svg viewBox="-110 -110 220 220" className="w-72">
          {Array.from({ length: question.parts }, (_, i) => (
            <path key={i} d={wedge(i, question.parts, 100)} {...partProps(i)} />
          ))}
        </svg>
      )}
      <motion.p
        key={shaded.size}
        initial={{ scale: 0.9 }}
        animate={{ scale: 1 }}
        className="font-display text-2xl font-semibold text-ink-soft"
        data-testid="shade-count"
      >
        {shaded.size} of {question.parts} shaded
        {locked && !result.correct && ` (needed ${partsToShade(question)})`}
      </motion.p>
    </div>
  );
}

/** SVG path for slice i of n, starting at 12 o'clock and going clockwise. */
function wedge(i: number, n: number, r: number): string {
  const angle = (k: number) => (k / n) * 2 * Math.PI - Math.PI / 2;
  const [a0, a1] = [angle(i), angle(i + 1)];
  const p = (a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return `M 0 0 L ${p(a0)} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)} Z`;
}
