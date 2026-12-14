import { AnimatePresence, motion, useIsPresent } from "framer-motion";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pip, type PipMood } from "../components/Pip";
import { Button, InfiniteHeart, Kbd, ProgressBar } from "../components/ui";
import { canSubmit, displayAnswer } from "../engine/grader";
import { MAX_TRIES, currentQuestion, progress } from "../engine/lessonRunner";
import { scoreLesson } from "../engine/xp";
import { KEY_HINTS, QuestionView, bubbleText } from "../questions/QuestionView";
import { planLesson } from "../lessonPlans";
import { play } from "../sound";
import { useApp } from "../stores/app";
import { useProfile } from "../stores/profile";
import { useSession } from "../stores/session";
import { useSettings } from "../stores/settings";

/** Consecutive first-try answers before Pip starts counting the combo. */
const COMBO_FROM = 3;

const PRAISE = ["Nice work!", "Spot on!", "You've got it!", "Blooming brilliant!", "Exactly right!", "Smooth!"];

export function LessonScreen({ lessonId }: { lessonId: string }) {
  const { lesson, answer, start, setAnswer, check, next, end, startedAt, timeLimitSec, kind, title } = useSession();
  const timersOn = useSettings((s) => s.timersOn);
  const recordLesson = useProfile((s) => s.recordLesson);
  const go = useApp((s) => s.go);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const saved = useRef(false);

  useEffect(() => {
    const plan = planLesson(lessonId);
    // Nothing to practise (e.g. every mistake already fixed): back to the path.
    if (!plan) return go({ name: "path" });
    start(plan);
    saved.current = false;
  }, [lessonId, start, go]);

  const question = lesson ? currentQuestion(lesson) : null;
  const tries = lesson?.queue[0]?.tries ?? 0;
  const phase = lesson?.phase;
  const last = lesson?.last ?? null;
  const ready = !!question && phase === "answering" && canSubmit(question, answer);
  const attemptCount = lesson?.attempts.length ?? 0;
  // Right first time, several in a row: Pip gets excited and the chime climbs.
  const combo = useMemo(() => {
    const attempts = lesson?.attempts ?? [];
    let n = 0;
    for (let i = attempts.length - 1; i >= 0 && attempts[i].correct && attempts[i].firstTry; i--) n++;
    return n;
  }, [lesson?.attempts]);
  const praise = useMemo(
    () => (combo >= COMBO_FROM ? `${combo} in a row!` : PRAISE[attemptCount % PRAISE.length]),
    [attemptCount, combo],
  );

  useEffect(() => {
    if (phase === "feedback" && last) play(last.correct ? "correct" : "wrong", combo);
    // Only when an answer is checked: attemptCount changes exactly then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptCount]);
  const limit = timersOn ? timeLimitSec : null;
  const { remaining, timedOut } = useQuestionTimer(limit, phase === "answering", `${question?.id}:${attemptCount}`, check);

  // Lesson finished: score it, save it, show the summary. Guarded so it saves exactly once.
  useEffect(() => {
    if (!lesson || phase !== "done" || saved.current) return;
    saved.current = true;
    const score = scoreLesson(lesson.attempts, lesson.total, performance.now() - startedAt);
    void recordLesson({ lessonId, score, attempts: lesson.attempts }).then((outcome) => {
      end();
      go({ name: "summary", lessonId, score, outcome });
    });
  }, [phase, lesson, lessonId, startedAt, recordLesson, end, go]);

  // Enter = check/continue, Esc = quit. Question components handle their own keys.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return; // e.g. dnd-kit used the key to drop a card
      if (confirmQuit) {
        if (e.key === "Escape") setConfirmQuit(false);
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (phase === "feedback") next();
        else if (ready) check();
      } else if (e.key === "Escape") {
        setConfirmQuit(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, ready, confirmQuit, check, next]);

  if (!lesson || !question) {
    return <div className="h-full flex items-center justify-center"><Pip mood="cheer" /></div>;
  }

  const mood: PipMood =
    phase === "feedback" ? (last?.correct ? (combo >= COMBO_FROM ? "cheer" : "happy") : "sad") : "idle";
  const retiring = phase === "feedback" && !last?.correct && tries >= MAX_TRIES;

  return (
    <div className="h-full flex flex-col">
      <div className="mx-auto w-full max-w-4xl px-8 pt-8">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => setConfirmQuit(true)}
            aria-label="Leave lesson"
            className="text-mist-dark hover:text-ink-soft cursor-pointer"
          >
            <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </button>
          {kind !== "path" && (
            <span
              data-testid="lesson-kind"
              className={`shrink-0 rounded-full px-3 py-1 font-display text-sm font-semibold
                ${kind === "review" ? "bg-[#e0f4fe] text-[#0369a1]" : "bg-coral/15 text-coral-dark"}`}
            >
              {title}
            </span>
          )}
          <ProgressBar value={progress(lesson)} />
          <InfiniteHeart />
        </div>
        {limit && <TimerBar remaining={phase === "answering" ? remaining : null} seconds={limit} />}
      </div>

      <main className="flex-1 overflow-y-auto">
        {/* popLayout, not "wait": the next question mounts (and takes keys) immediately while the old one slides out. */}
        <AnimatePresence mode="popLayout" initial={false}>
          <QuestionSlide key={`${question.id}-${tries > 0 && phase === "answering" ? "retry" : ""}`}>
            <div className="flex w-full max-w-2xl items-end gap-4">
              <Pip size={88} mood={mood} />
              <div className="relative mb-6 flex-1 rounded-2xl border-2 border-mist bg-paper px-5 py-4">
                <span className="absolute -left-2.5 bottom-4 h-4 w-4 rotate-45 border-b-2 border-l-2 border-mist bg-paper" />
                {tries > 0 && phase === "answering" && (
                  <span className="mb-1 inline-block rounded-full bg-sun-light px-2.5 py-0.5 text-xs font-display font-semibold uppercase tracking-wider text-sun-dark">
                    Second look
                  </span>
                )}
                <h1 className="font-display text-3xl font-semibold leading-snug" data-testid="prompt">
                  {bubbleText(question)}
                </h1>
              </div>
            </div>
            <QuestionView
              question={question}
              value={answer}
              onChange={setAnswer}
              result={phase === "feedback" && last ? { correct: last.correct } : null}
            />
          </QuestionSlide>
        </AnimatePresence>
      </main>

      <footer
        className={`border-t-2 transition-colors duration-200 ${
          phase === "feedback" ? (last?.correct ? "border-leaf-light bg-leaf-light" : "border-coral-light bg-coral-light") : "border-mist"
        }`}
      >
        <div className="mx-auto flex min-h-32 max-w-4xl items-center justify-between gap-6 px-8 py-6">
          {phase === "feedback" && last ? (
            <motion.div initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex-1" role="status" data-testid="feedback">
              {last.correct ? (
                <p className="font-display text-3xl font-bold text-leaf" data-combo={combo >= COMBO_FROM ? combo : undefined}>
                  {praise}
                  {combo >= COMBO_FROM && " 🔥"}
                </p>
              ) : (
                <>
                  <p className="font-display text-2xl font-bold text-coral-dark">
                    {timedOut ? "Time's up!" : "Not quite."} Correct answer: {displayAnswer(question)}
                  </p>
                  <p className="mt-1 text-ink">{question.explain}</p>
                  <p className="mt-1 text-sm text-ink-soft">
                    {retiring ? "We'll practise this one again later." : "This one will come back around. You've got this."}
                  </p>
                </>
              )}
            </motion.div>
          ) : (
            <p className="hidden md:flex items-center gap-2 text-sm text-ink-soft">
              {KEY_HINTS[question.kind]}, <Kbd>Enter</Kbd> to check
            </p>
          )}
          {phase === "feedback" ? (
            <Button variant={last?.correct ? "primary" : "coral"} onClick={next} autoFocus>
              Continue
            </Button>
          ) : (
            <Button onClick={check} disabled={!ready}>
              Check
            </Button>
          )}
        </div>
      </footer>

      <AnimatePresence>
        {confirmQuit && (
          <motion.div
            className="fixed inset-0 z-20 flex items-center justify-center bg-ink/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              className="flex w-96 flex-col items-center gap-4 rounded-3xl bg-paper p-8 text-center"
              role="dialog"
              aria-label="Quit lesson?"
            >
              <Pip mood="sad" size={90} />
              <p className="font-display text-2xl font-semibold">Leave this lesson?</p>
              <p className="text-ink-soft">Your progress in this lesson won't be saved.</p>
              <Button className="w-full" onClick={() => setConfirmQuit(false)} autoFocus>
                Keep going
              </Button>
              <button
                type="button"
                className="font-display font-semibold uppercase tracking-wide text-coral-dark cursor-pointer"
                onClick={() => {
                  end();
                  go({ name: "path" });
                }}
              >
                Quit lesson
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Speed-round countdown. Restarts for every question shown; when it hits zero it checks
 * whatever is answered so far (an empty answer counts as wrong, and the question comes back).
 */
function useQuestionTimer(limitSec: number | null, running: boolean, questionKey: string, onExpire: () => void) {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const expire = useRef(onExpire);
  expire.current = onExpire;

  useEffect(() => {
    if (!limitSec || !running) return;
    setTimedOut(false);
    setRemaining(1);
    const deadline = performance.now() + limitSec * 1000;
    const id = setInterval(() => {
      const left = (deadline - performance.now()) / (limitSec * 1000);
      if (left > 0) return setRemaining(left);
      clearInterval(id);
      setRemaining(0);
      setTimedOut(true);
      expire.current();
    }, 100);
    return () => clearInterval(id);
  }, [limitSec, running, questionKey]);

  return { remaining, timedOut };
}

function TimerBar({ remaining, seconds }: { remaining: number | null; seconds: number }) {
  const fraction = remaining ?? 0;
  return (
    <div className="mt-3 flex items-center gap-3 pl-12 pr-16" data-testid="timer">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden className="text-ink-soft">
        <circle cx="12" cy="13" r="8" stroke="currentColor" strokeWidth="2.5" fill="none" />
        <path d="M12 13V9M10 3h4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <div
        className="h-2 flex-1 overflow-hidden rounded-full bg-mist"
        role="timer"
        aria-label={`${Math.ceil(fraction * seconds)} seconds left`}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-100 ease-linear ${fraction < 0.3 ? "bg-coral" : "bg-sun"}`}
          style={{ width: `${fraction * 100}%` }}
        />
      </div>
    </div>
  );
}

/**
 * One question sliding in. While the previous one slides out it is made inert, so it can't take
 * focus or clicks and screen readers skip it. Only the live question carries data-question="live".
 */
function QuestionSlide({ children }: { children: ReactNode }) {
  const isPresent = useIsPresent();
  const ref = useRef<HTMLDivElement>(null);
  // A leaving question must give up focus, or the next question's shortcuts would type into it.
  useEffect(() => {
    const active = document.activeElement;
    if (!isPresent && active instanceof HTMLElement && ref.current?.contains(active)) active.blur();
  }, [isPresent]);
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -40 }}
      transition={{ duration: 0.22 }}
      inert={!isPresent}
      data-question={isPresent ? "live" : "leaving"}
      className="mx-auto flex max-w-4xl flex-col items-center gap-8 px-8 py-8"
    >
      {children}
    </motion.div>
  );
}
