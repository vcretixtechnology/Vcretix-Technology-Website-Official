import { mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("../", import.meta.url));
const projects = JSON.parse(
  await readFile(resolve(root, "data/projects.json"), "utf8"),
);
const output = resolve(root, "public/assets/images/portfolio/optimized");
const selected = process.argv.slice(2);
await mkdir(output, { recursive: true });
for (const project of projects.filter(
  (item) => item.available && (!selected.length || selected.includes(item.id)),
)) {
  for (const [view, widths] of [
    ["desktop", [640, 960, 1280, 1920, 2560]],
    ["mobile", [390, 780]],
  ]) {
    const source = resolve(root, "public", project[view]);
    const metadata = await sharp(source).metadata();
    const expected = view === "desktop" ? [3840, 2160] : [1170, 2532];
    if (metadata.width !== expected[0] || metadata.height !== expected[1])
      throw new Error("Unexpected resolution for " + source);
    const prefix = project.id + (view === "mobile" ? "-mobile" : "");
    for (const width of widths) {
      await sharp(source)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 88, effort: 5 })
        .toFile(join(output, prefix + "-" + width + ".webp"));
    }
    console.log(project.id, view, metadata.width + " × " + metadata.height);
  }
}
