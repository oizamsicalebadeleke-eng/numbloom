import { expect, test } from "@playwright/test";
import { answer, currentQuestion, live, openLesson } from "./helpers";

/** One lesson per question type (some lessons cover two). */
const LESSONS: { kind: string; lessonId: string }[] = [
  { kind: "multiple_choice", lessonId: "add-10-1" },
  { kind: "numeric", lessonId: "add-10-1" },
  { kind: "fill_blank", lessonId: "missing-1" },
  { kind: "drag_order", lessonId: "order-20-1" },
  { kind: "number_line", lessonId: "frac-line-2" },
  { kind: "fraction_shade", lessonId: "frac-intro-1" },
  { kind: "match_pairs", lessonId: "frac-equiv-1" },
  { kind: "true_false", lessonId: "facts-2" },
];

for (const { kind, lessonId } of LESSONS) {
  test(`${kind}: wrong answer is caught and comes back, right answers finish the lesson`, async ({ page }) => {
    await page.goto("/");
    await openLesson(page, lessonId);

    // Skip ahead to a question of this kind by answering the others correctly.
    let q = (await currentQuestion(page))!;
    for (let guard = 0; q.kind !== kind && guard < 12; guard++) {
      await answer(page, q, true);
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      q = (await currentQuestion(page))!;
    }
    expect(q.kind).toBe(kind);

    // Wrong, through the real controls.
    await answer(page, q, false);
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("feedback")).toContainText("Correct answer:");
    await page.keyboard.press("Enter");

    // Everything else right, including the requeued one.
    let sawRetry = false;
    for (let i = 0; i < 25; i++) {
      const next = await currentQuestion(page);
      if (!next) break;
      if (next.id === q.id) sawRetry = true;
      await answer(page, next, true);
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("feedback"), `${next.kind} ${next.id} should be right`).not.toContainText("Correct answer:");
      await page.keyboard.press("Enter");
    }
    expect(sawRetry).toBe(true);
    await expect(page.getByText(/Lesson complete!|Perfect lesson!/)).toBeVisible();
  });
}

test("drag order works with a real mouse drag", async ({ page }) => {
  await page.goto("/");
  await openLesson(page, "order-20-1");
  let q = (await currentQuestion(page))!;
  while (q.kind !== "drag_order") {
    await answer(page, q, true);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    q = (await currentQuestion(page))!;
  }
  const items = live(page).getByTestId("order-item");
  const first = await items.first().textContent();
  await items.first().getByRole("button", { name: /^Drag / }).hover();
  await page.mouse.down();
  const box = (await items.last().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(items.last()).toContainText(first!.replace(/[▲▼]/g, "").trim());
});

test("speed round: the timer runs out and counts as a miss", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await openLesson(page, "facts-2");
  await expect(page.getByTestId("timer")).toBeVisible();
  await page.clock.runFor(9000);
  await expect(page.getByTestId("feedback")).toContainText("Time's up!");
});

test("speed round: timers can be switched off", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("switch", { name: "Speed-round timers" }).uncheck();
  await openLesson(page, "facts-2");
  await expect(page.getByTestId("timer")).toHaveCount(0);
  // The setting survives a reload.
  await page.reload();
  await expect(page.getByRole("switch", { name: "Speed-round timers" })).not.toBeChecked();
});

test("the number field accepts mixed numbers like 1 1/2", async ({ page }) => {
  await page.goto("/");
  // Grading of "1 1/2" is unit-tested; this guards the input field: it must accept spaces and slashes.
  await openLesson(page, "add-10-1");
  let q = (await currentQuestion(page))!;
  while (q.kind !== "numeric") {
    await answer(page, q, true);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    q = (await currentQuestion(page))!;
  }
  await live(page).getByLabel("Your answer").fill("1 1/2");
  await expect(page.getByLabel("Your answer")).toHaveValue("1 1/2");
  await expect(page.getByRole("button", { name: "Check" })).toBeEnabled();
});
