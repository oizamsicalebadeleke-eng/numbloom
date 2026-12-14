import type { Page } from "@playwright/test";

export interface Q {
  id: string;
  kind: string;
  skillId: string;
  lean: number;
  prompt: string;
  answer: string;
  choices?: string[];
  items?: string[];
  left?: string[];
  right?: string[];
  parts?: number;
  min?: number;
  max?: number;
  step?: number;
}

type Hook = {
  sounds: string[];
  session: { getState(): { lesson: { queue: { question: Q }[] } | null } };
  openLesson(id: string): void;
};

/** Reads the current question through the dev-only window.__numbloom hook. */
export async function currentQuestion(page: Page): Promise<Q | null> {
  return page.evaluate(() => (window as unknown as { __numbloom: Hook }).__numbloom.session.getState().lesson?.queue[0]?.question ?? null);
}

export async function openLesson(page: Page, lessonId: string) {
  await page.evaluate((id) => (window as unknown as { __numbloom: Hook }).__numbloom.openLesson(id), lessonId);
  await page.getByTestId("prompt").waitFor();
}

const value = (s: string) => {
  const [n, d] = s.split("/").map(Number);
  return d ? n / d : n;
};

/** The question on screen now (not the one sliding out). */
export const live = (page: Page) => page.locator('[data-question="live"]');

const exactButton = (page: Page, testId: string, name: string) =>
  live(page).getByTestId(testId).and(live(page).getByRole("button", { name, exact: true }));

/** Answers the current question the way a learner would: with the real controls. */
export async function answer(page: Page, q: Q, correct: boolean) {
  switch (q.kind) {
    case "multiple_choice": {
      const choice = correct ? q.answer : q.choices!.find((c) => c !== q.answer)!;
      await page.keyboard.press(String(q.choices!.indexOf(choice) + 1));
      break;
    }
    case "numeric":
    case "fill_blank":
      await live(page).getByLabel("Your answer").fill(correct ? q.answer : "999");
      break;
    case "true_false": {
      const isTrue = (q.answer === "true") === correct;
      await page.keyboard.press(isTrue ? "t" : "f");
      break;
    }
    case "number_line": {
      const target = Math.round((value(q.answer) - q.min!) / q.step!);
      const steps = correct ? target : target === 0 ? 1 : target - 1;
      await page.keyboard.press("Home");
      for (let i = 0; i < steps; i++) await page.keyboard.press("ArrowRight");
      break;
    }
    case "fraction_shade": {
      const k = Math.round(value(q.answer) * q.parts!);
      const n = correct ? k : k < q.parts! ? k + 1 : k - 1;
      for (let i = 0; i < n; i++) await live(page).getByTestId(`part-${i}`).click();
      break;
    }
    case "match_pairs": {
      const pairs: [string, string][] = JSON.parse(q.answer);
      for (let i = 0; i < pairs.length; i++) {
        // Wrong: pair each left card with the next pair's right card.
        const right = correct ? pairs[i][1] : pairs[(i + 1) % pairs.length][1];
        await exactButton(page, "left-card", pairs[i][0]).click();
        await exactButton(page, "right-card", right).click();
      }
      break;
    }
    case "drag_order": {
      if (!correct) break; // it never starts in the right order, so leaving it is wrong
      const want: string[] = JSON.parse(q.answer);
      const order = [...q.items!];
      for (let i = 0; i < want.length; i++) {
        for (let j = order.indexOf(want[i]); j > i; j--) {
          await live(page).getByRole("button", { name: `Move ${want[i]} up`, exact: true }).click();
          [order[j - 1], order[j]] = [order[j], order[j - 1]];
        }
      }
      break;
    }
    default:
      throw new Error(`No answer helper for ${q.kind}`);
  }
}

/**
 * Plays the open lesson through the real controls and waits for the summary.
 * missFirst: answer the first question wrong once (then right when it comes back). Returns the
 * ids of every question seen, in order of first appearance.
 */
export async function playOpenLesson(
  page: Page,
  { missFirst = false, miss = missFirst ? 1 : 0 } = {},
): Promise<{ seen: Q[]; missed: Q[] }> {
  const seen: Q[] = [];
  const missed: Q[] = [];
  for (let i = 0; i < 40; i++) {
    const q = await currentQuestion(page);
    if (!q) break;
    const isNew = !seen.some((s) => s.id === q.id);
    if (isNew) seen.push(q);
    // Miss the first `miss` new questions once each; retries are answered right.
    const wrong = isNew && missed.length < miss;
    if (wrong) missed.push(q);
    await answer(page, q, !wrong);
    await page.keyboard.press("Enter");
    await page.getByTestId("feedback").waitFor();
    await page.keyboard.press("Enter");
  }
  await page.getByTestId("summary-xp").waitFor();
  return { seen, missed };
}

/** Plays a whole lesson correctly through the real controls and waits for the summary. */
export async function playLesson(page: Page, lessonId: string) {
  await openLesson(page, lessonId);
  return playOpenLesson(page);
}

/** Sounds played so far (newest last), from the dev hook. */
export async function soundsPlayed(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(window as unknown as { __numbloom: Hook }).__numbloom.sounds]);
}
