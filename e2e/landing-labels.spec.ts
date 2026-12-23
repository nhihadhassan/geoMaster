import { expect } from "@playwright/test";
import { test } from "./fixtures";

// The globe turns, so one glance can miss an overlap. Sample for a while.
const overlaps = () =>
  new Promise<string[]>((resolve) => {
    const found = new Set<string>();
    let samples = 0;
    const timer = window.setInterval(() => {
      const content = Array.from(
        document.querySelectorAll("[data-globe-keep-clear]"),
      ).map((element) => element.getBoundingClientRect());

      document
        .querySelectorAll<HTMLElement>(
          '[data-globe-city-label][data-visible="true"]',
        )
        .forEach((label) => {
          const a = label.getBoundingClientRect();

          if (
            content.some(
              (b) =>
                a.left < b.right &&
                a.right > b.left &&
                a.top < b.bottom &&
                a.bottom > b.top,
            )
          ) {
            found.add(label.dataset.globeCityLabel ?? "");
          }
        });

      if (++samples === 40) {
        window.clearInterval(timer);
        resolve([...found]);
      }
    }, 200);
  });

for (const viewport of [
  { width: 1211, height: 908 },
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`city labels stay off the page content at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.locator("[data-globe-city-label]").first()).toBeAttached();

    expect(await page.evaluate(overlaps)).toEqual([]);
  });
}
