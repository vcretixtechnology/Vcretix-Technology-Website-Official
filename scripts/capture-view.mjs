import { reviewedSites, secureCaptureContext } from "./capture-policy.mjs";

const contexts = {
  desktop: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 },
  mobile: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  },
};

export async function captureView(browser, project, view) {
  if (
    project.url !== reviewedSites[project.id] ||
    !Object.hasOwn(contexts, view)
  )
    throw Error("Choose a reviewed project ID and a supported view.");
  const context = await browser.newContext({
    serviceWorkers: "block",
    acceptDownloads: false,
    permissions: [],
    ...contexts[view],
    locale: "en-IN",
    colorScheme: "light",
  });
  await secureCaptureContext(context, project.id);
  const page = await context.newPage();
  const warnings = new Set();
  page.on("pageerror", (error) => warnings.add(error.message));
  page.on("response", (response) => {
    const request = response.request();
    if (
      ["image", "stylesheet", "script", "media", "font"].includes(
        request.resourceType(),
      ) &&
      response.status() >= 400
    ) {
      warnings.add(response.status() + " " + response.url());
    }
  });
  try {
    const response = await page.goto(project.url, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    if (!response?.ok())
      throw new Error("Document status " + response?.status());
    await page.locator("h1").first().waitFor({ state: "attached" });
    await page.waitForFunction(() => document.fonts.status === "loaded", null, {
      timeout: 30000,
    });
    // Let the original site finish its own intro, fade-in and video transition.
    await page.waitForTimeout(8500);
    await page.waitForFunction(
      () =>
        [...document.images].every((image) => {
          const bounds = image.getBoundingClientRect();
          const visible =
            bounds.width > 0 &&
            bounds.height > 0 &&
            bounds.top < innerHeight &&
            bounds.bottom > 0;
          return !visible || image.complete;
        }),
      null,
      { timeout: 20000 },
    );
    const broken = await page.evaluate(() =>
      [...document.images]
        .filter((image) => {
          const bounds = image.getBoundingClientRect();
          return (
            bounds.width > 0 &&
            bounds.height > 0 &&
            bounds.top < innerHeight &&
            bounds.bottom > 0 &&
            !image.naturalWidth &&
            getComputedStyle(image).visibility !== "hidden"
          );
        })
        .map((image) => image.currentSrc || image.src),
    );
    if (broken.length)
      throw new Error("Broken viewport image: " + broken.join(", "));
    // Both client sites alternate between their own hero and their sister business.
    // Use their actual carousel control to select the business being showcased.
    if (["beast-gym", "suryah-medicals"].includes(project.id)) {
      const control = project.id === "beast-gym" ? "Slide 1" : "Go to slide 1";
      await page
        .getByRole("button", { name: control, exact: true })
        .dispatchEvent("click");
      await page.waitForTimeout(900);
    }
    const buffer = await page.screenshot({ timeout: 20000 });
    for (const warning of warnings)
      console.warn("External page warning:", warning);
    return buffer;
  } finally {
    await context.close();
  }
}
