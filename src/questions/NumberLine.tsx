import { motion } from "framer-motion";
import { useRef } from "react";
import { formatValue } from "../engine/expr";
import { parseNumber } from "../engine/grader";
import type { NumberLineQuestion } from "../engine/types";
import type { QuestionViewProps } from "./types";
import { useKeys } from "./useKeys";

const W = 680;
const PAD = 36;
const Y = 70;

/**
 * Tap, drag or use the arrow keys to place the marker. It snaps to ticks.
 * Only whole numbers are labelled (every 5th on long lines), so the learner has to count.
 */
export function NumberLine({ question, value, onChange, result }: QuestionViewProps<NumberLineQuestion>) {
  const { min, max, step } = question;
  const svgRef = useRef<SVGSVGElement>(null);
  const locked = result !== null;
  const ticks = Math.round((max - min) / step);
  const labelEvery = max - min > 10 ? 5 : 1;

  const xOf = (i: number) => PAD + (i / ticks) * (W - 2 * PAD);
  const valueAt = (i: number) => min + i * step;
  const indexOf = (text: string) => {
    const n = parseNumber(text);
    return n === null ? null : Math.round((n.valueOf() - min) / step);
  };
  const current = indexOf(value);
  const answerIndex = indexOf(question.answer)!;

  const setIndex = (i: number) => {
    if (locked) return;
    const clamped = Math.max(0, Math.min(ticks, i));
    onChange(formatValue(valueAt(clamped), question.labelFormat));
  };

  const fromPointer = (clientX: number) => {
    const rect = svgRef.current!.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    setIndex(Math.round(((x - PAD) / (W - 2 * PAD)) * ticks));
  };

  useKeys((key, e) => {
    const moves: Record<string, () => number> = {
      arrowright: () => (current ?? -1) + 1,
      arrowup: () => (current ?? -1) + 1,
      arrowleft: () => (current ?? 1) - 1,
      arrowdown: () => (current ?? 1) - 1,
      home: () => 0,
      end: () => ticks,
    };
    if (moves[key]) {
      e.preventDefault();
      setIndex(moves[key]());
    }
  }, !locked);

  const isLabelled = (i: number) => {
    const v = valueAt(i);
    return Math.abs(v - Math.round(v)) < 1e-9 && Math.round(v) % labelEvery === 0;
  };

  return (
    <div className="w-full max-w-3xl">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} 120`}
        className={`w-full touch-none ${locked ? "" : "cursor-pointer"}`}
        role="slider"
        tabIndex={0}
        aria-label="Number line: place the marker"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={current === null ? undefined : valueAt(current)}
        aria-valuetext={current === null ? "No marker placed" : value}
        data-testid="number-line"
        onPointerDown={(e) => {
          if (locked) return;
          (e.target as Element).setPointerCapture?.(e.pointerId);
          fromPointer(e.clientX);
        }}
        onPointerMove={(e) => e.buttons === 1 && fromPointer(e.clientX)}
      >
        <line x1={PAD - 14} x2={W - PAD + 14} y1={Y} y2={Y} stroke="var(--color-ink)" strokeWidth="4" strokeLinecap="round" />
        {Array.from({ length: ticks + 1 }, (_, i) => (
          <g key={i}>
            <line
              x1={xOf(i)}
              x2={xOf(i)}
              y1={Y - (isLabelled(i) ? 14 : 9)}
              y2={Y + (isLabelled(i) ? 14 : 9)}
              stroke="var(--color-ink)"
              strokeWidth={isLabelled(i) ? 4 : 2.5}
              strokeLinecap="round"
            />
            {isLabelled(i) && (
              <text x={xOf(i)} y={Y + 42} textAnchor="middle" className="font-display" fontSize="24" fontWeight="600" fill="var(--color-ink)">
                {Math.round(valueAt(i))}
              </text>
            )}
          </g>
        ))}

        {locked && !result.correct && <Marker x={xOf(answerIndex)} tone="leaf" label={question.answer} />}
        {current !== null && (
          <Marker
            x={xOf(current)}
            tone={!locked ? "sun" : result.correct ? "leaf" : "coral"}
            label={locked ? value : undefined}
          />
        )}
      </svg>
      {!locked && current === null && (
        <p className="mt-2 text-center text-ink-soft">Tap the line to place your marker.</p>
      )}
    </div>
  );
}

function Marker({ x, tone, label }: { x: number; tone: "sun" | "leaf" | "coral"; label?: string }) {
  const fill = { sun: "var(--color-sun)", leaf: "var(--color-leaf-bright)", coral: "var(--color-coral)" }[tone];
  const stroke = { sun: "var(--color-sun-dark)", leaf: "var(--color-leaf)", coral: "var(--color-coral-dark)" }[tone];
  return (
    <motion.g initial={false} animate={{ x }} transition={{ type: "spring", stiffness: 500, damping: 32 }}>
      <line x1={0} x2={0} y1={Y - 30} y2={Y} stroke={stroke} strokeWidth="4" />
      <circle cx={0} cy={Y - 34} r="13" fill={fill} stroke={stroke} strokeWidth="3" />
      {label && (
        <text x={0} y={Y - 54} textAnchor="middle" fontSize="20" fontWeight="700" fill={stroke} className="font-display">
          {label}
        </text>
      )}
    </motion.g>
  );
}
