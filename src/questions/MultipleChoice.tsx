import { motion } from "framer-motion";
import { Kbd } from "../components/ui";
import type { MultipleChoiceQuestion } from "../engine/types";
import type { QuestionViewProps } from "./types";
import { useKeys } from "./useKeys";

export function MultipleChoice({ question, value, onChange, result }: QuestionViewProps<MultipleChoiceQuestion>) {
  const locked = result !== null;
  useKeys((key) => {
    const i = Number(key) - 1;
    if (i >= 0 && i < question.choices.length) onChange(question.choices[i]);
  }, !locked);

  return (
    <div className="grid grid-cols-2 gap-4 w-full max-w-xl" role="radiogroup" aria-label="Answer choices">
      {question.choices.map((choice, i) => {
        const selected = value === choice;
        const isAnswer = choice === question.answer;
        let tone = "border-mist bg-paper shadow-[0_4px_0_var(--color-mist)] hover:bg-white";
        if (selected && !locked) tone = "border-leaf-bright bg-leaf-light shadow-[0_4px_0_var(--color-leaf-bright)]";
        if (locked && isAnswer) tone = "border-leaf bg-leaf-light shadow-[0_4px_0_var(--color-leaf)]";
        if (locked && selected && !result.correct) tone = "border-coral bg-coral-light shadow-[0_4px_0_var(--color-coral)]";

        return (
          <motion.button
            key={choice}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={locked}
            onClick={() => onChange(choice)}
            animate={locked && selected && !result.correct ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
            transition={{ duration: 0.35 }}
            className={`relative flex items-center justify-center rounded-2xl border-2 py-7
              font-display text-4xl font-semibold transition-colors cursor-pointer disabled:cursor-default
              active:translate-y-1 active:shadow-none ${tone}`}
          >
            <span className="absolute left-3 top-3">
              <Kbd>{i + 1}</Kbd>
            </span>
            {choice}
          </motion.button>
        );
      })}
    </div>
  );
}
