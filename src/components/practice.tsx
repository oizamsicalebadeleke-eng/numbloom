import { leanLabel } from "../engine/adaptive";
import { MISTAKES_ID, REVIEW_ID } from "../engine/practice";
import { useApp } from "../stores/app";
import { usePractice } from "../stores/profile";
import { Button } from "./ui";

export function WaterDrop({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d="M12 2.5C9 7 5.5 10.5 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10.5 15 7 12 2.5z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.5" />
      <path d="M9 15a3 3 0 0 0 3 3" stroke="white" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function Mend({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <circle cx="12" cy="12" r="9.5" fill="var(--color-coral)" stroke="var(--color-coral-dark)" strokeWidth="1.5" />
      <path d="M7.5 12.5l3 3 6-6.5" stroke="white" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Review (spaced repetition) and mistakes, above the path so it's there at every window size. */
export function PracticeCard() {
  const go = useApp((s) => s.go);
  const { dueSkills, practisedSkills, mistakes } = usePractice();
  if (practisedSkills === 0) return null;
  const due = dueSkills.size;

  return (
    <div data-testid="practice-card" className="mb-8 grid grid-cols-2 gap-3">
      <div className="flex flex-col gap-3 rounded-3xl border-2 border-mist bg-paper p-4">
        <div className="flex items-start gap-2.5">
          <WaterDrop size={26} />
          <div>
            <p className="font-display font-semibold leading-tight">Review</p>
            <p data-testid="review-due" className="text-sm text-ink-soft">
              {due ? `${plural(due, "skill")} need${due === 1 ? "s" : ""} water` : "Everything's watered"}
            </p>
          </div>
        </div>
        <Button
          variant={due ? "primary" : "ghost"}
          className="mt-auto w-full !py-2 text-base"
          aria-label="Start review"
          onClick={() => go({ name: "lesson", lessonId: REVIEW_ID })}
        >
          {due ? "Water them" : "Practice anyway"}
        </Button>
      </div>
      <div className="flex flex-col gap-3 rounded-3xl border-2 border-mist bg-paper p-4">
        <div className="flex items-start gap-2.5">
          <Mend size={26} />
          <div>
            <p className="font-display font-semibold leading-tight">Mistakes</p>
            <p data-testid="mistakes-count" className="text-sm text-ink-soft">
              {mistakes.length ? `${plural(mistakes.length, "question")} to fix` : "Nothing to fix"}
            </p>
          </div>
        </div>
        <Button
          variant={mistakes.length ? "coral" : "ghost"}
          className="mt-auto w-full !py-2 text-base"
          aria-label="Fix mistakes"
          disabled={!mistakes.length}
          onClick={() => go({ name: "lesson", lessonId: MISTAKES_ID })}
        >
          {mistakes.length ? "Fix them" : "All clear"}
        </Button>
      </div>
    </div>
  );
}

/** Shown on the path's skill dividers when FSRS says the skill is due. */
export function NeedsWater() {
  return (
    <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-[#e0f4fe] px-2 py-0.5 text-xs font-semibold text-[#0369a1]">
      <WaterDrop size={13} /> needs water
    </span>
  );
}

const LEVEL_TEXT = {
  gentle: "Gentler numbers: Pip is easing off while this sinks in.",
  stretch: "Bigger numbers: you're cruising, so Pip turned it up.",
} as const;

/** One line on the lesson card when adaptive difficulty has moved away from the default. */
export function LevelNote({ lean }: { lean: number }) {
  const label = leanLabel(lean);
  if (!label) return null;
  return (
    <p data-testid="lesson-level" data-level={label} className="mt-2 rounded-xl bg-white/15 px-2.5 py-1.5 text-sm">
      {label === "gentle" ? "🌱 " : "🔥 "}
      {LEVEL_TEXT[label]}
    </p>
  );
}
