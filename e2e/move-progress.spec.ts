import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures";
import { openFresh, visible } from "./helpers";

const NEW_SITE_URL = "https://geomaster.nhihadhassan.ca";
const OLD_SITE_URL = "https://geo-master-livid.vercel.app";

const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
  .toISOString()
  .slice(0, 10);
const country = (correct: number) => ({
  correct,
  assisted: 0,
  missed: 1,
  lastSeenAt: 1_700_000_000_000,
  lastResult: "correct",
});
const saved = {
  "geomaster-progress-v1": JSON.stringify({
    v: 1,
    countries: { BRA: country(4), PER: country(2), CHL: country(1) },
    lastPlayedAt: 1_700_000_000_000,
    runsCompleted: 6,
  }),
  "geomaster-daily-v1": JSON.stringify({
    lastPlayedDay: yesterday,
    streak: 5,
    bestStreak: 8,
  }),
  "geomaster-timer-mode": "untimed",
};

/**
 * Answers both real addresses from the local build. The browser still treats
 * them as separate sites with separate storage, which is the whole point.
 */
const serveBothAddresses = async (page: Page, baseURL: string) => {
  const requested: string[] = [];

  for (const site of [OLD_SITE_URL, NEW_SITE_URL]) {
    await page.route(`${site}/**`, async (route) => {
      const url = route.request().url();

      requested.push(url);
      await route.fulfill({
        response: await route.fetch({ url: url.replace(site, baseURL) }),
      });
    });
  }

  return requested;
};

// The app prefetches links in the background, so a request can still be on its
// way through the handler above when a test finishes.
test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

const store = (page: Page, values: Record<string, string>) =>
  page.evaluate((entries) => {
    Object.entries(entries).forEach(([key, value]) =>
      window.localStorage.setItem(key, value),
    );
  }, values);

const read = (page: Page) =>
  page.evaluate(() => ({ ...window.localStorage }) as Record<string, string>);

test("progress moves between addresses by link, and can be undone", async ({
  page,
  baseURL,
}) => {
  const requested = await serveBothAddresses(page, baseURL!);

  await page.goto(`${OLD_SITE_URL}/move-progress`);
  await expect(page.getByText("There is no saved progress")).toBeVisible();
  // The old address only sends, so nobody moves progress the wrong way.
  await expect(page.getByRole("heading", { name: "Bring progress here" })).toHaveCount(0);

  await store(page, saved);
  await page.reload();
  await expect(page.getByText("3 countries played, 2 mastered")).toBeVisible();
  await page.getByRole("link", { name: "Move my progress" }).click();

  // Shown for review, cleared from the address bar, and not saved yet.
  await expect(page.getByRole("row", { name: "Countries played 0 3 3" })).toBeVisible();
  expect(page.url()).toBe(`${NEW_SITE_URL}/move-progress`);
  expect(await read(page)).toEqual({});
  // The whole request log, so progress is known never to reach a server.
  expect(requested.filter((url) => url.includes("gm1"))).toEqual([]);

  await page.getByRole("button", { name: "Add this progress" }).click();
  await expect(page.getByText("Your progress is here: 3 countries")).toBeVisible();
  expect(await read(page)).toEqual(saved);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Undone.")).toBeVisible();
  expect(await read(page)).toEqual({});

  // The original is still there after all of that.
  await page.goto(`${OLD_SITE_URL}/move-progress`);
  expect(await read(page)).toEqual(saved);
});

test("a code merges with newer progress and the game shows the result", async ({
  page,
  baseURL,
}) => {
  await serveBothAddresses(page, baseURL!);
  await page.goto(`${OLD_SITE_URL}/move-progress`);
  await store(page, saved);
  await page.reload();

  const link = await page
    .getByRole("link", { name: "Move my progress" })
    .getAttribute("href");

  await page.goto(`${NEW_SITE_URL}/move-progress`);
  await store(page, {
    "geomaster-daily-v1": JSON.stringify({
      lastPlayedDay: new Date().toISOString().slice(0, 10),
      streak: 1,
      bestStreak: 1,
    }),
  });

  await page.getByLabel("Transfer code").fill(link!.slice(0, -12));
  await page.getByRole("button", { name: "Check code" }).click();
  await expect(page.getByText("incomplete or damaged")).toBeVisible();

  await page.getByLabel("Transfer code").fill(link!);
  await page.getByRole("button", { name: "Check code" }).click();
  await expect(page.getByRole("row", { name: "Daily streak 1 5 6", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add this progress" }).click();
  await page.getByRole("link", { name: "Play GeoMaster" }).click();

  await expect(visible(page.getByText("6-day streak"))).toBeVisible();
});

test("a backup file restores progress", async ({ page }) => {
  await openFresh(page);
  await page.goto("/move-progress");
  await store(page, saved);
  await page.reload();

  const downloading = page.waitForEvent("download");

  await page.getByRole("button", { name: "Save a backup file" }).click();

  const download = await downloading;

  expect(download.suggestedFilename()).toMatch(/^geomaster-progress-.*\.json$/);

  const buffer = await readFile(await download.path());

  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page
    .getByLabel("Or choose a backup file")
    .setInputFiles({ name: "backup.json", mimeType: "application/json", buffer });
  await page.getByRole("button", { name: "Add this progress" }).click();
  await expect(page.getByText("Your progress is here")).toBeVisible();
  expect(await read(page)).toEqual(saved);
});

test("the page is not indexed and fits a phone", async ({ page }) => {
  await page.goto("/move-progress");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByLabel("Transfer code")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

const movedNotice = (page: Page) =>
  page.getByRole("complementary", { name: "GeoMaster has moved" });

test("the old address says it has moved, and the new one does not", async ({
  page,
  baseURL,
}) => {
  await serveBothAddresses(page, baseURL!);
  await page.goto(OLD_SITE_URL);

  // Nothing to bring yet, so it goes straight to the new address.
  await expect(
    movedNotice(page).getByRole("link", { name: "Go to the new address" }),
  ).toHaveAttribute("href", NEW_SITE_URL);
  // Search engines and shared links are pointed at the new address.
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    NEW_SITE_URL,
  );

  await store(page, saved);
  await page.reload();
  await movedNotice(page).getByRole("link", { name: "Move my progress" }).click();
  await expect(page.getByText("3 countries played, 2 mastered")).toBeVisible();

  await page.goto(NEW_SITE_URL);
  await expect(page.getByRole("link", { name: "Move progress" })).toBeVisible();
  await expect(movedNotice(page)).toHaveCount(0);
});

test("the notice never covers the title or the start buttons", async ({
  page,
  baseURL,
}) => {
  await serveBothAddresses(page, baseURL!);
  await page.goto(OLD_SITE_URL);
  await store(page, saved);

  for (const [width, height] of [[320, 568], [375, 667], [667, 375], [844, 390], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    await page.reload();

    const size = `${width}x${height}`;

    // Entrance motion settles, then the notice sits clear of the title above
    // and the buttons below, and every button is on screen.
    await expect
      .poll(async () => {
        const [title, notice, daily, explore] = await Promise.all(
          [
            page.getByRole("heading", { name: "GeoMaster", exact: true }),
            movedNotice(page),
            page.getByRole("button", { name: /^Daily/ }),
            page.getByRole("button", { name: "Explore Map" }),
          ].map(async (item) => (await item.boundingBox())!),
        );

        return (
          notice.y >= title.y + title.height &&
          daily.y >= notice.y + notice.height &&
          explore.y + explore.height <= height
        );
      }, { message: size })
      .toBe(true);

    // On the shortest screens the links below need a scroll, which must work.
    const last = page.getByRole("link", { name: "BudgetBuddy" });

    await last.scrollIntoViewIfNeeded();
    await expect(last, size).toBeInViewport({ ratio: 1 });
  }
});

test("a home-screen app is told how to use the code", async ({
  page,
  baseURL,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", { value: true }),
  );
  await serveBothAddresses(page, baseURL!);
  await page.goto(OLD_SITE_URL);
  await store(page, saved);
  await page.reload();

  // A link would open the browser, which has separate storage.
  await expect(movedNotice(page).getByRole("link")).toHaveCount(1);
  await movedNotice(page).getByRole("link", { name: "Move my progress" }).click();
  await expect(page.getByText("Open the new icon")).toBeVisible();
  await expect(page.getByRole("link", { name: "Move my progress" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy transfer code" })).toBeVisible();

  // The new icon opens on the start screen, with no address bar.
  await page.goto(NEW_SITE_URL);
  await page.getByRole("link", { name: "Move progress" }).click();
  await expect(page.getByLabel("Transfer code")).toBeVisible();
});
