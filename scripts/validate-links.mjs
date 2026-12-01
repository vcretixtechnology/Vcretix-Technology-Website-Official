import { readdir, readFile, access } from "node:fs/promises";
import { resolve } from "node:path";
const root = resolve("public"),
  pages = (await readdir(root)).filter((x) => x.endsWith(".html")),
  errors = new Set(),
  cache = new Map();
for (const page of pages)
  cache.set(page, await readFile(resolve(root, page), "utf8"));
for (const [page, html] of cache) {
  for (const [, attr, raw] of html.matchAll(/\b(href|src|srcset)="([^"]+)"/g)) {
    const values =
      attr === "srcset"
        ? raw.split(",").map((item) => item.trim().split(/\s+/)[0])
        : [raw];
    for (const value of values) {
      const url = new URL(value, "http://local/" + page);
      if (url.origin !== "http://local") continue;
      const path = decodeURIComponent(url.pathname.slice(1)) || "index.html";
      const name = cache.has(path + ".html") ? path + ".html" : path;
      try {
        await access(resolve(root, name));
        if (
          url.hash &&
          cache.has(name) &&
          !cache
            .get(name)
            .includes('id="' + decodeURIComponent(url.hash.slice(1)) + '"')
        )
          throw Error();
      } catch {
        errors.add(page + " → " + value);
      }
    }
  }
}
if (errors.size) {
  console.error([...errors].join("\n"));
  process.exitCode = 1;
} else
  console.log(
    "All local links, fragments and image source sets on " +
      pages.length +
      " pages resolve.",
  );
