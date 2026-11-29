import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/app.js";
const enquiry = {
  fullName: "Project Tester",
  email: "tester@example.test",
  phone: "+91 9000000000",
  service: "Website Development",
  requirements: "A small website for a design practice.",
  additional: "Design & development.",
};
async function fixture(t, options = {}) {
  const app = createApp({ env: {}, limit: 100, ...options });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = "http://127.0.0.1:" + server.address().port;
  return {
    get: (path) => fetch(base + path),
    post: (data, more = {}) =>
      fetch(base + "/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        ...more,
      }),
  };
}
test("acceptance is awaited and mail includes escaped HTML, text and fixed addressing", async (t) => {
  let draft;
  const { post } = await fixture(t, {
    mailer: {
      sendMail: async (mail) => {
        draft = mail;
        return { accepted: [mail.to] };
      },
    },
  });
  const res = await post(enquiry);
  assert.equal(res.status, 200);
  assert.match((await res.json()).reference, /^VC-[A-F0-9]{12}$/);
  assert.equal(draft.replyTo, enquiry.email);
  assert.equal(draft.to, "vcretixtechnology@gmail.com");
  assert.match(draft.html, /Design &amp; development/);
  assert.match(draft.text, /Website Development/);
});
test("invalid fields, spam trap, request limits and same-origin checks", async (t) => {
  const { post } = await fixture(t);
  for (const values of [
    { fullName: " " },
    { email: "invalid" },
    { phone: "123" },
    { service: "Random" },
    { requirements: "Short" },
    { method: "Unlisted" },
    { timeline: "Unknown" },
    { website: "missing-scheme" },
    { additional: "a".repeat(2001) },
    { fax: "filled" },
  ])
    assert.equal((await post({ ...enquiry, ...values })).status, 400);
  assert.equal(
    (await post({ ...enquiry, additional: "a".repeat(30000) })).status,
    413,
  );
  assert.equal(
    (
      await post(enquiry, {
        headers: {
          "Content-Type": "application/json",
          Origin: "https://example.test",
        },
      })
    ).status,
    403,
  );
});
test("missing configuration, rejection and failure have no successful reference", async (t) => {
  for (const mailer of [
    null,
    { sendMail: async () => ({ accepted: [] }) },
    {
      sendMail: async () => {
        throw Error();
      },
    },
  ]) {
    const { post } = await fixture(t, { mailer });
    const res = await post(enquiry);
    assert.equal(res.status, 503);
    assert.equal((await res.json()).reference, undefined);
  }
});
test("request rate is limited", async (t) => {
  const { post } = await fixture(t, { limit: 2 });
  await post({});
  await post({});
  assert.equal((await post({})).status, 429);
});
test("health, SEO origin, nested 404 and security headers", async (t) => {
  const { get } = await fixture(t, {
    env: {
      PUBLIC_SITE_URL: "https://studio.example.test",
      NODE_ENV: "production",
    },
  });
  const home = await get("/");
  assert.match(
    home.headers.get("content-security-policy"),
    /script-src 'self'/,
  );
  assert.match(
    await home.text(),
    /rel="canonical" href="https:\/\/studio.example.test\/"/,
  );
  assert.deepEqual(await (await get("/api/health")).json(), { status: "ok" });
  assert.equal((await get("/missing/deep/path")).status, 404);
  const sitemap = await (await get("/sitemap.xml")).text();
  assert.match(sitemap, /portfolio.html/);
  assert.doesNotMatch(sitemap, /thank-you/);
});
