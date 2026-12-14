import type { FillBlankQuestion } from "../engine/types";
import { Keypad, NumberField } from "./NumberEntry";
import type { QuestionViewProps } from "./types";

/** The equation with an input box where the blank is: 3/4 = [ ]/16 */
export function FillBlank({ question, value, onChange, result }: QuestionViewProps<FillBlankQuestion>) {
  return (
    <div className="flex flex-col items-center gap-6 w-full">
      <p className="font-display text-6xl font-semibold text-ink whitespace-nowrap" data-testid="equation">
        {question.before}
        <NumberField value={value} onChange={onChange} result={result} variant="inline" />
        {question.after}
      </p>
      <Keypad value={value} onChange={onChange} locked={result !== null} />
    </div>
  );
}
