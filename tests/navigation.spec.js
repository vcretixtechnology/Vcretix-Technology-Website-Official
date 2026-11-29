import { test, expect } from "@playwright/test";
test("desktop navigation, history and footer", async ({ page }) => {
  await page.goto("/");
  for (const name of ["Services", "Portfolio", "About Us", "Contact", "Home"]) {
    await page
      .getByRole("navigation", { name: "Main navigation", exact: true })
      .getByRole("link", { name, exact: true })
      .click();
    await expect(page.locator(".desk-nav [aria-current]")).toHaveText(name);
  }
  await page.goBack();
  await expect(page).toHaveURL(/contact.html$/);
  await page.goForward();
  await expect(page).toHaveURL(/index.html$/);
  await page
    .locator("footer")
    .getByRole("link", { name: "Privacy Policy" })
    .click();
  await expect(page).toHaveTitle(/Privacy/);
});
test("mobile menu, keyboard dismissal and focus restoration", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Open navigation" });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#mobnav")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Close navigation" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await toggle.click();
  await page
    .locator("#mobnav")
    .getByRole("link", { name: "Portfolio" })
    .click();
  await expect(page).toHaveTitle(/Portfolio/);
});
test("no-script content and mobile navigation", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 360, height: 740 },
  });
  const p = await context.newPage();
  await p.goto("http://127.0.0.1:41879/");
  await expect(p.locator("h1")).toBeVisible();
  await p.locator(".desk-nav").getByRole("link", { name: "Services" }).click();
  await expect(p).toHaveTitle(/Services/);
  await context.close();
});
