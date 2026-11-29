import "dotenv/config";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { openCaptureBrowser, reviewedSites } from "./capture-policy.mjs";
import { captureView } from "./capture-view.mjs";
import {
  createMediaStore,
  ingestMedia,
  removeMediaFiles,
} from "../server/cms/media.js";

const [id, mode = "both", ...flags] = process.argv.slice(2);
if (
  !Object.hasOwn(reviewedSites, id) ||
  !["desktop", "mobile", "both"].includes(mode) ||
  flags.some((flag) => flag !== "--import")
) {
  throw Error(
    "Usage: node scripts/capture-cms.mjs <reviewed-project-id> [desktop|mobile|both] [--import]. IDs: " +
      Object.keys(reviewedSites).join(", "),
  );
}
if (process.env.NODE_ENV === "production")
  throw Error("Capture is available only on a development workstation.");
const library = flags.includes("--import");
if (
  library &&
  (process.env.DATABASE_URL ||
    process.env.SUPABASE_URL ||
    process.env.CMS_DATA_DIR === ":memory:")
) {
  throw Error(
    "Direct import requires a local, persistent development library. Omit --import to save review files.",
  );
}
const project = { id, url: reviewedSites[id] };
const root = resolve(process.env.CMS_DATA_DIR || ".vcretix-data");
const out = join(root, "capture-review", id + "-" + randomUUID());
await mkdir(out, { recursive: true, mode: 0o700 });
const browser = await openCaptureBrowser();
const captures = [];
try {
  for (const kind of mode === "both" ? ["desktop", "mobile"] : [mode]) {
    const buffer = await captureView(browser, project, kind);
    const filename = id + "-" + kind + ".png";
    await writeFile(join(out, filename), buffer, { mode: 0o600, flag: "wx" });
    captures.push({
      buffer,
      filename,
      kind,
      mime: "image/png",
      alt: id.replaceAll("-", " ") + " on " + kind,
    });
    console.log("Review file:", join(out, filename));
  }
} finally {
  await browser.close();
}

if (library) {
  const { database } = await import("../server/cms/database.js");
  const { repository } = await import("../server/cms/repository.js");
  const db = await database(process.env);
  try {
    const repo = await repository(db);
    const store = createMediaStore({ env: process.env });
    const records = [];
    try {
      for (const source of captures)
        records.push(await ingestMedia(source, store));
      const state = await repo.state();
      await repo.edit(state.revision, (next) => next.media.push(...records));
    } catch (error) {
      for (const record of records) await removeMediaFiles(record, store);
      throw error;
    }
    console.log(
      "Added to the local media library for private review:",
      records.map((record) => record.id).join(", "),
    );
  } finally {
    await db.close();
  }
}
