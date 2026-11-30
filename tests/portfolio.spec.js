import { test, expect } from "@playwright/test";
test("real project list, filters, desktop and mobile preview", async ({
  page,
}) => {
  await page.goto("/portfolio.html");
  const cases = page.locator(".case:visible");
  await expect(cases).toHaveCount(6);
  for (const [name, count] of [
    ["Client projects", 2],
    ["Demo projects", 4],
    ["Fitness", 3],
    ["Healthcare", 1],
    ["All projects", 6],
  ]) {
    await page
      .locator(".filters")
      .getByRole("button", { name, exact: true })
      .click();
    await expect(cases).toHaveCount(count);
  }
  const first = cases.first();
  await first.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(first.locator(".phoneshot img")).toBeVisible();
  const expand = first.getByRole("button", { name: "Expand preview" });
  await expand.click();
  await expect(page.locator(".viewer")).toBeVisible();
  await expect(page.locator(".viewer img")).toHaveAttribute(
    "src",
    /mobile\/beast-gym.png/,
  );
  await page.keyboard.press("Escape");
  await expect(expand).toBeFocused();
  await first.getByRole("button", { name: "Desktop", exact: true }).click();
  await expect(first.locator(".deskshot")).toBeVisible();
  await expand.click();
  await expect(page.locator(".viewer img")).toHaveAttribute(
    "src",
    /desktop\/beast-gym.png/,
  );
  await page.locator(".viewer button").click();
  for (const anchor of await page
    .getByRole("link", { name: "View Live Website" })
    .all()) {
    await expect(anchor).toHaveAttribute("target", "_blank");
    await expect(anchor).toHaveAttribute("rel", /noopener noreferrer/);
  }
});
