import { expect, test, type Page } from "@playwright/test";

type Hook = { fakeUpdate(v: string | null): void; updateLog(): string[] | undefined };
const fakeUpdate = (page: Page, version: string | null) =>
  page.evaluate((v) => (window as unknown as { __numbloom: Hook }).__numbloom.fakeUpdate(v), version);
const updateLog = (page: Page) => page.evaluate(() => (window as unknown as { __numbloom: Hook }).__numbloom.updateLog());

test("the menu reaches league, achievements and settings, even in a narrow window", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 }); // sidebar hidden at this width
  await page.goto("/");
  await expect(page.getByTestId("league-card")).toBeHidden();

  for (const [item, heading] of [["League", "League"], ["Achievements", "Achievements"], ["Settings", "Settings"]]) {
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("menuitem", { name: item }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  }

  // Keyboard: open, Esc closes without navigating.
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test("settings: switches persist and the version is shown", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page.getByText(/^Numbloom \d+\.\d+\.\d+$/)).toBeVisible();
  await page.getByRole("switch", { name: "Sound effects" }).click();
  await page.getByRole("radio", { name: /Keen/ }).click();
  await page.reload();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page.getByRole("switch", { name: "Sound effects" })).not.toBeChecked();
  await expect(page.getByRole("radio", { name: /Keen/ })).toHaveAttribute("aria-checked", "true");
});

test("an available update is offered on the path and installs only when asked", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("update-banner")).toHaveCount(0);
  await fakeUpdate(page, "9.9.9");
  const banner = page.getByTestId("update-banner");
  await expect(banner).toContainText("Numbloom 9.9.9 is ready");
  expect(await updateLog(page)).toEqual([]);

  await banner.getByRole("button", { name: "Later" }).click();
  await expect(banner).toHaveCount(0);

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page.getByTestId("update-status")).toHaveText("Version 9.9.9 is ready to install.");
  await page.getByRole("button", { name: "Update and restart" }).click();
  await expect.poll(() => updateLog(page)).toEqual(["installed", "relaunched"]);
});

test("checking when up to date says so", async ({ page }) => {
  await page.goto("/");
  await fakeUpdate(page, null);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page.getByTestId("update-status")).toHaveText("You have the latest version.");
  await page.getByRole("button", { name: "Check for updates" }).click();
  await expect(page.getByTestId("update-status")).toHaveText("You have the latest version.");
});
