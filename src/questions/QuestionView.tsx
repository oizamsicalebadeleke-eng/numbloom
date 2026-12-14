import type { Question } from "../engine/types";
import { MultipleChoice } from "./MultipleChoice";
import { NumericInput } from "./NumericInput";
import type { QuestionViewProps } from "./types";

/** Picks the component for a question kind. New kinds get one line here. */
export function QuestionView(props: QuestionViewProps<Question>) {
  const { question } = props;
  switch (question.kind) {
    case "multiple_choice":
      return <MultipleChoice {...props} question={question} />;
    case "numeric":
      return <NumericInput {...props} question={question} />;
  }
}
