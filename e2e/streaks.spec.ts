import { expect, test, type Page } from "@playwright/test";
import { playLesson } from "./helpers";

/** A moment on a given day of December 2026 (browser local time). */
const at = (day: number, hour = 10) => new Date(2026, 11, day, hour, 0, 0);
const dayKey = (day: number) => `2026-12-${String(day).padStart(2, "0")}`;

async function onDay(page: Page, day: number, hour?: number) {
  await page.clock.setFixedTime(at(day, hour));
  await page.goto("/");
  await page.getByTestId("streak").waitFor();
}

/** Seed history straight into the browser save (same shape LocalRepo writes). */
async function seed(page: Page, activeDays: number[], freezesOwned = 0) {
  await page.evaluate(
    ({ days, freezesOwned }) => {
      const completions = days.map((day, i) => ({
        id: `seed-${i}`, lessonId: "add-10-1", day, xp: 12, completedAt: `${day}T10:00:00.000Z`, attempts: [],
      }));
      localStorage.setItem("numbloom:v1", JSON.stringify({
        profile: { id: "p1", displayName: "Learner", createdAt: "2026-11-01T00:00:00Z", dailyGoalXp: 20, freezesOwned },
        completions,
        frozenDays: [],
      }));
    },
    { days: activeDays.map(dayKey), freezesOwned },
  );
}

test("streak grows day by day, survives until the day ends, and breaks after a missed day", async ({ page }) => {
  await onDay(page, 1);
  await expect(page.getByTestId("streak")).toHaveText("0");
  await playLesson(page, "add-10-1");
  await expect(page.getByTestId("summary-streak")).toContainText("Streak started!");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("streak")).toHaveText("1");

  // Next day, before a lesson: still 1, but Pip is worried.
  await onDay(page, 2);
  await expect(page.getByTestId("streak")).toHaveText("1");
  await expect(page.getByText("I'm thirsty!")).toBeVisible();
  await playLesson(page, "add-10-1");
  await expect(page.getByTestId("summary-streak")).toContainText("2-day streak");

  // A second lesson the same day doesn't add to it.
  await page.keyboard.press("Enter");
  await playLesson(page, "add-10-2");
  await expect(page.getByTestId("summary-streak")).toContainText("Already watered today.");

  // Skip day 3 entirely, with no freezes: gone.
  await onDay(page, 4);
  await expect(page.getByTestId("streak")).toHaveText("0");
});

test("a lesson at 1:30am still counts for the day before", async ({ page }) => {
  await onDay(page, 5);
  await seed(page, [4]);
  await onDay(page, 6, 1); // 1am on the 6th: still "the 5th"
  await playLesson(page, "add-10-1");
  await expect(page.getByTestId("summary-streak")).toContainText("2-day streak");
});

test("7 days earns a freeze, and the freeze saves the streak after a missed day", async ({ page }) => {
  await onDay(page, 6);
  await seed(page, [1, 2, 3, 4, 5, 6]);
  await onDay(page, 7);
  await expect(page.getByTestId("streak")).toHaveText("6");
  await playLesson(page, "add-10-1");
  await expect(page.getByTestId("summary-streak")).toContainText("7-day streak");
  await expect(page.getByTestId("freeze-earned")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("freezes")).toContainText("1 of 2");

  // Miss day 8. Open the app on day 9: the freeze is spent and the streak lives.
  await onDay(page, 9);
  await expect(page.getByRole("status").filter({ hasText: "streak freeze kept your 7-day streak safe" })).toBeVisible();
  await expect(page.getByTestId("streak")).toHaveText("7");
  await expect(page.getByTestId("freezes")).toContainText("0 of 2");
  await expect(page.locator('[data-mark="frozen"]')).toHaveCount(1);

  // Reloading doesn't spend it twice.
  await onDay(page, 9);
  await expect(page.getByTestId("freezes")).toContainText("0 of 2");

  await playLesson(page, "add-10-1");
  await expect(page.getByTestId("summary-streak")).toContainText("8-day streak");
});

test("two missed days with one freeze: the streak is lost and the freeze is kept", async ({ page }) => {
  await onDay(page, 5);
  await seed(page, [3, 4, 5], 1);
  await onDay(page, 8);
  await expect(page.getByTestId("streak")).toHaveText("0");
  await expect(page.getByTestId("freezes")).toContainText("1 of 2");
});

test("daily goal: pick one, reach it, and it's remembered", async ({ page }) => {
  await onDay(page, 10);
  await page.getByRole("radio", { name: /Easy/ }).click();
  await expect(page.getByTestId("goal-progress")).toHaveText("0 / 10 XP");
  await playLesson(page, "add-10-1");
  await expect(page.getByTestId("summary-goal")).toContainText("Daily goal reached!");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("goal-card")).toContainText("Goal reached");

  await onDay(page, 10);
  await expect(page.getByRole("radio", { name: /Easy/ })).toHaveAttribute("aria-checked", "true");
  // A new day starts the goal from zero.
  await onDay(page, 11);
  await expect(page.getByTestId("goal-progress")).toHaveText("0 / 10 XP");
});
