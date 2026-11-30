import { resolve4 } from "node:dns/promises";
import { BlockList, createServer, isIPv4 } from "node:net";
import { once } from "node:events";
import { get } from "node:https";
import { chromium } from "playwright";

// Reviewed, operator-maintained destinations. CMS fields never extend this list.
export const reviewedSites = Object.freeze({
  "beast-gym": "https://suryahfitwellandpharma.pages.dev/beast-gym",
  "suryah-medicals": "https://suryahfitwellandpharma.pages.dev/",
  "berserk-gym": "https://sabee16.github.io/br/",
  "primefit-studio": "https://sabee16.github.io/fit/",
  "a-modern-salon": "https://elegant-piroshki-40f11c.netlify.app/",
  "guntupalli-marbles": "https://heroic-bubblegum-b67622.netlify.app/",
});
const reserved = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.31.196.0", 24],
  ["192.52.193.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["192.175.48.0", 24],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
])
  reserved.addSubnet(network, prefix, "ipv4");
export function permittedAddress(value) {
  return isIPv4(value) && !reserved.check(value, "ipv4");
}
const assetHosts = [
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "assets.mixkit.co",
  "images.unsplash.com",
];

export function checkedDestination(value, site, isDocument) {
  if (!Object.values(reviewedSites).includes(site))
    throw Error("The site has not been reviewed for capture.");
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    (isDocument
      ? url.href !== site
      : ![new URL(site).hostname, ...assetHosts].includes(url.hostname))
  ) {
    throw Error("External destination is outside the capture allowlist.");
  }
  return url;
}

// Node opens the socket to the checked literal IP. DNS cannot change between validation and connection.
async function fetchAsset(value, state, isDocument, headers, depth = 0) {
  const url = checkedDestination(value, state.site, isDocument);
  if (depth > 3 || ++state.count > 160)
    throw Error("Capture request budget exceeded.");
  const ips = await resolve4(url.hostname);
  if (!ips.length || !ips.every(permittedAddress))
    throw Error("A destination resolved outside the public IPv4 range.");
  const result = await new Promise((resolve, reject) => {
    const request = get(
      {
        hostname: ips[0],
        port: 443,
        servername: url.hostname,
        agent: false,
        signal: state.signal,
        path: url.pathname + url.search,
        headers: {
          host: url.hostname,
          "accept-encoding": "identity",
          accept: headers.accept || "*/*",
          "user-agent": headers["user-agent"] || "Vcretix portfolio preview",
          ...(headers.range ? { range: headers.range } : {}),
        },
      },
      (response) => {
        const chunks = [];
        let length = 0;
        response.on("error", reject);
        response.on("data", (chunk) => {
          length += chunk.length;
          state.bytes += chunk.length;
          if (length > 24 * 1024 * 1024 || state.bytes > 84 * 1024 * 1024)
            request.destroy(Error("Capture payload limit exceeded."));
          else chunks.push(chunk);
        });
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            headers: response.headers,
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    request.on("error", reject);
    request.setTimeout(12000, () =>
      request.destroy(Error("External request timed out.")),
    );
  });
  if (result.status >= 300 && result.status < 400 && result.headers.location) {
    return fetchAsset(
      new URL(result.headers.location, url).href,
      state,
      isDocument,
      headers,
      depth + 1,
    );
  }
  return result;
}

export async function openCaptureBrowser() {
  if (process.env.NODE_ENV === "production")
    throw Error("Automatic browser capture is development-only.");
  const sink = createServer((socket) => socket.destroy());
  sink.listen(0, "127.0.0.1");
  await once(sink, "listening");
  try {
    const browser = await chromium.launch({
      chromiumSandbox: true,
      ...(process.env.CAPTURE_CHANNEL
        ? { channel: process.env.CAPTURE_CHANNEL }
        : {}),
      // Unintercepted browser traffic can reach only our connection-refusing proxy.
      proxy: {
        server: "http://127.0.0.1:" + sink.address().port,
        bypass: "<-loopback>",
      },
      args: [
        "--disable-quic",
        "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
        "--host-resolver-rules=MAP * ~NOTFOUND",
        "--js-flags=--max-old-space-size=256",
      ],
    });
    browser.on("disconnected", () => sink.close());
    return browser;
  } catch (error) {
    sink.close();
    throw error;
  }
}

export async function secureCaptureContext(context, projectId) {
  const site = reviewedSites[projectId];
  if (typeof site !== "string") throw Error("Unknown capture project.");
  const cancel = new AbortController();
  const deadline = setTimeout(() => {
    cancel.abort();
    void context.close().catch(() => {});
  }, 85000);
  context.on("close", () => {
    clearTimeout(deadline);
    cancel.abort();
  });
  const state = { site, count: 0, bytes: 0, signal: cancel.signal };
  let mainPage;
  context.on("page", (page) => {
    if (mainPage) void page.close().catch(() => {});
    else mainPage = page;
  });
  await context.routeWebSocket(/.*/, (socket) => socket.close());
  await context.route(/.*/, async (route) => {
    const request = route.request();
    try {
      if (
        request.method() !== "GET" ||
        ![
          "document",
          "stylesheet",
          "image",
          "media",
          "font",
          "script",
          "xhr",
          "fetch",
        ].includes(request.resourceType())
      ) {
        await route.abort();
        return;
      }
      if (request.isNavigationRequest() && request.frame().parentFrame()) {
        await route.abort();
        return;
      }
      const document = request.resourceType() === "document";
      const result = await fetchAsset(
        request.url(),
        state,
        document,
        request.headers(),
      );
      const headers = {};
      for (const name of [
        "content-type",
        "content-range",
        "accept-ranges",
        "access-control-allow-origin",
      ]) {
        if (typeof result.headers[name] === "string")
          headers[name] = result.headers[name];
      }
      if (document)
        headers["content-security-policy"] =
          "object-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'self'; connect-src 'self';";
      await route.fulfill({
        status: result.status,
        headers,
        body: result.body,
      });
    } catch {
      await route.abort().catch(() => {});
    }
  });
}
