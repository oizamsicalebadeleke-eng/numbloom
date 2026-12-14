import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import type { NumericQuestion } from "../engine/types";
import type { QuestionViewProps } from "./types";

const MAX_LENGTH = 12;
const ALLOWED = /^[0-9.,/\-−\s]*$/;

type Key = { label: string; insert?: string; action?: "backspace"; span?: boolean };
const KEYS: Key[] = [
  { label: "7" }, { label: "8" }, { label: "9" }, { label: "⌫", action: "backspace" },
  { label: "4" }, { label: "5" }, { label: "6" }, { label: "/" },
  { label: "1" }, { label: "2" }, { label: "3" }, { label: "." },
  { label: "−", insert: "-" }, { label: "0", span: true },
];

export function NumericInput({ value, onChange, result }: QuestionViewProps<NumericQuestion>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const locked = result !== null;

  // Keep the field focused so typing always works, even after clicking the on-screen keypad.
  useEffect(() => {
    if (!locked) inputRef.current?.focus();
  }, [locked]);

  const set = (next: string) => {
    if (!locked && ALLOWED.test(next) && next.length <= MAX_LENGTH) onChange(next);
  };

  const press = (key: Key) => {
    if (key.action === "backspace") set(value.slice(0, -1));
    else set(value + (key.insert ?? key.label));
  };

  let tone = "border-mist focus:border-leaf-bright";
  if (result?.correct) tone = "border-leaf bg-leaf-light";
  if (result && !result.correct) tone = "border-coral bg-coral-light";

  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-xs">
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
        className={`w-full rounded-2xl border-2 bg-paper px-4 py-4 text-center font-display text-5xl font-semibold
          outline-none focus-visible:outline-none placeholder:text-mist-dark transition-colors ${tone}`}
      />
      <div className="grid grid-cols-4 gap-2 w-full" aria-hidden>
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
    </div>
  );
}
