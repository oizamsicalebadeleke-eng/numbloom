import { expect, test, type Page } from "@playwright/test";
import { currentQuestion, openLesson, playOpenLesson } from "./helpers";

const DAY = 86_400_000;

interface SeedAnswer {
  templateId: string;
  skillId: string;
  correct: boolean;
}

/** Write a save straight into localStorage (the shape LocalRepo uses), then reload. */
async function seed(page: Page, lessons: { lessonId: string; daysAgo: number; answers: SeedAnswer[] }[]) {
  await page.goto("/");
  await page.evaluate(
    ({ lessons, DAY }) => {
      const completions = lessons.map((l, i) => {
        const at = new Date(Date.now() - l.daysAgo * DAY);
        return {
          id: `seed-${i}`, lessonId: l.lessonId, day: at.toISOString().slice(0, 10), xp: 10,
          completedAt: at.toISOString(),
          attempts: l.answers.map((a, j) => ({
            questionId: `${a.templateId}#${i * 100 + j}`, templateId: a.templateId, skillId: a.skillId,
            seed: i * 100 + j, lean: 0, given: "", correct: a.correct, firstTry: true, msTaken: 4000,
          })),
        };
      });
      localStorage.setItem("numbloom:v1", JSON.stringify({
        profile: { id: "p1", displayName: "Learner", createdAt: "2026-01-01T00:00:00Z", dailyGoalXp: 20, freezesOwned: 0 },
        completions, frozenDays: [], cards: {},
      }));
    },
    { lessons, DAY },
  );
  await page.reload();
  await page.getByTestId("streak").waitFor();
}

const add10 = (correct: boolean, n: number): SeedAnswer[] =>
  Array.from({ length: n }, () => ({ templateId: "add10-num", skillId: "add-10", correct }));

test("a missed question comes back in Fix mistakes, exactly as it was, and is then cleared", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("practice-card")).toHaveCount(0); // nothing practised yet

  await openLesson(page, "add-10-1");
  const { missed } = await playOpenLesson(page, { missFirst: true });
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("mistakes-count")).toHaveText("1 question to fix");
  await page.getByRole("button", { name: "Fix mistakes" }).click();
  await expect(page.getByTestId("lesson-kind")).toHaveText("Fix mistakes");
  const q = await currentQuestion(page);
  expect(q?.id).toBe(missed[0].id);
  expect(q?.prompt).toBe(missed[0].prompt);

  const { seen } = await playOpenLesson(page);
  expect(seen).toHaveLength(1);
  await expect(page.getByTestId("mistakes-fixed")).toHaveText(/You fixed 1 mistake\./);
  await expect(page.getByRole("heading", { name: "Mistakes mended!" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("mistakes-count")).toHaveText("Nothing to fix");
  await expect(page.getByRole("button", { name: "Fix mistakes" })).toBeDisabled();
});

test("missing it again in Fix mistakes keeps it on the list", async ({ page }) => {
  await page.goto("/");
  await openLesson(page, "add-10-1");
  await playOpenLesson(page, { missFirst: true });
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Fix mistakes" }).click();
  await playOpenLesson(page, { missFirst: true });
  await expect(page.getByTestId("mistakes-fixed")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("mistakes-count")).toHaveText("1 question to fix");
});

test("a skill practised days ago needs water; reviewing it waters it", async ({ page }) => {
  await seed(page, [{ lessonId: "add-10-1", daysAgo: 10, answers: add10(true, 8) }]);
  await expect(page.getByTestId("skill-add-10")).toHaveAttribute("data-due", "true");
  await expect(page.getByTestId("skill-add-10")).toContainText("needs water");
  await expect(page.getByTestId("review-due")).toHaveText("1 skill needs water");

  await page.getByRole("button", { name: "Start review" }).click();
  await expect(page.getByTestId("lesson-kind")).toHaveText("Review");
  const { seen } = await playOpenLesson(page);
  expect(seen).toHaveLength(10);
  expect(seen.every((q) => q.skillId === "add-10")).toBe(true);
  await expect(page.getByRole("heading", { name: "Skills watered!" })).toBeVisible();
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("review-due")).toHaveText("Everything's watered");
  await expect(page.getByTestId("skill-add-10")).not.toHaveAttribute("data-due");
  // Review lessons don't unlock or tick off anything on the path.
  await expect(page.getByRole("button", { name: /^First sums \(completed\)/ })).toHaveCount(1);
});

test("a skill practised today isn't due, but you can practise anyway", async ({ page }) => {
  await seed(page, [{ lessonId: "add-10-1", daysAgo: 0, answers: add10(true, 8) }]);
  await expect(page.getByTestId("review-due")).toHaveText("Everything's watered");
  await page.getByRole("button", { name: "Start review" }).click();
  await expect(page.getByTestId("lesson-kind")).toHaveText("Review");
});

test("struggling makes the next lesson gentler; cruising turns it up", async ({ page }) => {
  await seed(page, [{ lessonId: "add-10-1", daysAgo: 1, answers: [...add10(true, 4), ...add10(false, 6)] }]);
  await page.getByRole("button", { name: /\(current\)/ }).click();
  await expect(page.getByTestId("lesson-level")).toHaveAttribute("data-level", "gentle");
  await page.getByRole("button", { name: "Start lesson" }).click();
  expect((await currentQuestion(page))?.lean).toBe(-1);

  await seed(page, [{ lessonId: "add-10-1", daysAgo: 1, answers: add10(true, 10) }]);
  await page.getByRole("button", { name: /\(current\)/ }).click();
  await expect(page.getByTestId("lesson-level")).toHaveAttribute("data-level", "stretch");
  await page.getByRole("button", { name: "Start lesson" }).click();
  expect((await currentQuestion(page))?.lean).toBe(1);

  await seed(page, [{ lessonId: "add-10-1", daysAgo: 1, answers: [...add10(true, 8), ...add10(false, 2)] }]);
  await page.getByRole("button", { name: /\(current\)/ }).click();
  await expect(page.getByRole("button", { name: "Start lesson" })).toBeVisible();
  await expect(page.getByTestId("lesson-level")).toHaveCount(0);
});
