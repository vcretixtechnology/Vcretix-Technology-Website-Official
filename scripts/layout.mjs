import { introMarkup } from "./intro.mjs";
import { services } from "../data/services.js";
export const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
export const logo = "assets/images/brand/vcretix.png";
const instagram = "https://www.instagram.com/vcretix_technology/";
export const wa =
  "https://wa.me/919791005381?text=" +
  encodeURIComponent(
    "Hello Vcretix Technology! I would like to discuss a project requirement with your team.",
  );
export const links = [
  ["index", "Home"],
  ["services", "Services"],
  ["portfolio", "Portfolio"],
  ["about", "About Us"],
  ["contact", "Contact"],
];
const paths = {
  web: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 6.6h.1M9 6.6h.1"/>',
  app: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 5h4M11 19h2"/>',
  layers: '<path d="m12 2 10 6-10 6L2 8zM2 12l10 6 10-6M2 16l10 6 10-6"/>',
  billing: '<path d="M5 2h14v20l-3-2-4 2-4-2-3 2zM8 7h8M8 11h8M8 15h4"/>',
  nodes:
    '<rect x="8" y="8" width="8" height="8" rx="1"/><path d="M4 4l4 4m8 8 4 4M4 20l4-4m8-8 4-4"/><circle cx="3" cy="3" r="1.5"/><circle cx="21" cy="3" r="1.5"/><circle cx="3" cy="21" r="1.5"/><circle cx="21" cy="21" r="1.5"/>',
  brand: '<path d="M12 2 3 17l9 5 9-5zM12 2v20M3 17l9-5 9 5"/>',
  talk: '<path d="M21 11a9 9 0 0 1-13 8l-5 2 1.4-5A9 9 0 1 1 21 11Z"/><path d="M8 10h8m-8 4h5"/>',
  wa: '<path d="M20.5 11.5a8.6 8.6 0 0 1-12.8 7.6L3 20.5l1.4-4.6a8.6 8.6 0 1 1 16.1-4.4Z"/><path d="M8.3 7.1c-.8.1-1.1.9-.9 1.9.5 2.9 3.2 5.7 6.2 6.6.8.2 1.8.1 2.2-.7l.4-1-2.3-1.1-.8 1c-1.6-.6-2.8-1.8-3.4-3.2l.8-.9-.9-2.4Z" fill="currentColor" stroke="none"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
};
export const icon = (name, size = 24) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
export const mark = (className = "") =>
  `<img class="brand ${className}" src="${logo}" srcset="assets/images/brand/vcretix-600.png 600w, assets/images/brand/vcretix-1200.png 1200w, ${logo} 2400w" sizes="${className === "large" ? "(max-width:760px) 54vw, 390px" : "140px"}" width="2400" height="1412" alt="Vcretix Technology">`;
export const label = (txt) =>
  `<span class="kicker"><i aria-hidden="true"></i>${txt}</span>`;
export const btn = (url, txt, kind = "solid") =>
  `<a class="button ${kind}" href="${esc(url)}">${txt}</a>`;
export function cta() {
  return `<section class="cta"><div class="wrap cta-body"><div>${label("Project enquiries")}<h2>Have an idea?<br>Let’s bring it to life.</h2><p>Tell us what you envision. Together, we can create a digital solution designed around your goals.</p></div><div class="actions">${btn("contact.html", "Start Your Project", "light")}${btn(wa, "Connect on WhatsApp", "outline-light")}</div></div></section>`;
}
export function layout(id, title, description, content, site) {
  const navLinks = links
    .map(
      ([url, name]) =>
        `<a href="${url}.html" ${url === id ? 'aria-current="page"' : ""}>${name}</a>`,
    )
    .join("");
  const noindex = ["404", "thank-you"].includes(id);
  const pageTitle = id === "index"
    ? "Vcretix Technology | " + title
    : title + " | Vcretix Technology";
  const pageUrl = site && new URL(id === "index" ? "/" : "/" + id, site).href;
  const shareImage = site ? new URL("assets/images/brand/vcretix-1200.png", site).href : logo;
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Vcretix Technology",
    foundingDate: "2024",
    email: "vcretixtechnology@gmail.com",
    telephone: "+919791005381",
    logo: shareImage,
    ...(site && { "@id": site + "#organization", url: site, alternateName: "Vcretix", sameAs: [instagram] }),
  };
  const structured = (data) =>
    '<script type="application/ld+json">' + JSON.stringify(data).replaceAll("<", "\\u003c") + "</script>";
  const identity = !site || id === "index" ? structured(organization) : "";
  const siteName = site && id === "index"
    ? structured({
        "@context": "https://schema.org",
        "@type": "WebSite",
        url: site,
        publisher: { "@id": site + "#organization" },
        name: "Vcretix Technology",
        alternateName: "Vcretix",
      })
    : "";
  const pageMeta = site && !noindex
    ? `<link rel="canonical" href="${pageUrl}"><meta property="og:url" content="${pageUrl}"><meta property="og:image:alt" content="Vcretix Technology logo"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image:alt" content="Vcretix Technology logo">`
    : "<!-- production-meta -->";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${esc(pageTitle)}</title><meta name="description" content="${esc(description)}"><meta property="og:type" content="website"><meta property="og:site_name" content="Vcretix Technology"><meta property="og:title" content="${esc(pageTitle)}"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${shareImage}">${pageMeta}
${noindex ? '<meta name="robots" content="noindex,follow">' : ""}
${identity}${siteName}<link rel="icon" href="assets/images/brand/vcretix-600.png"><link rel="preload" href="assets/fonts/space.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="css/site.css"><link rel="stylesheet" href="css/motion.css?v=4">
<script defer src="js/main.js?v=4"></script>${["contact", "portfolio", "thank-you"].includes(id) ? `<script defer src="js/${id}.js"></script>` : ""}</head><body data-page="${id}" data-intro="true" data-motion="true">${links.some(([url]) => url === id) ? introMarkup() : ""}<a class="skip" href="#main">Skip to content</a>
<header class="site-head"><div class="wrap head-inner"><a class="home-mark" href="index.html" aria-label="Vcretix Technology home">${mark()}</a><nav aria-label="Main navigation" class="desk-nav">${navLinks}</nav><a class="button solid talk" href="contact.html#enquiry">${icon("talk", 17)} Let’s Talk</a><button class="menu-toggle" hidden type="button" aria-haspopup="dialog" aria-controls="mobnav" aria-expanded="false" aria-label="Open navigation"><span></span><span></span></button></div></header><dialog id="mobnav" class="menu" aria-label="Site navigation"><div class="menu-top">${mark()}<button type="button" class="close" aria-label="Close navigation">×</button></div><nav aria-label="Mobile navigation">${navLinks}</nav>${btn("contact.html#enquiry", "Let’s Talk")}</dialog>
<main id="main">${content}</main>
<footer><div class="wrap"><div class="foot-grid"><div><a href="index.html" aria-label="Vcretix Technology home">${mark()}</a><h3>You Dream. We Create.</h3><p>Design and development for businesses bringing new digital products to life.</p></div><div><h3>Studio</h3>${navLinks}</div><div><h3>Capabilities</h3>${services.map((s) => `<a href="services.html#${s.id}">${s.name}</a>`).join("")}</div><div><h3>Contact</h3><a href="tel:+919791005381">+91 9791005381</a><a href="mailto:vcretixtechnology@gmail.com">vcretixtechnology@gmail.com</a><a href="${wa}">WhatsApp</a><a href="${instagram}">Instagram</a></div></div><div class="foot-end"><span>© <span data-year>2026</span> Vcretix Technology. All rights reserved.</span><div class="foot-links">${links.some(([url]) => url === id) ? '<a class="button outline intro-replay-link" data-replay-intro href="#studio-intro">Replay logo intro</a>' : ""}<a href="privacy.html">Privacy Policy</a></div></div></div></footer>
${links.some(([url]) => url === id) ? `<a class="float-wa" aria-label="Discuss a project on WhatsApp" href="${wa}">${icon("wa", 26)}</a>` : ""}</body></html>`;
}
