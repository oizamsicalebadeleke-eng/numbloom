import { expect, test, type Page } from "@playwright/test";
import { playLesson, soundsPlayed } from "./helpers";

// Day keys like the app's: local date, rolling over at 3am.
const dayKey = (d: Date) => {
  const s = new Date(d.getTime() - 3 * 3600_000);
  return `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, "0")}-${String(s.getDate()).padStart(2, "0")}`;
};
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const weekOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
const today = () => dayKey(new Date());

async function seed(page: Page, save: { days: { day: string; xp: number }[]; leagueWeeks?: unknown[] }) {
  await page.goto("/");
  await page.evaluate((save) => {
    localStorage.setItem("numbloom:v1", JSON.stringify({
      profile: { id: "p1", displayName: "Learner", createdAt: "2026-01-01T00:00:00Z", dailyGoalXp: 20, freezesOwned: 0 },
      completions: save.days.map((d, i) => ({
        id: `s${i}`, lessonId: "add-10-1", day: d.day, xp: d.xp, accuracy: 1, perfect: false,
        completedAt: `${d.day}T12:00:00.000Z`, attempts: [],
      })),
      frozenDays: [], cards: {}, leagueWeeks: save.leagueWeeks ?? [], achievements: {},
    }));
  }, save);
  await page.reload();
  await page.getByTestId("streak").waitFor();
}

test("you join this week's Seed League by finishing a lesson", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("league-badge")).toHaveText(/Seed/);
  await expect(page.getByTestId("league-card")).toContainText("Not joined yet");
  await page.getByTestId("league-badge").click();
  await expect(page.getByTestId("league-name")).toHaveText("Seed League");
  await expect(page.getByText("Finish a lesson to join this week")).toBeVisible();
  await expect(page.locator('[data-testid="league-row"], [data-testid="league-you"]')).toHaveCount(20);
  await expect(page.locator('[data-zone="demote"]')).toHaveCount(0); // nobody drops out of the first league
  await page.keyboard.press("Escape");

  await playLesson(page, "add-10-1");
  const xp = Number((await page.getByTestId("summary-xp").textContent())!.replace("+", ""));
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("league-card")).toContainText(/\d+(st|nd|rd|th) place/);
  await page.getByTestId("league-card").getByRole("button", { name: "View league" }).click();
  await expect(page.getByTestId("league-you")).toContainText(`${xp} XP`);
  await page.getByRole("button", { name: "Back to path" }).click();
  await expect(page.getByTestId("practice-card")).toBeVisible();
});

test("a big week gets you promoted when the week ends, once", async ({ page }) => {
  const lastWeek = addDays(weekOf(today()), -7);
  await seed(page, { days: [{ day: addDays(lastWeek, 2), xp: 3000 }] });

  const notice = page.getByTestId("league-notice");
  await expect(notice).toHaveAttribute("data-outcome", "promoted");
  await expect(notice).toContainText("finished 1st in Seed League and moved up to Sprout League");
  await expect(page.getByTestId("league-badge")).toHaveText(/Sprout/);
  expect(await soundsPlayed(page)).toContain("promote");

  await page.getByTestId("league-badge").click();
  await expect(page.getByTestId("league-name")).toHaveText("Sprout League");
  await expect(page.getByRole("region", { name: "Past weeks" })).toContainText("1st · moved up ▲");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "View all" }).click();
  await expect(page.getByTestId("achievement-moving-up")).toHaveAttribute("data-unlocked", "true");
  await expect(page.getByTestId("achievement-top-of-the-bunch")).toHaveAttribute("data-unlocked", "true");
  await page.keyboard.press("Escape");

  await notice.getByRole("button", { name: "OK" }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await page.getByTestId("streak").waitFor();
  await expect(page.getByTestId("league-notice")).toHaveCount(0);
  await expect(page.getByTestId("league-badge")).toHaveText(/Sprout/);
});

test("a quiet week in a higher league moves you down; a week you skip changes nothing", async ({ page }) => {
  const thisWeek = weekOf(today());
  await seed(page, {
    days: [{ day: addDays(thisWeek, -7), xp: 5 }],
    leagueWeeks: [{ week: addDays(thisWeek, -21), tier: 2, rank: 2, xp: 900, outcome: "promoted" }],
  });
  // Three weeks ago: promoted to Bloom. Two weeks ago: skipped. Last week: 5 XP in Bloom.
  await expect(page.getByTestId("league-notice")).toHaveAttribute("data-outcome", "demoted");
  await expect(page.getByTestId("league-notice")).toContainText("in Bloom League");
  await expect(page.getByTestId("league-badge")).toHaveText(/Bud/);
});
