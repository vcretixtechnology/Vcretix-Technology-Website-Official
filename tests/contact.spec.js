import { test, expect } from "@playwright/test";
async function fill(page) {
  await page.locator("#fullName").fill("Website Tester");
  await page.locator("#email").fill("tester@example.test");
  await page.locator("#phone").fill("+91 9000000000");
  await page.locator("#service").selectOption("Website Development");
  await page
    .locator("#requirements")
    .fill("We need a studio website for our new practice.");
}
test("service links, validation, accepted submission and reference", async ({
  page,
}) => {
  await page.goto("/services.html");
  await page
    .locator("#automation")
    .getByRole("link", { name: "Discuss Your Project" })
    .click();
  await expect(page.locator("#service")).toHaveValue(
    "AI and Automation Solutions",
  );
  const submit = page.getByRole("button", { name: "Send Enquiry" });
  await submit.click();
  await expect(page.locator("#fullName")).toBeFocused();
  await fill(page);
  await page.locator("#phone").fill("123");
  await submit.click();
  await expect(page.locator("#phone")).toHaveAttribute("aria-invalid", "true");
  await page.locator("#phone").fill("9000000000");
  await submit.click();
  await expect(page).toHaveURL(/thank-you.html$/);
  await expect(page.locator("#reference")).toContainText("VC-");
});
test("network and mail errors preserve the draft and re-enable submission", async ({
  page,
}) => {
  await page.goto("/contact.html");
  await fill(page);
  let calls = 0;
  await page.route("**/api/contact", async (route) => {
    calls++;
    if (calls === 1) await route.abort();
    else
      await route.fulfill({
        status: 503,
        json: { message: "The mail service could not confirm acceptance." },
      });
  });
  const submit = page.getByRole("button", { name: "Send Enquiry" });
  await submit.click();
  await expect(page.locator("#form-status")).toContainText("connection");
  await submit.click();
  await expect(page.locator("#form-status")).toContainText("acceptance");
  await expect(page.locator("#form-alt")).toBeVisible();
  await expect(submit).toBeEnabled();
  await expect(page.locator("#fullName")).toHaveValue("Website Tester");
});
test("pending submissions block repeat requests", async ({ page }) => {
  await page.goto("/contact.html");
  await fill(page);
  let calls = 0;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/api/contact", async (route) => {
    calls++;
    await gate;
    await route.fulfill({ status: 503, json: { message: "Try again." } });
  });
  await page.locator("[type=submit]").click();
  await expect(page.locator("[type=submit]")).toBeDisabled();
  await page.locator("form").evaluate((f) => f.requestSubmit());
  release();
  await expect(page.locator("[type=submit]")).toBeEnabled();
  expect(calls).toBe(1);
});
