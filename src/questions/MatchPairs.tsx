import { useState } from "react";
import { Kbd } from "../components/ui";
import { parseList } from "../engine/grader";
import type { MatchPairsQuestion } from "../engine/types";
import type { QuestionViewProps } from "./types";
import { useKeys } from "./useKeys";

type Pair = [string, string];
type Side = "left" | "right";

/**
 * Colour per pair, by left-card position, so learners can see which cards they've joined.
 * No teal or coral here: those mean right and wrong once the answer is checked.
 */
const PAIR_TONES = [
  "border-sun-dark bg-sun-light",
  "border-[#8b7cf6] bg-[#ece9fe]",
  "border-[#38bdf8] bg-[#e0f4fe]",
  "border-[#f59e0b] bg-[#fdf0d9]",
  "border-[#84cc16] bg-[#eef8dc]",
];
const RIGHT_KEYS = ["a", "b", "c", "d", "e"];

/**
 * Pick a card on one side, then its partner on the other. Clicking a joined card un-joins it.
 * Checked all at once with the Check button, like every other question.
 */
export function MatchPairs({ question, value, onChange, result }: QuestionViewProps<MatchPairsQuestion>) {
  const locked = result !== null;
  const pairs = parseList<Pair>(value) ?? [];
  const [selected, setSelected] = useState<{ side: Side; text: string } | null>(null);
  const correct = new Map(parseList<Pair>(question.answer)!);

  const pairOf = (side: Side, text: string) => pairs.find((p) => p[side === "left" ? 0 : 1] === text);
  const save = (next: Pair[]) => onChange(next.length ? JSON.stringify(next) : "");

  const pick = (side: Side, text: string) => {
    if (locked) return;
    const existing = pairOf(side, text);
    if (existing && !selected) {
      save(pairs.filter((p) => p !== existing)); // un-join
      return;
    }
    if (!selected || selected.side === side) {
      setSelected(selected?.text === text ? null : { side, text });
      return;
    }
    const pair: Pair = side === "left" ? [text, selected.text] : [selected.text, text];
    // A card can only be in one pair: drop any pair that used either card.
    save([...pairs.filter((p) => p[0] !== pair[0] && p[1] !== pair[1]), pair]);
    setSelected(null);
  };

  useKeys((key) => {
    const li = Number(key) - 1;
    if (li >= 0 && li < question.left.length) pick("left", question.left[li]);
    const ri = RIGHT_KEYS.indexOf(key);
    if (ri >= 0 && ri < question.right.length) pick("right", question.right[ri]);
  }, !locked);

  const card = (side: Side, text: string, i: number) => {
    const pair = pairOf(side, text);
    const isSelected = selected?.side === side && selected.text === text;
    let tone = "border-mist bg-paper shadow-[0_4px_0_var(--color-mist)] hover:bg-white";
    if (pair) tone = PAIR_TONES[question.left.indexOf(pair[0]) % PAIR_TONES.length];
    if (isSelected) tone = "border-ink bg-white ring-4 ring-ink/15 -translate-y-1 shadow-[0_6px_0_var(--color-mist-dark)]";
    if (locked && pair) tone = correct.get(pair[0]) === pair[1] ? "border-leaf bg-leaf-light" : "border-coral bg-coral-light";
    return (
      <button
        key={text}
        type="button"
        disabled={locked}
        onClick={() => pick(side, text)}
        aria-pressed={isSelected || !!pair}
        aria-label={`${text}${pair ? `, matched with ${side === "left" ? pair[1] : pair[0]}` : ""}`}
        data-testid={`${side}-card`}
        className={`relative rounded-2xl border-2 py-5 font-display text-3xl font-semibold transition-colors cursor-pointer
          disabled:cursor-default ${tone}`}
      >
        <span className="absolute left-2.5 top-2.5"><Kbd>{side === "left" ? i + 1 : RIGHT_KEYS[i].toUpperCase()}</Kbd></span>
        {text}
      </button>
    );
  };

  return (
    <div className="grid w-full max-w-xl grid-cols-2 gap-x-10 gap-y-3">
      <div className="flex flex-col gap-3">{question.left.map((t, i) => card("left", t, i))}</div>
      <div className="flex flex-col gap-3">{question.right.map((t, i) => card("right", t, i))}</div>
    </div>
  );
}
