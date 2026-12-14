import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pip, type PipMood } from "../components/Pip";
import { Button, InfiniteHeart, Kbd, ProgressBar } from "../components/ui";
import { canSubmit } from "../engine/grader";
import { MAX_TRIES, currentQuestion, progress } from "../engine/lessonRunner";
import { scoreLesson } from "../engine/xp";
import { QuestionView } from "../questions/QuestionView";
import { useApp } from "../stores/app";
import { useProfile } from "../stores/profile";
import { useSession } from "../stores/session";

const PRAISE = ["Nice work!", "Spot on!", "You've got it!", "Blooming brilliant!", "Exactly right!", "Smooth!"];

export function LessonScreen({ lessonId }: { lessonId: string }) {
  const { lesson, answer, start, setAnswer, check, next, end, startedAt } = useSession();
  const recordLesson = useProfile((s) => s.recordLesson);
  const go = useApp((s) => s.go);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const saved = useRef(false);

  useEffect(() => {
    start(lessonId);
    saved.current = false;
  }, [lessonId, start]);

  const question = lesson ? currentQuestion(lesson) : null;
  const tries = lesson?.queue[0]?.tries ?? 0;
  const phase = lesson?.phase;
  const last = lesson?.last ?? null;
  const ready = !!question && phase === "answering" && canSubmit(question, answer);
  const praise = useMemo(() => PRAISE[Math.floor(Math.random() * PRAISE.length)], [lesson?.attempts.length]);

  // Lesson finished: score it, save it, show the summary. Guarded so it saves exactly once.
  useEffect(() => {
    if (!lesson || phase !== "done" || saved.current) return;
    saved.current = true;
    const score = scoreLesson(lesson.attempts, lesson.total, performance.now() - startedAt);
    void recordLesson({ lessonId, score, attempts: lesson.attempts }).then(() => {
      end();
      go({ name: "summary", lessonId, score });
    });
  }, [phase, lesson, lessonId, startedAt, recordLesson, end, go]);

  // Keyboard: Enter = check/continue, 1–4 = pick a choice, Esc = quit.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
      } else if (question?.kind === "multiple_choice" && phase === "answering") {
        const i = Number(e.key) - 1;
        if (i >= 0 && i < question.choices.length) setAnswer(question.choices[i]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, ready, question, confirmQuit, check, next, setAnswer]);

  if (!lesson || !question) {
    return <div className="h-full flex items-center justify-center"><Pip mood="cheer" /></div>;
  }

  const mood: PipMood = phase === "feedback" ? (last?.correct ? "happy" : "sad") : "idle";
  const retiring = phase === "feedback" && !last?.correct && tries >= MAX_TRIES;

  return (
    <div className="h-full flex flex-col">
      <div className="mx-auto flex w-full max-w-4xl items-center gap-5 px-8 pt-8">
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
        <ProgressBar value={progress(lesson)} />
        <InfiniteHeart />
      </div>

      <main className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${question.id}-${tries > 0 && phase === "answering" ? "retry" : ""}`}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.22 }}
            className="mx-auto flex max-w-4xl flex-col items-center gap-8 px-8 py-10"
          >
            <div className="flex w-full max-w-xl items-end gap-4">
              <Pip size={88} mood={mood} />
              <div className="relative mb-6 flex-1 rounded-2xl border-2 border-mist bg-paper px-5 py-4">
                <span className="absolute -left-2.5 bottom-4 h-4 w-4 rotate-45 border-b-2 border-l-2 border-mist bg-paper" />
                {tries > 0 && phase === "answering" && (
                  <span className="mb-1 inline-block rounded-full bg-sun-light px-2.5 py-0.5 text-xs font-display font-semibold uppercase tracking-wider text-sun-dark">
                    Second look
                  </span>
                )}
                <h1 className="font-display text-3xl font-semibold leading-snug" data-testid="prompt">
                  {question.prompt}
                </h1>
              </div>
            </div>
            <QuestionView
              question={question}
              value={answer}
              onChange={setAnswer}
              result={phase === "feedback" && last ? { correct: last.correct } : null}
            />
          </motion.div>
        </AnimatePresence>
      </main>

      <footer
        className={`border-t-2 transition-colors duration-200 ${
          phase === "feedback" ? (last?.correct ? "border-leaf-light bg-leaf-light" : "border-coral-light bg-coral-light") : "border-mist"
        }`}
      >
        <div className="mx-auto flex min-h-32 max-w-4xl items-center justify-between gap-6 px-8 py-6">
          {phase === "feedback" && last ? (
            <motion.div initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex-1" role="status">
              {last.correct ? (
                <p className="font-display text-3xl font-bold text-leaf">{praise}</p>
              ) : (
                <>
                  <p className="font-display text-2xl font-bold text-coral-dark">
                    Not quite. The answer is {question.answer}.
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
              {question.kind === "multiple_choice" ? <><Kbd>1</Kbd>–<Kbd>4</Kbd> to choose,</> : "Type your answer,"}
              <Kbd>Enter</Kbd> to check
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
