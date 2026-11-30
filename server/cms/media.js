import { randomUUID } from "node:crypto";
import { mkdir, open, readFile, stat, unlink } from "node:fs/promises";
import {
  basename,
  dirname,
  isAbsolute,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const projectRoot = fileURLToPath(new URL("../../", import.meta.url));
const publicRoot = resolve(projectRoot, "public");
export const MAX_MEDIA_BYTES = 24 * 1024 * 1024;
const maxPixels = 40_000_000;
const mimeType = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
const kindDirectories = {
  desktop: "portfolio/desktop",
  mobile: "portfolio/mobile",
  tablet: "portfolio/tablet",
  gallery: "portfolio/gallery",
  cover: "portfolio/cover",
  app: "portfolio/app",
  dashboard: "portfolio/dashboard",
  billing: "portfolio/billing",
  service: "services",
  category: "categories",
  founder: "founders",
  other: "library",
};
const uploadedKey =
  /^(?:portfolio\/(?:desktop|mobile|tablet|gallery|cover|app|dashboard|billing)|services|categories|founders|library|optimized)\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\/(?:original\.(?:jpeg|png|webp)|w[1-9]\d{0,4}\.webp)$/;
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const variantPattern = /^(?:original|w[1-9]\d{0,4})$/;

function httpError(status, message) {
  const error = new Error(message);
  error.status = error.statusCode = status;
  return error;
}
function checkKey(key) {
  if (typeof key !== "string" || !uploadedKey.test(key))
    throw httpError(400, "Invalid media object key.");
  return key;
}
function within(root, target) {
  const part = relative(root, target);
  return (
    part === "" ||
    (part !== ".." && !part.startsWith(".." + sep) && !isAbsolute(part))
  );
}
function detectImage(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")))
    return "png";
  if (buffer.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) return "jpeg";
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  )
    return "webp";
  throw httpError(415, "Choose a PNG, JPEG or WebP image.");
}
function localStore(root) {
  if (within(publicRoot, root))
    throw new Error("Private CMS media storage must be outside public/.");
  const path = (key) => resolve(root, checkKey(key));
  return {
    async put(key, bytes) {
      const target = path(key);
      await mkdir(dirname(target), { recursive: true, mode: 0o700 });
      const handle = await open(target, "wx", 0o600);
      try {
        await handle.writeFile(bytes);
      } catch (error) {
        await handle.close();
        await unlink(target);
        throw error;
      }
      await handle.close();
    },
    get(key) {
      return readFile(path(key));
    },
    async remove(keys) {
      for (const key of keys) {
        try {
          await unlink(path(key));
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
        }
      }
    },
  };
}

/** The injected Supabase client must use a server-only service credential. */
export function createMediaStore({
  env = process.env,
  supabase,
  rootDir,
} = {}) {
  if (!supabase) {
    if (env.NODE_ENV === "production")
      throw new Error("Production media storage requires Supabase.");
    if (!rootDir && env.CMS_DATA_DIR === ":memory:") {
      const objects = new Map();
      return {
        async put(key, bytes) {
          checkKey(key);
          if (objects.has(key)) throw new Error("Media object already exists.");
          objects.set(key, Buffer.from(bytes));
        },
        async get(key) {
          if (!objects.has(checkKey(key)))
            throw httpError(404, "Media was not found.");
          return Buffer.from(objects.get(key));
        },
        async remove(keys) {
          keys.forEach((key) => objects.delete(checkKey(key)));
        },
      };
    }
    return localStore(
      resolve(rootDir || resolve(env.CMS_DATA_DIR || ".vcretix-data", "media")),
    );
  }
  const bucket = env.CMS_MEDIA_BUCKET || "vcretix-media";
  const objects = supabase.storage.from(bucket);
  let checking;
  // Refuse to upload or serve a draft from a bucket that is directly public.
  async function verifyBucket() {
    checking ||= supabase.storage
      .getBucket(bucket)
      .then(({ data, error }) => {
        if (error || data?.public !== false)
          throw new Error("A private CMS media bucket is required.");
      })
      .catch((error) => {
        checking = undefined;
        throw error;
      });
    return checking;
  }
  return {
    async put(key, bytes, mime) {
      checkKey(key);
      await verifyBucket();
      const { error } = await objects.upload(key, bytes, {
        contentType: mime,
        cacheControl: "0",
        upsert: false,
      });
      if (error) throw new Error("Private storage could not save the image.");
    },
    async get(key) {
      checkKey(key);
      await verifyBucket();
      const { data, error } = await objects.download(key);
      if (error || !data)
        throw httpError(503, "Private storage could not retrieve the image.");
      return Buffer.from(await data.arrayBuffer());
    },
    async remove(keys) {
      if (!keys.length) return;
      keys.forEach(checkKey);
      await verifyBucket();
      const { error } = await objects.remove(keys);
      if (error)
        throw new Error("Private storage could not remove the image files.");
    },
  };
}

export function mediaUrl(id, variant = "original") {
  if (
    typeof id !== "string" ||
    !idPattern.test(id) ||
    typeof variant !== "string" ||
    !variantPattern.test(variant)
  ) {
    throw httpError(400, "Invalid media identifier.");
  }
  return "/media/" + id + "/" + variant;
}

function cleanText(input, length) {
  return String(input ?? "")
    .replace(/\p{Cc}/gu, " ")
    .trim()
    .slice(0, length);
}
function qualityWarnings(kind, width, height) {
  if (kind === "desktop" && (width < 1920 || height < 1080))
    return [
      "The desktop image is below the recommended 1920 × 1080 pixels. Its original dimensions have been preserved.",
    ];
  if (kind === "mobile" && (width < 1080 || height < 1920))
    return [
      "The mobile image is below the recommended 1080 × 1920 pixels. Its original dimensions have been preserved.",
    ];
  return [];
}
function asVariant(key, width, height, size, mime) {
  return { key, width, height, size, mime };
}

/** Returns a new record; callers persist it after all objects have been saved. */
export async function ingestMedia(
  { buffer, filename, mime, kind = "other", alt = "" },
  store,
) {
  if (!Buffer.isBuffer(buffer) || !buffer.length)
    throw httpError(400, "Select an image to upload.");
  if (buffer.length > MAX_MEDIA_BYTES)
    throw httpError(413, "Images must be 24 MiB or smaller.");
  if (!Object.hasOwn(kindDirectories, kind))
    throw httpError(400, "Choose a supported media category.");
  const format = detectImage(buffer);
  if (mime && mime !== mimeType[format] && mime !== "application/octet-stream")
    throw httpError(
      415,
      "The declared file type differs from the image contents.",
    );
  let info;
  const decode = () =>
    sharp(buffer, { failOn: "warning", limitInputPixels: maxPixels });
  try {
    info = await decode().metadata();
  } catch {
    throw httpError(
      422,
      "The image could not be decoded or exceeds the 40-megapixel limit.",
    );
  }
  if (info.format !== format || (info.pages || 1) !== 1)
    throw httpError(415, "Upload a single-frame PNG, JPEG or WebP image.");
  const { width, height } = info.autoOrient || info;
  const id = randomUUID();
  const saved = [];
  const originalKey = kindDirectories[kind] + "/" + id + "/original." + format;
  const variants = {};
  const widths =
    kind === "mobile" || kind === "app"
      ? [390, 780, 1170]
      : [640, 960, 1280, 1920, 2560];
  const targets = [...new Set(widths.map((target) => Math.min(target, width)))];
  try {
    for (const target of targets) {
      let derivative;
      try {
        derivative = await decode()
          .autoOrient()
          .resize({ width: target, withoutEnlargement: true })
          .webp({ quality: 88, effort: 4 })
          .toBuffer({ resolveWithObject: true });
      } catch {
        throw httpError(
          422,
          "The image is incomplete, damaged or too large to process.",
        );
      }
      const variant = "w" + target;
      const key = "optimized/" + id + "/" + variant + ".webp";
      await store.put(key, derivative.data, "image/webp");
      saved.push(key);
      variants[variant] = asVariant(
        key,
        derivative.info.width,
        derivative.info.height,
        derivative.data.length,
        "image/webp",
      );
    }
    // Preserve original bytes, including orientation, after validating a complete decode.
    await store.put(originalKey, buffer, mimeType[format]);
    saved.push(originalKey);
    variants.original = asVariant(
      originalKey,
      width,
      height,
      buffer.length,
      mimeType[format],
    );
  } catch (error) {
    if (saved.length) await store.remove(saved);
    throw error;
  }
  const name =
    cleanText(
      basename(String(filename || "image." + format).replaceAll("\\", "/")),
      170,
    ) || "image." + format;
  return {
    id,
    name,
    alt: cleanText(alt, 500),
    kind,
    width,
    height,
    size: buffer.length,
    mime: mimeType[format],
    protected: false,
    source: "upload",
    variants,
    warnings: qualityWarnings(kind, width, height),
    createdAt: new Date().toISOString(),
  };
}

let seedPromise;
async function loadSeedMedia() {
  const records = [];
  const projects = JSON.parse(
    await readFile(resolve(projectRoot, "data/projects.json"), "utf8"),
  );
  async function add(
    id,
    name,
    alt,
    kind,
    original,
    files,
    protectedAsset = false,
  ) {
    const variants = {};
    for (const [variant, key] of Object.entries({ original, ...files })) {
      const path = resolve(publicRoot, key);
      if (!within(resolve(publicRoot, "assets/images"), path))
        throw new Error("Invalid bundled image location.");
      const [metadata, file] = await Promise.all([
        sharp(path).metadata(),
        stat(path),
      ]);
      variants[variant] = asVariant(
        key,
        metadata.width,
        metadata.height,
        file.size,
        mimeType[metadata.format],
      );
    }
    const { width, height, size, mime } = variants.original;
    records.push({
      id,
      name,
      alt,
      kind,
      width,
      height,
      size,
      mime,
      protected: protectedAsset,
      source: "bundled",
      variants,
      warnings: [],
      createdAt: "2026-11-28T00:00:00.000Z",
    });
  }
  for (const project of projects) {
    for (const view of ["desktop", "mobile"]) {
      const widths =
        view === "mobile" ? [390, 780] : [640, 960, 1280, 1920, 2560];
      const prefix =
        "assets/images/portfolio/optimized/" +
        project.id +
        (view === "mobile" ? "-mobile-" : "-");
      const files = Object.fromEntries(
        widths.map((w) => ["w" + w, prefix + w + ".webp"]),
      );
      await add(
        project.id + "-" + view,
        project.name + " · " + view,
        project.name + " website shown on " + view,
        view,
        project[view],
        files,
      );
    }
  }
  await add(
    "brand-logo",
    "Vcretix Technology logo",
    "Vcretix Technology",
    "brand",
    "assets/images/brand/vcretix.png",
    {
      w600: "assets/images/brand/vcretix-600.png",
      w1200: "assets/images/brand/vcretix-1200.png",
    },
    true,
  );
  await add(
    "hero-art",
    "Architectural form",
    "Sculptural monochrome architectural form",
    "background",
    "assets/images/backgrounds/form-1600.webp",
    Object.fromEntries(
      [680, 800, 1120].map((w) => [
        "w" + w,
        "assets/images/backgrounds/form-" + w + ".webp",
      ]),
    ),
  );
  return records;
}
function bundledRecords() {
  seedPromise ||= loadSeedMedia().catch((error) => {
    seedPromise = undefined;
    throw error;
  });
  return seedPromise;
}
export async function seedMedia() {
  return structuredClone(await bundledRecords());
}

/** Call after checking that no content references the asset and committing the deletion. */
export async function removeMediaFiles(record, store) {
  if (record.source !== "upload" || record.protected) return;
  await store.remove(
    Object.values(record.variants).map((item) => checkKey(item.key)),
  );
}

/** The caller must authorize the media ID using current publication state before calling. */
export async function serveMedia(
  res,
  record,
  variant = "original",
  store,
  { isPublic = false } = {},
) {
  if (
    !record ||
    !variantPattern.test(variant) ||
    !Object.hasOwn(record.variants || {}, variant)
  )
    throw httpError(404, "Media was not found.");
  let asset = record.variants[variant];
  let bytes;
  if (record.source === "bundled") {
    const seed = (await bundledRecords()).find((item) => item.id === record.id);
    if (!seed || !Object.hasOwn(seed.variants, variant))
      throw httpError(404, "Media was not found.");
    asset = seed.variants[variant]; // Resolve only from the bundled manifest.
    bytes = await readFile(resolve(publicRoot, asset.key));
  } else if (record.source === "upload") {
    checkKey(asset.key);
    if (!Object.values(mimeType).includes(asset.mime))
      throw httpError(404, "Unsupported media type.");
    try {
      bytes = await store.get(asset.key);
    } catch (error) {
      if (error.code === "ENOENT") throw httpError(404, "Media was not found.");
      throw error;
    }
  } else throw httpError(404, "Media was not found.");
  res.set({
    "Content-Type": asset.mime,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": isPublic
      ? "public, max-age=0, must-revalidate"
      : "private, no-store",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  });
  res.send(bytes);
}
