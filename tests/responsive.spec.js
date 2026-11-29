import { test, expect } from "@playwright/test";
const sizes = [
  320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280, 1440, 1920, 2560,
];
for (const path of [
  "index",
  "services",
  "portfolio",
  "about",
  "contact",
  "privacy",
  "thank-you",
  "404",
]) {
  test(path + " responsive layout and assets", async ({ page }) => {
    const failed = [];
    page.on("pageerror", (e) => failed.push(e.message));
    page.on("requestfailed", (r) => {
      if (!r.failure()?.errorText.includes("ABORT")) failed.push(r.url());
    });
    await page.goto("/" + path + ".html");
    await page.evaluate(() => document.fonts.ready);
    for (const width of sizes) {
      await page.setViewportSize({ width, height: width > 820 ? 880 : 844 });
      // Wait for the new CSS viewport units to commit in Firefox and WebKit.
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      await expect
        .poll(
          () =>
            page.evaluate(
              () => document.documentElement.scrollWidth - innerWidth,
            ),
          { message: "overflow at " + width + "px", timeout: 2500 },
        )
        .toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.locator("img[src]").evaluateAll((images) =>
        Promise.all(
          images.map(async (img) => {
            img.loading = "eager";
            try {
              await img.decode();
              return Boolean(img.naturalWidth);
            } catch {
              return false;
            }
          }),
        ),
      ),
    ).not.toContain(false);
    expect(failed).toEqual([]);
  });
}
