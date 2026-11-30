import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
for (const path of [
  "index",
  "services",
  "portfolio",
  "about",
  "contact",
  "thank-you",
  "privacy",
  "404",
]) {
  test(
    path + " automated accessibility scan",
    async ({ page, browserName }) => {
      test.skip(
        browserName !== "chromium",
        "The accessibility scan runs in Chromium.",
      );
      await page.goto("/" + path + ".html");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        results.violations.map((v) => ({
          id: v.id,
          targets: v.nodes.map((n) => n.target),
        })),
      ).toEqual([]);
    },
  );
}
