import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openCaptureBrowser } from "./capture-policy.mjs";
import { captureView } from "./capture-view.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const projects = JSON.parse(
  await readFile(resolve(root, "data/projects.json"), "utf8"),
);
const selected = process.argv.slice(2);
const queue = projects.filter(
  (project) => !selected.length || selected.includes(project.id),
);
if (!queue.length) throw new Error("No matching project IDs.");
const browser = await openCaptureBrowser();
async function captureBundled(project, view) {
  const buffer = await captureView(browser, project, view);
  const file = resolve(root, "public", project[view]);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, buffer);
  console.log(project.id, view, file);
}
const tasks = queue.flatMap((project) =>
  ["desktop", "mobile"].map((view) => [project, view]),
);
try {
  // Limit simultaneous 4K frame captures on smaller machines.
  for (let start = 0; start < tasks.length; start += 2) {
    const results = await Promise.allSettled(
      tasks
        .slice(start, start + 2)
        .map(([project, view]) => captureBundled(project, view)),
    );
    for (const [index, result] of results.entries()) {
      if (result.status === "rejected") {
        const [project, view] = tasks[start + index];
        console.error(project.id, view, result.reason.message);
        process.exitCode = 1;
      }
    }
  }
} finally {
  await browser.close();
}
