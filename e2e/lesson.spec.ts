import { expect, test, type Page } from "@playwright/test";

interface Q {
  id: string;
  kind: "multiple_choice" | "numeric";
  answer: string;
  choices?: string[];
}

/** Reads the current question through the dev-only window.__numbloom hook. */
async function currentQuestion(page: Page): Promise<Q | null> {
  return page.evaluate(() => {
    const w = window as unknown as { __numbloom: { session: { getState(): { lesson: { queue: { question: Q }[] } | null } } } };
    return w.__numbloom.session.getState().lesson?.queue[0]?.question ?? null;
  });
}

/** Answers with the keyboard only: digits pick a choice, typing fills the number field, Enter checks. */
async function answer(page: Page, q: Q, correct: boolean) {
  if (q.kind === "multiple_choice") {
    const choice = correct ? q.answer : q.choices!.find((c) => c !== q.answer)!;
    await page.keyboard.press(String(q.choices!.indexOf(choice) + 1));
  } else {
    await page.getByLabel("Your answer").fill(correct ? q.answer : "999");
  }
  await page.keyboard.press("Enter");
}

test("complete a lesson with one mistake, earn XP, unlock the next lesson", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("total-xp")).toHaveText("0 XP");
  await expect(page.locator("[data-status=current]")).toHaveCount(1);

  await page.getByRole("button", { name: /First sums \(current\)/ }).click();
  await page.getByRole("button", { name: "Start lesson" }).click();
  await expect(page.getByTestId("prompt")).toBeVisible();

  // First question: answer wrong on purpose.
  const missed = (await currentQuestion(page))!;
  await answer(page, missed, false);
  await expect(page.getByRole("status")).toContainText("Not quite");
  await page.keyboard.press("Enter");

  // Answer everything else right. The missed question must come back, marked "Second look".
  let sawRetry = false;
  for (let i = 0; i < 20; i++) {
    const q = await currentQuestion(page);
    if (!q) break;
    if (q.id === missed.id) {
      sawRetry = true;
      await expect(page.getByText("Second look")).toBeVisible();
    }
    await answer(page, q, true);
    await expect(page.getByRole("status")).not.toContainText("Not quite");
    await page.keyboard.press("Enter");
  }
  expect(sawRetry).toBe(true);

  // Summary: 7 of 8 right first time → 88%.
  await expect(page.getByText("Lesson complete!")).toBeVisible();
  await expect(page.getByTestId("summary-accuracy")).toHaveText("88%");
  const xp = Number((await page.getByTestId("summary-xp").textContent())!.replace("+", ""));
  expect(xp).toBeGreaterThanOrEqual(12); // 5 completion + 7 first-try (+3 if speedy)

  await page.keyboard.press("Enter");
  await expect(page.getByTestId("total-xp")).toHaveText(`${xp} XP`);
  await expect(page.getByRole("button", { name: /First sums \(completed\)/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Seed counting \(current\)/ })).toBeVisible();

  // Progress survives a restart.
  await page.reload();
  await expect(page.getByTestId("total-xp")).toHaveText(`${xp} XP`);
  await expect(page.getByRole("button", { name: /Seed counting \(current\)/ })).toBeVisible();
});

test("locked lessons can't be started, and quitting saves nothing", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Take away \(locked\)/ }).click();
  await expect(page.getByText("Finish the lessons above to unlock this one.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Start lesson" })).toHaveCount(0);

  await page.getByRole("button", { name: /First sums \(current\)/ }).click();
  await page.getByRole("button", { name: "Start lesson" }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").getByRole("button", { name: "Quit lesson" }).click();
  await expect(page.getByTestId("total-xp")).toHaveText("0 XP");
  await expect(page.getByRole("button", { name: /First sums \(current\)/ })).toBeVisible();
});

test("Check stays disabled until there's a valid answer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /First sums \(current\)/ }).click();
  await page.getByRole("button", { name: "Start lesson" }).click();
  const check = page.getByRole("button", { name: "Check" });
  await expect(check).toBeDisabled();
  const q = (await currentQuestion(page))!;
  if (q.kind === "numeric") await page.getByLabel("Your answer").fill("3");
  else await page.keyboard.press("2");
  await expect(check).toBeEnabled();
});
