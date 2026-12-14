import { motion } from "framer-motion";
import { useEffect, useRef } from "react";

const MAX_LENGTH = 12;
const ALLOWED = /^[0-9.,/\-−\s]*$/;

type Key = { label: string; insert?: string; action?: "backspace"; span?: boolean };
const KEYS: Key[] = [
  { label: "7" }, { label: "8" }, { label: "9" }, { label: "⌫", action: "backspace" },
  { label: "4" }, { label: "5" }, { label: "6" }, { label: "/" },
  { label: "1" }, { label: "2" }, { label: "3" }, { label: "." },
  { label: "−", insert: "-" }, { label: "0", span: true },
];

interface Props {
  value: string;
  onChange: (value: string) => void;
  result: { correct: boolean } | null;
  /** "big": full-width answer box. "inline": a small box that sits inside an equation. */
  variant: "big" | "inline";
}

/** Number field + on-screen keypad. Shared by numeric and fill-in-the-blank questions. */
export function NumberField({ value, onChange, result, variant }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const locked = result !== null;

  // Keep the field focused so typing always works, even after clicking the on-screen keypad.
  useEffect(() => {
    if (!locked) inputRef.current?.focus();
  }, [locked]);

  const set = (next: string) => {
    if (!locked && ALLOWED.test(next) && next.length <= MAX_LENGTH) onChange(next);
  };

  let tone = "border-mist focus:border-leaf-bright";
  if (result?.correct) tone = "border-leaf bg-leaf-light";
  if (result && !result.correct) tone = "border-coral bg-coral-light";
  const size =
    variant === "big"
      ? "w-full px-4 py-4 text-5xl"
      : "inline-block w-[4.5ch] mx-2 px-1 py-1 text-[1em] align-baseline";

  return (
    <motion.input
      ref={inputRef}
      value={value}
      onChange={(e) => set(e.target.value)}
      readOnly={locked}
      inputMode="decimal"
      autoComplete="off"
      aria-label="Your answer"
      placeholder="?"
      animate={result && !result.correct ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
      transition={{ duration: 0.35 }}
      className={`rounded-2xl border-2 bg-paper text-center font-display font-semibold outline-none
        focus-visible:outline-none placeholder:text-mist-dark transition-colors ${size} ${tone}`}
    />
  );
}

export function Keypad({ value, onChange, locked }: { value: string; onChange: (v: string) => void; locked: boolean }) {
  const press = (key: Key) => {
    const next = key.action === "backspace" ? value.slice(0, -1) : value + (key.insert ?? key.label);
    if (!locked && ALLOWED.test(next) && next.length <= MAX_LENGTH) onChange(next);
  };
  return (
    <div className="grid grid-cols-4 gap-2 w-full max-w-xs" aria-hidden>
      {KEYS.map((key) => (
        <button
          key={key.label}
          type="button"
          tabIndex={-1}
          disabled={locked}
          // mousedown preventDefault keeps focus in the input.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => press(key)}
          className={`${key.span ? "col-span-3" : ""} rounded-xl border-2 border-mist bg-paper py-2.5 font-display text-2xl
            font-medium text-ink shadow-[0_3px_0_var(--color-mist)] active:translate-y-0.5 active:shadow-none
            hover:bg-white disabled:opacity-50 cursor-pointer`}
        >
          {key.label}
        </button>
      ))}
    </div>
  );
}
