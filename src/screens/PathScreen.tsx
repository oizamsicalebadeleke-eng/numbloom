import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { Pip } from "../components/Pip";
import { LevelNote, NeedsWater, PracticeCard } from "../components/practice";
import { DailyGoalCard, FreezeIcon, StreakBadge, StreakCard } from "../components/progress";
import { Button, InfiniteHeart, XpBadge } from "../components/ui";
import { pathLessons, units, type PathLesson } from "../content";
import { useApp } from "../stores/app";
import { usePractice, useProfile, useProgress } from "../stores/profile";
import { useSettings } from "../stores/settings";

type NodeStatus = "done" | "current" | "locked";

/** Horizontal offset that makes the path wind left and right. */
const wind = (i: number) => Math.round(Math.sin(i * 0.9) * 76);

export function PathScreen() {
  const { profile, completed, freezesJustUsed, dismissFreezeNotice } = useProfile();
  const { streak } = useProgress();
  const { dueSkills, leanFor } = usePractice();
  const go = useApp((s) => s.go);
  const [openId, setOpenId] = useState<string | null>(null);

  // Lessons unlock in order: the first lesson not yet done is "current".
  const firstOpen = pathLessons.findIndex((l) => !completed.has(l.lesson.id));
  const unitDone = firstOpen === -1;
  const status = (l: PathLesson): NodeStatus =>
    completed.has(l.lesson.id) ? "done" : l.index === firstOpen ? "current" : "locked";

  const doneCount = pathLessons.filter((l) => completed.has(l.lesson.id)).length;
  const unit = unitDone ? units.at(-1)! : pathLessons[firstOpen].unit;
  const unitLessons = pathLessons.filter((l) => l.unit.id === unit.id);
  const unitDoneCount = unitLessons.filter((l) => completed.has(l.lesson.id)).length;
  const { timersOn, setTimersOn } = useSettings();

  return (
    <div className="h-full flex flex-col">
      <header className="flex items-center justify-between px-8 py-4 border-b-2 border-mist bg-paper">
        <div className="flex items-center gap-2">
          <Pip size={34} />
          <span className="font-display text-3xl font-bold text-leaf">numbloom</span>
        </div>
        <div className="flex items-center gap-6">
          <StreakBadge />
          <XpBadge xp={profile?.totalXp ?? 0} />
          <InfiniteHeart />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-5xl gap-10 px-8 py-8">
          <main className="flex-1 max-w-lg mx-auto">
            {freezesJustUsed > 0 && (
              <div role="status" className="mb-6 flex items-center gap-3 rounded-2xl border-2 border-[#38bdf8] bg-[#e0f4fe] px-4 py-3">
                <FreezeIcon size={28} />
                <p className="flex-1">
                  You missed {freezesJustUsed === 1 ? "a day" : `${freezesJustUsed} days`}, so a streak freeze kept your{" "}
                  {streak.count}-day streak safe.
                </p>
                <button type="button" onClick={dismissFreezeNotice} className="font-display font-semibold text-[#0369a1] cursor-pointer">
                  OK
                </button>
              </div>
            )}
            <PracticeCard />
            {units.map((unit) => {
              const lessons = pathLessons.filter((l) => l.unit.id === unit.id);
              const unitComplete = lessons.every((l) => completed.has(l.lesson.id));
              return (
                <section key={unit.id} className="mb-6" aria-label={unit.title}>
                  <div className="rounded-3xl bg-leaf px-6 py-5 text-white shadow-[0_5px_0_var(--color-leaf-dark)]">
                    <p className="font-display text-sm uppercase tracking-widest text-leaf-light/80">{unit.title}</p>
                    <p className="font-display text-xl font-semibold mt-1">{unit.description}</p>
                  </div>

                  <ol className="relative mt-10 flex flex-col items-center gap-5 pb-10">
                    {lessons.map((l) => {
                      const s = status(l);
                      const firstOfSkill = l.skill.lessons[0].id === l.lesson.id;
                      const lessonNo = l.skill.lessons.findIndex((x) => x.id === l.lesson.id) + 1;
                      return (
                        <li
                          key={l.lesson.id}
                          // Each node is translated (own stacking context), so lift the open one above its neighbours.
                          className={`relative flex flex-col items-center w-full ${openId === l.lesson.id ? "z-20" : ""}`}
                        >
                          {firstOfSkill && (
                            <div
                              className="mb-4 mt-2 flex items-center gap-3 text-ink-soft w-full"
                              data-testid={`skill-${l.skill.id}`}
                              data-due={dueSkills.has(l.skill.id) || undefined}
                            >
                              <span className="h-0.5 flex-1 bg-mist" />
                              <span className="font-display font-semibold">
                                {l.skill.icon} {l.skill.title}
                                {dueSkills.has(l.skill.id) && <NeedsWater />}
                              </span>
                              <span className="h-0.5 flex-1 bg-mist" />
                            </div>
                          )}
                          <div className="relative" style={{ transform: `translateX(${wind(l.index)}px)` }}>
                            <PathNode
                              status={s}
                              label={l.lesson.title}
                              timed={!!l.lesson.timeLimitSec}
                              onClick={() => setOpenId(openId === l.lesson.id ? null : l.lesson.id)}
                            />
                            <AnimatePresence>
                              {openId === l.lesson.id && (
                                <LessonCard
                                  entry={l}
                                  status={s}
                                  lessonNo={lessonNo}
                                  lean={leanFor(l.skill.id)}
                                  onStart={() => go({ name: "lesson", lessonId: l.lesson.id })}
                                />
                              )}
                            </AnimatePresence>
                          </div>
                        </li>
                      );
                    })}
                    <li className="mt-4" style={{ transform: `translateX(${wind(lessons.at(-1)!.index + 1)}px)` }}>
                      <div
                        title="Unit checkpoint: coming in a later slice"
                        className={`flex h-24 w-24 items-center justify-center rounded-3xl border-4 text-5xl
                          ${unitComplete ? "border-sun-dark bg-sun" : "border-mist-dark bg-mist grayscale opacity-70"}`}
                      >
                        🏆
                      </div>
                    </li>
                  </ol>
                </section>
              );
            })}
          </main>

          <aside className="hidden lg:flex w-80 shrink-0 flex-col gap-5 self-start">
            <div className="rounded-3xl border-2 border-mist bg-paper p-5 flex items-center gap-4">
              <Pip size={70} mood={unitDone ? "cheer" : streak.atRisk ? "sad" : "idle"} />
              <p className="font-display text-lg font-semibold leading-snug">
                {unitDone
                  ? "Course complete. You're in full bloom!"
                  : doneCount === 0
                    ? "Hi! I'm Pip. Let's grow some math skills."
                    : streak.atRisk
                      ? "I'm thirsty! One lesson keeps our streak going."
                      : "Nice growing! Ready for the next one?"}
              </p>
            </div>
            <StreakCard />
            <DailyGoalCard />
            <div className="rounded-3xl border-2 border-mist bg-paper p-5">
              <p className="font-display font-semibold text-ink-soft uppercase text-sm tracking-wider">{unit.title}</p>
              <p className="font-display text-3xl font-bold mt-1">
                {unitDoneCount}
                <span className="text-ink-soft text-xl"> / {unitLessons.length} lessons</span>
              </p>
              <div className="mt-3 h-3 rounded-full bg-mist overflow-hidden">
                <div className="h-full bg-sun rounded-full" style={{ width: `${(unitDoneCount / unitLessons.length) * 100}%` }} />
              </div>
            </div>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-3xl border-2 border-mist bg-paper p-5">
              <span>
                <span className="block font-display font-semibold">Speed-round timers</span>
                <span className="text-sm text-ink-soft">Turn off to take every lesson at your own pace.</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={timersOn}
                onChange={(e) => setTimersOn(e.target.checked)}
                className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-mist-dark transition-colors
                  before:block before:h-5 before:w-5 before:translate-x-0.5 before:rounded-full before:bg-white before:transition-transform
                  checked:bg-leaf checked:before:translate-x-5.5"
                aria-label="Speed-round timers"
              />
            </label>
          </aside>
        </div>
      </div>
    </div>
  );
}

function PathNode({ status, label, timed, onClick }: { status: NodeStatus; label: string; timed: boolean; onClick: () => void }) {
  const styles: Record<NodeStatus, string> = {
    done: "bg-sun border-sun-dark shadow-[0_6px_0_var(--color-sun-dark)] text-ink",
    current: "bg-leaf border-leaf-dark shadow-[0_6px_0_var(--color-leaf-dark)] text-white",
    locked: "bg-mist border-mist-dark shadow-[0_6px_0_var(--color-mist-dark)] text-ink-soft/60",
  };
  return (
    <div className="relative">
      {status === "current" && (
        <motion.span
          className="absolute inset-0 rounded-full border-4 border-leaf-bright"
          animate={{ scale: [1, 1.35], opacity: [0.7, 0] }}
          transition={{ duration: 1.6, repeat: Infinity }}
        />
      )}
      <button
        type="button"
        onClick={onClick}
        aria-label={`${label} (${status === "done" ? "completed" : status})${timed ? ", speed round" : ""}`}
        data-status={status}
        className={`relative flex h-20 w-20 items-center justify-center rounded-full border-4 cursor-pointer
          transition-transform active:translate-y-1.5 active:shadow-none ${styles[status]}`}
      >
        {status === "done" && (
          <svg viewBox="0 0 24 24" width="38" height="38" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {status === "current" && (
          <svg viewBox="0 0 24 24" width="38" height="38" aria-hidden>
            <path d="M12 21V11" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            <path d="M12 13c-4 0-6-2.5-6-6 3.5 0 6 2 6 6zM12 11c0-4 2.5-6.5 6.5-6.5 0 4-2.5 6.5-6.5 6.5z" fill="currentColor" />
          </svg>
        )}
        {status === "locked" && (
          <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden>
            <rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="2.5" fill="none" />
          </svg>
        )}
      </button>
      {timed && (
        <span
          className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-coral-dark bg-coral text-white"
          title="Speed round"
          aria-hidden
        >
          <svg viewBox="0 0 24 24" width="15" height="15">
            <path d="M13 2L5 14h6l-1 8 8-12h-6l1-8z" fill="currentColor" />
          </svg>
        </span>
      )}
    </div>
  );
}

function LessonCard({
  entry,
  status,
  lessonNo,
  lean,
  onStart,
}: {
  entry: PathLesson;
  status: NodeStatus;
  lessonNo: number;
  lean: number;
  onStart: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.95 }}
      className={`absolute left-1/2 top-full z-10 mt-4 w-72 -translate-x-1/2 rounded-2xl p-4 text-left
        ${status === "locked" ? "bg-mist text-ink-soft" : "bg-leaf text-white"}`}
    >
      <p className="font-display text-xl font-semibold">{entry.lesson.title}</p>
      <p className="text-sm opacity-80 mt-0.5">
        {entry.skill.title} · Lesson {lessonNo} of {entry.skill.lessons.length}
      </p>
      {status === "locked" ? (
        <p className="mt-3 text-sm">Finish the lessons above to unlock this one.</p>
      ) : (
        <>
          <LevelNote lean={lean} />
          <Button variant={status === "done" ? "sun" : "ghost"} className={`mt-4 w-full ${status === "done" ? "" : "!text-leaf"}`} onClick={onStart} autoFocus>
            {status === "done" ? "Practice again" : "Start lesson"}
          </Button>
        </>
      )}
    </motion.div>
  );
}
