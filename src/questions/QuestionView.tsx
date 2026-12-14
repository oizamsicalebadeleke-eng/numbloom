import type { Question, QuestionKind } from "../engine/types";
import { DragOrder } from "./DragOrder";
import { FillBlank } from "./FillBlank";
import { FractionShade } from "./FractionShade";
import { MatchPairs } from "./MatchPairs";
import { MultipleChoice } from "./MultipleChoice";
import { NumberLine } from "./NumberLine";
import { NumericInput } from "./NumericInput";
import { TrueFalse } from "./TrueFalse";
import type { QuestionViewProps } from "./types";

/** Picks the component for a question kind. A new kind is one line here. */
export function QuestionView(props: QuestionViewProps<Question>) {
  const { question: q } = props;
  switch (q.kind) {
    case "multiple_choice": return <MultipleChoice {...props} question={q} />;
    case "numeric": return <NumericInput {...props} question={q} />;
    case "fill_blank": return <FillBlank {...props} question={q} />;
    case "drag_order": return <DragOrder {...props} question={q} />;
    case "number_line": return <NumberLine {...props} question={q} />;
    case "fraction_shade": return <FractionShade {...props} question={q} />;
    case "match_pairs": return <MatchPairs {...props} question={q} />;
    case "true_false": return <TrueFalse {...props} question={q} />;
  }
}

/** What Pip says in the speech bubble. Some kinds show the maths inside the question instead. */
export function bubbleText(q: Question): string {
  if (q.kind === "fill_blank") return "Fill in the missing number.";
  if (q.kind === "true_false") return "True or false?";
  return q.prompt;
}

/** Footer hint for keyboard users. */
export const KEY_HINTS: Record<QuestionKind, string> = {
  multiple_choice: "Press 1–4 to choose",
  numeric: "Type your answer",
  fill_blank: "Type the missing number",
  drag_order: "Drag, or use ▲ ▼ to move",
  number_line: "Use ← → to move the marker",
  fraction_shade: "Click parts or press 1–9",
  match_pairs: "Press 1–4, then A–D to pair",
  true_false: "Press T or F",
};
