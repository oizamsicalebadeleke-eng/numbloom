import { motion } from "framer-motion";
import { Kbd } from "../components/ui";
import type { TrueFalseQuestion } from "../engine/types";
import type { QuestionViewProps } from "./types";
import { useKeys } from "./useKeys";

const OPTIONS = [
  { value: "true", label: "True", keys: ["1", "t"], icon: "M5 12.5l4.5 4.5L19 7.5" },
  { value: "false", label: "False", keys: ["2", "f"], icon: "M6 6l12 12M18 6L6 18" },
];

/** The statement big and centred, with two answer buttons. Used for speed rounds. */
export function TrueFalse({ question, value, onChange, result }: QuestionViewProps<TrueFalseQuestion>) {
  const locked = result !== null;
  useKeys((key) => {
    const option = OPTIONS.find((o) => o.keys.includes(key));
    if (option) onChange(option.value);
  }, !locked);

  return (
    <div className="flex flex-col items-center gap-8 w-full max-w-xl">
      <p
        className="w-full rounded-3xl border-2 border-mist bg-paper py-8 text-center font-display text-6xl font-semibold"
        data-testid="statement"
      >
        {question.prompt}
      </p>
      <div className="grid w-full grid-cols-2 gap-4" role="radiogroup" aria-label="True or false">
        {OPTIONS.map((o) => {
          const selected = value === o.value;
          let tone = "border-mist bg-paper shadow-[0_4px_0_var(--color-mist)] hover:bg-white";
          if (selected && !locked) tone = "border-leaf-bright bg-leaf-light shadow-[0_4px_0_var(--color-leaf-bright)]";
          if (locked && o.value === question.answer) tone = "border-leaf bg-leaf-light shadow-[0_4px_0_var(--color-leaf)]";
          if (locked && selected && !result.correct) tone = "border-coral bg-coral-light shadow-[0_4px_0_var(--color-coral)]";
          return (
            <motion.button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={locked}
              onClick={() => onChange(o.value)}
              animate={locked && selected && !result.correct ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
              className={`relative flex items-center justify-center gap-3 rounded-2xl border-2 py-6 font-display text-3xl
                font-semibold cursor-pointer disabled:cursor-default active:translate-y-1 active:shadow-none ${tone}`}
            >
              <span className="absolute left-3 top-3"><Kbd>{o.keys[0]}</Kbd></span>
              <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden>
                <path d={o.icon} stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {o.label}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
