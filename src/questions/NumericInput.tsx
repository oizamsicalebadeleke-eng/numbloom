import type { NumericQuestion } from "../engine/types";
import { Keypad, NumberField } from "./NumberEntry";
import type { QuestionViewProps } from "./types";

export function NumericInput({ value, onChange, result }: QuestionViewProps<NumericQuestion>) {
  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-xs">
      <NumberField value={value} onChange={onChange} result={result} variant="big" />
      <Keypad value={value} onChange={onChange} locked={result !== null} />
    </div>
  );
}
