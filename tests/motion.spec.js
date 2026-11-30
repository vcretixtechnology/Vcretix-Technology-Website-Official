import { test, expect } from "@playwright/test";
import { join } from "node:path";
import { mkdir } from "node:fs/promises";

test.describe("Cinematic introduction", () => {
  test.use({ reducedMotion: "no-preference" });

  test("brand reveal completes, unlocks scrolling and plays once in the tab", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const intro = page.getByRole("dialog", {
      name: "Vcretix Technology introduction",
    });
    await expect(intro).toBeVisible();
    const started = await page.evaluate(() => performance.now());
    await expect(page.locator("html")).toHaveClass(/brand-intro-open/);
    await expect(
      intro.getByRole("button", { name: "Skip intro" }),
    ).toBeFocused();
    const mark = intro.locator("img");
    await expect(mark).toHaveAttribute(
      "src",
      /assets\/images\/brand\/vcretix\.png$/,
    );
    await mark.evaluate((img) => img.decode());
    await expect
      .poll(() =>
        intro
          .locator(".intro-motto span")
          .last()
          .evaluate((el) => Number(getComputedStyle(el).opacity)),
      )
      .toBeGreaterThan(0.98);
    await expect(page.locator("#brand-intro .intro-motto")).toHaveText(
      /You Dream\. We Create\./,
    );
    await expect.poll(() => intro.isVisible(), { timeout: 4500 }).toBe(false);
    const elapsed = (await page.evaluate(() => performance.now())) - started;
    expect(elapsed).toBeGreaterThan(2600);
    expect(elapsed).toBeLessThan(4600);
    await expect(page.locator("html")).not.toHaveClass(/brand-intro-open/);
    await page.goto("/about.html");
    await expect(page.locator("#brand-intro")).not.toBeVisible();
    await page.goto("/");
    await expect(page.locator("#brand-intro")).not.toBeVisible();
  });

  test("skip and Escape release the page at phone, tablet and desktop sizes", async ({
    browser,
    browserName,
    baseURL,
  }) => {
    for (const [width, height] of [
      [320, 690],
      [390, 844],
      [820, 960],
      [1440, 900],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height },
        reducedMotion: "no-preference",
        baseURL,
      });
      try {
        const page = await context.newPage();
        await page.goto("/services.html", { waitUntil: "domcontentloaded" });
        const intro = page.locator("#brand-intro");
        await expect(intro).toBeVisible();
        await expect(page.locator(".intro-skip")).toBeFocused();
        const image = intro.locator("img");
        await image.evaluate((img) => img.decode());
        // Measure the settled logo after its entrance transform completes.
        await image.locator("..").evaluate((mark) =>
          Promise.all(mark.getAnimations().map((animation) => animation.finished)),
        );
        const bounds = await image.boundingBox();
        expect(bounds.width).toBeGreaterThan(
          width < 500 ? width * 0.87 : width * 0.42,
        );
        expect(bounds.x).toBeGreaterThanOrEqual(-1);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
        if (process.env.MOTION_QA_DIR && browserName === "chromium") {
          await expect
            .poll(() =>
              intro
                .locator(".intro-motto span")
                .last()
                .evaluate((el) => Number(getComputedStyle(el).opacity)),
            )
            .toBeGreaterThan(0.98);
          await mkdir(process.env.MOTION_QA_DIR, { recursive: true });
          await page.screenshot({
            path: join(process.env.MOTION_QA_DIR, `introduction-${width}.png`),
          });
        }
        if (width === 820) await page.keyboard.press("Escape");
        else await intro.getByRole("button", { name: "Skip intro" }).click();
        await expect(intro).not.toBeVisible();
        await expect(page.locator("html")).not.toHaveClass(/brand-intro-open/);
        await page.evaluate(() => window.scrollTo(0, 400));
        expect(await page.evaluate(() => scrollY)).toBeGreaterThan(150);
      } finally {
        await context.close();
      }
    }
  });

  test("fallback deadline works when the cinematic animation cannot run", async ({
    page,
  }) => {
    await page.route("**/css/motion.css", async (route) => {
      const original = await route.fetch();
      await route.fulfill({
        response: original,
        body:
          (await original.text()) +
          "\n#brand-intro[open]{animation:none!important}",
      });
    });
    await page.goto("/contact.html", { waitUntil: "domcontentloaded" });
    const intro = page.locator("#brand-intro");
    await expect(intro).toBeVisible();
    await expect(intro).not.toBeVisible({ timeout: 4800 });
    await expect(page.locator("html")).not.toHaveClass(/brand-intro-open/);
  });

  test("scroll entrance comes from the viewport observer and leaves the card usable", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("vcretix-intro-v4", "1");
      window.motionSamples = [];
      document.addEventListener("animationstart", (event) => {
        if (event.target.matches(".cap-card"))
          window.motionSamples.push(event.animationName);
      });
    });
    await page.goto("/");
    const card = page.locator(".cap-card").last();
    await card.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        page.evaluate(() => window.motionSamples.includes("motion-rise")),
      )
      .toBe(true);
    await expect(card).not.toHaveAttribute("data-enter", /.+/);
    await expect(card).toBeVisible();
    await card.click();
    await expect(page).toHaveURL(/services\.html#/);
  });
});

test("reduced motion and unavailable JavaScript both bypass the introduction", async ({
  browser,
  baseURL,
}) => {
  for (const options of [
    { reducedMotion: "reduce" },
    { javaScriptEnabled: false, reducedMotion: "no-preference" },
  ]) {
    const context = await browser.newContext({ ...options, baseURL });
    try {
      const page = await context.newPage();
      await page.goto("/");
      await expect(page.locator("#brand-intro")).not.toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("html")).not.toHaveClass(/brand-intro-open/);
      await page.locator("footer a[href='privacy.html']").click();
      await expect(page).toHaveURL(/privacy\.html$/);
    } finally {
      await context.close();
    }
  }
});
