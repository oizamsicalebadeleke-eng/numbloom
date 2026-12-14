import { expect, test } from "@playwright/test";
import { playLesson, playOpenLesson, soundsPlayed } from "./helpers";

const trophy = (page: import("@playwright/test").Page, unit: string) =>
  page.getByRole("button", { name: new RegExp(`^${unit}.* checkpoint`) });

test("testing out of unit 1 ticks off every lesson and opens unit 2", async ({ page }) => {
  await page.goto("/");
  await expect(trophy(page, "Unit 1")).toHaveAttribute("data-state", "testout");
  await expect(trophy(page, "Unit 2")).toHaveAttribute("data-state", "locked");
  await trophy(page, "Unit 1").click();
  await page.getByRole("button", { name: "Test out", exact: true }).click();
  await expect(page.getByTestId("lesson-kind")).toHaveText("Test out");

  const { seen } = await playOpenLesson(page);
  expect(seen).toHaveLength(15);
  expect(new Set(seen.map((q) => q.skillId)).size).toBe(7); // every skill in the unit
  await expect(page.getByRole("heading", { name: "Checkpoint passed! 🏆" })).toBeVisible();
  await expect(page.getByTestId("confetti")).toBeAttached();
  const unlocked = page.getByTestId("achievement-unlocked");
  await expect(unlocked.filter({ hasText: "Trophy Case" })).toHaveCount(1);
  await expect(unlocked.filter({ hasText: "Full Bed" })).toHaveCount(1);
  await page.keyboard.press("Enter");

  const unit1 = page.getByRole("region", { name: "Unit 1 · Add & Subtract" });
  await expect(unit1.getByRole("button", { name: /\(completed\)/ })).toHaveCount(10);
  await expect(trophy(page, "Unit 1")).toHaveAttribute("data-state", "passed");
  await expect(trophy(page, "Unit 2")).toHaveAttribute("data-state", "testout");
  await expect(page.getByRole("region", { name: "Unit 2 · Fractions" }).getByRole("button", { name: /\(current\)/ })).toHaveCount(1);
});

test("missing the pass mark changes nothing on the path", async ({ page }) => {
  await page.goto("/");
  await trophy(page, "Unit 1").click();
  await page.getByRole("button", { name: "Test out", exact: true }).click();
  await playOpenLesson(page, { miss: 4 }); // 11 of 15 = 73%
  await expect(page.getByRole("heading", { name: "Not quite this time" })).toBeVisible();
  await expect(page.getByText("You scored 73% and need 80%")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(trophy(page, "Unit 1")).toHaveAttribute("data-state", "testout");
  await expect(page.getByRole("button", { name: /^First sums \(current\)/ })).toHaveCount(1);
});

test("first lesson: achievements unlock with a sound, and show on the achievements screen", async ({ page }) => {
  await page.goto("/");
  await playLesson(page, "add-10-1");
  const unlocked = page.getByTestId("achievement-unlocked");
  await expect(unlocked).toHaveCount(2);
  await expect(unlocked.nth(0)).toContainText("First Sprout");
  await expect(unlocked.nth(1)).toContainText("Clean Sweep");
  await expect.poll(() => soundsPlayed(page)).toContain("unlock");
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("achievements-card")).toContainText("2 / 16");
  await page.getByRole("button", { name: "View all" }).click();
  await expect(page.getByTestId("achievements-count")).toHaveText("2 of 16 unlocked");
  await expect(page.getByTestId("achievement-green-thumb")).toContainText("1 / 25");
  await expect(page.getByTestId("achievement-green-thumb")).not.toHaveAttribute("data-unlocked");
});

test("Pip counts combos, the chime plays, and the sound switch silences it", async ({ page }) => {
  await page.goto("/");
  await playLesson(page, "add-10-1");
  const sounds = await soundsPlayed(page);
  expect(sounds.filter((s) => s === "correct")).toHaveLength(8);
  expect(sounds).toContain("complete");
  await page.keyboard.press("Enter");

  await page.getByRole("switch", { name: "Sound effects" }).click();
  const before = (await soundsPlayed(page)).length;
  await playLesson(page, "add-10-2");
  expect(await soundsPlayed(page)).toHaveLength(before);
  await page.keyboard.press("Enter");
  await page.reload();
  await expect(page.getByRole("switch", { name: "Sound effects" })).not.toBeChecked();
});

test("three right in a row and Pip cheers", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => (window as unknown as { __numbloom: { openLesson(id: string): void } }).__numbloom.openLesson("add-10-1"));
  const { answer, currentQuestion } = await import("./helpers");
  for (let i = 1; i <= 3; i++) {
    await answer(page, (await currentQuestion(page))!, true);
    await page.keyboard.press("Enter");
    const feedback = page.getByTestId("feedback");
    if (i < 3) await expect(feedback).not.toContainText("in a row");
    else await expect(feedback).toContainText("3 in a row! 🔥");
    if (i < 3) await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("img", { name: "Pip the sprout looks cheer" }).first()).toBeVisible();
});
