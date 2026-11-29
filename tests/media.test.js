import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import {
  createMediaStore,
  ingestMedia,
  MAX_MEDIA_BYTES,
  mediaUrl,
  removeMediaFiles,
  seedMedia,
  serveMedia,
} from "../server/cms/media.js";
import {
  checkedDestination,
  permittedAddress,
  reviewedSites,
} from "../scripts/capture-policy.mjs";

const sample = await sharp({
  create: { width: 100, height: 150, channels: 3, background: "#777" },
})
  .png()
  .toBuffer();
function response() {
  return {
    set(headers) {
      this.headers = headers;
    },
    send(bytes) {
      this.bytes = bytes;
    },
  };
}

test("keeps original bytes, reports pixel dimensions and creates only native-size or smaller renditions", async (t) => {
  const rootDir = await mkdtemp(join(tmpdir(), "vcretix-media-"));
  t.after(() => rm(rootDir, { recursive: true, force: true }));
  const store = createMediaStore({ env: {}, rootDir });
  const record = await ingestMedia(
    {
      buffer: sample,
      filename: "../desktop.png",
      alt: "Interface",
      kind: "desktop",
      mime: "image/png",
    },
    store,
  );
  assert.equal(record.name, "desktop.png");
  assert.equal(record.alt, "Interface");
  assert.equal(record.size, sample.length);
  assert.equal(record.width, 100);
  assert.equal(record.height, 150);
  assert.ok(record.warnings.length);
  assert.deepEqual(Object.keys(record.variants).sort(), ["original", "w100"]);
  assert.deepEqual(await store.get(record.variants.original.key), sample);
  const preview = response();
  await serveMedia(preview, record, "w100", store);
  assert.equal(preview.headers["Content-Type"], "image/webp");
  assert.equal(preview.headers["Cache-Control"], "private, no-store");
  assert.equal((await sharp(preview.bytes).metadata()).height, 150);
  await assert.rejects(store.put(record.variants.original.key, sample), {
    code: "EEXIST",
  });
  const next = await ingestMedia(
    { buffer: sample, filename: "desktop.png", kind: "desktop" },
    store,
  );
  assert.notEqual(next.variants.original.key, record.variants.original.key);
  await removeMediaFiles(record, store);
  await assert.rejects(store.get(record.variants.original.key), {
    code: "ENOENT",
  });
  assert.deepEqual(await store.get(next.variants.original.key), sample);
  await assert.rejects(serveMedia(response(), next, "../original", store), {
    status: 404,
  });
});

test("rejects unsupported, mismatched, oversized, malformed and animated images without persisting", async () => {
  const store = createMediaStore({ env: { CMS_DATA_DIR: ":memory:" } });
  const reject = (options, status) =>
    assert.rejects(ingestMedia(options, store), { status });
  await reject({ buffer: Buffer.from("<svg/>"), filename: "photo.png" }, 415);
  await reject({ buffer: sample, mime: "image/jpeg" }, 415);
  await reject({ buffer: sample, kind: "__proto__" }, 400);
  await reject({ buffer: Buffer.alloc(MAX_MEDIA_BYTES + 1) }, 413);
  await reject({ buffer: sample.subarray(0, 30) }, 422);
  const animated = await sharp(
    Buffer.concat([Buffer.alloc(6, 0), Buffer.alloc(6, 255)]),
    { raw: { width: 2, height: 2, channels: 3, pageHeight: 1 } },
  )
    .webp({ loop: 0, delay: [80, 80] })
    .toBuffer();
  await reject({ buffer: animated }, 415);
  assert.throws(() => mediaUrl("../logo"), { status: 400 });
  assert.throws(
    () => createMediaStore({ env: { NODE_ENV: "production" } }),
    /requires Supabase/,
  );
});

test("rolls back written variants when the original upload fails", async () => {
  const saved = new Set();
  const store = {
    async put(key) {
      if (key.includes("/original.")) throw Error("failure");
      saved.add(key);
    },
    async remove(keys) {
      keys.forEach((key) => saved.delete(key));
    },
  };
  await assert.rejects(
    ingestMedia({ buffer: sample, kind: "gallery" }, store),
    /failure/,
  );
  assert.equal(saved.size, 0);
});

test("seeds all 61 packaged originals and derivatives and locks original logo paths", async () => {
  const seed = await seedMedia();
  assert.equal(seed.length, 14);
  assert.equal(
    seed.reduce(
      (count, record) => count + Object.keys(record.variants).length,
      0,
    ),
    61,
  );
  const logo = seed.find((record) => record.id === "brand-logo");
  assert.equal(logo.protected, true);
  const originalSize = logo.size;
  logo.variants.original.key = "../.env";
  const res = response();
  await serveMedia(res, logo, "original", null, { isPublic: true });
  assert.equal(res.bytes.length, originalSize);
  assert.equal((await sharp(res.bytes).metadata()).format, "png");
  await removeMediaFiles(logo, {
    remove() {
      throw Error("Protected files must never be deleted.");
    },
  });
  await assert.rejects(
    serveMedia(response(), { ...logo, id: "unknown" }, "original", null),
    { status: 404 },
  );
  const gym = seed.find((record) => record.id === "beast-gym-desktop");
  assert.equal(gym.width, 3840);
  assert.equal(gym.variants.w960.width, 960);
});

test("requires a private cloud bucket and uses immutable private object operations", async () => {
  const objects = new Map();
  const client = {
    storage: {
      async getBucket() {
        return { data: { public: false } };
      },
      from(bucket) {
        assert.equal(bucket, "vcretix-media");
        return {
          async upload(key, data, options) {
            assert.equal(options.upsert, false);
            objects.set(key, data);
            return {};
          },
          async download(key) {
            return { data: new Blob([objects.get(key)]) };
          },
          async remove(keys) {
            keys.forEach((key) => objects.delete(key));
            return {};
          },
        };
      },
    },
  };
  const prod = { NODE_ENV: "production" };
  const store = createMediaStore({ env: prod, supabase: client });
  const record = await ingestMedia({ buffer: sample }, store);
  assert.deepEqual(await store.get(record.variants.original.key), sample);
  await assert.rejects(store.get("../secret"), { status: 400 });
  await removeMediaFiles(record, store);
  assert.equal(objects.size, 0);
  client.storage.getBucket = async () => ({ data: { public: true } });
  const publicStore = createMediaStore({ env: prod, supabase: client });
  await assert.rejects(
    ingestMedia({ buffer: sample }, publicStore),
    /private CMS media bucket/,
  );
});

test("operator capture accepts only reviewed HTTPS documents and public IPv4 asset addresses", () => {
  const site = reviewedSites["beast-gym"];
  assert.equal(checkedDestination(site, site, true).href, site);
  assert.equal(
    checkedDestination("https://fonts.gstatic.com/font.woff2", site, false)
      .hostname,
    "fonts.gstatic.com",
  );
  for (const value of [
    "https://127.0.0.1/",
    "http://fonts.gstatic.com/a",
    "https://fonts.gstatic.com:444/a",
    "https://someone@fonts.gstatic.com/a",
    "file:///tmp/image",
    "https://unreviewed.example/a",
  ]) {
    assert.throws(() => checkedDestination(value, site, false));
  }
  assert.throws(() =>
    checkedDestination("https://fonts.gstatic.com/", site, true),
  );
  assert.throws(() =>
    checkedDestination("https://example.org/", "https://example.org/", true),
  );
  for (const ip of [
    "0.0.0.0",
    "10.0.1.2",
    "100.64.0.8",
    "127.0.0.1",
    "169.254.169.254",
    "172.16.1.1",
    "192.0.2.8",
    "192.168.2.1",
    "198.19.2.1",
    "224.1.1.1",
    "255.255.255.255",
    "::1",
    "::ffff:127.0.0.1",
    "localhost",
  ]) {
    assert.equal(permittedAddress(ip), false, ip);
  }
  assert.equal(permittedAddress("8.8.8.8"), true);
});
