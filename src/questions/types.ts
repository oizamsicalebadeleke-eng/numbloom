import type { Question } from "../engine/types";

/** Every question type is a component with this shape. Grading lives in engine/grader, not here. */
export interface QuestionViewProps<Q extends Question = Question> {
  question: Q;
  value: string;
  onChange: (value: string) => void;
  /** null while answering; set once the answer has been checked. */
  result: { correct: boolean } | null;
}
