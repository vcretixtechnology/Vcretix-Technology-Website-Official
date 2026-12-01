import { readFile, writeFile, copyFile, mkdir } from "node:fs/promises";
import {
  services,
  serviceNames,
  methods,
  timelines,
} from "../data/services.js";
import { esc, layout, mark, label, icon, btn, cta, wa } from "./layout.mjs";
const projects = JSON.parse(await readFile("data/projects.json", "utf8"));
const productionSite =
  process.env.WORKERS_CI === "1" && process.env.WORKERS_CI_BRANCH === "main"
    ? "https://vcretixtechnology.online/"
    : undefined;
await mkdir("public/assets/fonts", { recursive: true });
for (const [pkg, alias] of [
  ["manrope", "manrope"],
  ["space-grotesk", "space"],
]) {
  const base = "node_modules/@fontsource-variable/" + pkg;
  await copyFile(
    base + "/files/" + pkg + "-latin-wght-normal.woff2",
    "public/assets/fonts/" + alias + ".woff2",
  );
  await copyFile(
    base + "/LICENSE",
    "public/assets/fonts/" + alias + "-LICENSE.txt",
  );
}
async function page(id, title, desc, body) {
  let html = layout(id, title, desc, body, productionSite);
  if (productionSite) {
    html = html.replace(
      /href="(?:index|(services|portfolio|about|contact|privacy))\.html(?=["?#])/g,
      (_, page) => 'href="/' + (page || ""),
    );
  }
  if (id === "contact" && process.env.VCRETIX_ENQUIRY_ENDPOINT) {
    const endpoint = new URL(process.env.VCRETIX_ENQUIRY_ENDPOINT);
    if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.search || endpoint.hash)
      throw new Error("VCRETIX_ENQUIRY_ENDPOINT must be a public HTTPS URL with no credentials or query.");
    html = html.replace("</head>", '<meta name="vcretix-enquiry-endpoint" content="' + esc(endpoint.href) + '"></head>');
  }
  await writeFile("public/" + id + ".html", html);
}
const heroArt =
  '<figure class="sculpture"><img src="assets/images/backgrounds/form-1120.webp" srcset="assets/images/backgrounds/form-680.webp 680w, assets/images/backgrounds/form-800.webp 800w, assets/images/backgrounds/form-1120.webp 1120w, assets/images/backgrounds/form-1600.webp 1600w" sizes="(max-width:760px) 95vw, 52vw" width="1780" height="1540" alt="A continuous sculptural form made from fine metallic fins" fetchpriority="high"><span class="cross tl" aria-hidden="true"></span><span class="cross br" aria-hidden="true"></span></figure>';
const processSteps = [
  [
    "Discover",
    "Understand your vision, the people you serve and the problem the product needs to solve.",
  ],
  [
    "Design",
    "Shape the content, prototype the journey and agree on a visual direction.",
  ],
  [
    "Develop",
    "Build the approved concept into a working product with the right integrations.",
  ],
  [
    "Test",
    "Check key journeys, responsive layouts, accessibility and performance.",
  ],
  [
    "Launch",
    "Prepare the release, deploy the product and hand over the tools to run it.",
  ],
];
const why = [
  [
    "Customized solutions",
    "We start with the decisions and tasks your business handles each day.",
  ],
  [
    "Professional design",
    "Typography, layout and interaction follow one consistent visual system.",
  ],
  [
    "Business-focused development",
    "We define success around what customers and staff need to accomplish.",
  ],
  [
    "Responsive experiences",
    "The core journey works across the devices your audience uses.",
  ],
  [
    "Performance-conscious engineering",
    "Lightweight pages and appropriately sized assets keep the experience responsive.",
  ],
  [
    "Transparent communication",
    "You see the decisions, scope and progress throughout the project.",
  ],
];
function projectImg(p, eager = false) {
  return `<img src="${esc(p.thumbnail)}" srcset="${esc(p.srcset)}" sizes="(max-width:760px) 94vw, 55vw" alt="${esc(p.name)} website, desktop view" loading="${eager ? "eager" : "lazy"}" width="1920" height="1080">`;
}
function frame(p) {
  return `<div class="browser-frame"><div class="browser-bar" aria-hidden="true"><b></b><b></b><b></b><span>${esc(new URL(p.url).hostname)}</span></div>${projectImg(p)}</div>`;
}
const features = projects
  .filter((p) => p.type === "Client project")
  .map(
    (p) =>
      `<article class="feature"><a class="feature-link" href="portfolio.html#${p.id}">${p.available ? frame(p) : ""}<div class="project-meta"><span>${esc(p.category)}</span><span>Client project</span></div><h3>${esc(p.name)}</h3></a></article>`,
  )
  .join("");
const cards = services
  .map(
    (s) =>
      `<a class="cap-card" href="services.html#${s.id}">${icon(s.icon, 30)}<h3>${s.name}</h3><p>${s.short}</p><span class="text-link">Explore service</span></a>`,
  )
  .join("");
await page(
  "index",
  "Website, App & Custom Software Development",
  "Vcretix Technology designs and develops business websites, mobile apps, custom software and automation. Explore our services and see client projects.",
  `
<div class="wrap"><section class="hero"><div class="hero-copy">${label("Technology studio · Est. 2024")}<h1>You Dream.<br><em>We Create.</em></h1><p>We transform ambitious ideas into powerful digital experiences through innovative technology, thoughtful design and reliable development.</p><div class="actions">${btn("portfolio.html", "Explore Our Work")}${btn("contact.html", "Start Your Project", "outline")}</div></div>${heroArt}</section>
<div class="discipline"><span>Our practice</span><div>Strategy <i>/</i> Design <i>/</i> Development</div></div>
<section class="split section"><div>${label("The studio")}</div><div><h2>Ideas take shape here.</h2><p class="lede">Vcretix Technology is a design and engineering partner for businesses turning an idea into a working digital product.</p><p>Founded in 2024, our studio brings design and development to the same table. We work with you to understand what your customers need and what your team needs to run the product.</p><a class="text-link" href="about.html">Meet the studio</a></div></section></div>
<section class="wash section"><div class="wrap"><div class="section-head"><div>${label("Capabilities")}<h2>What we build.</h2></div>${btn("services.html", "All services", "outline")}</div><div class="cap-grid">${cards}</div></div></section>
<section class="wrap section"><div class="section-head"><div>${label("Portfolio")}<h2>Selected work.</h2></div>${btn("portfolio.html", "View All Projects", "outline")}</div><div class="feature-grid">${features}</div></section>
<section class="process-section"><div class="wrap section"><div class="split"><div>${label("Our process")}<h2>From idea<br>to launch.</h2></div><ol class="process">${processSteps.map(([n, d], i) => `<li><span>0${i + 1}</span><div><h3>${n}</h3><p>${d}</p></div></li>`).join("")}</ol></div></div></section>
<section class="section wrap"><div class="section-head"><div>${label("Why Vcretix")}<h2>Built around your business.</h2></div></div><div class="why">${why.map(([n, d]) => `<div><h3>${n}</h3><p>${d}</p></div>`).join("")}</div></section>${cta()}`,
);
const head = (eyebrow, h1, desc) =>
  `<header class="page-head">${label(eyebrow)}<h1>${h1}</h1><p>${desc}</p></header>`;
await page(
  "services",
  "Web, App & Software Development Services",
  "Explore website design and development, mobile apps, custom software, billing systems, AI automation and branding for your business.",
  `<div class="wrap">${head("Services", "Our capabilities.", "From a first website to the tools behind your operations, we design and develop around the people who will use them.")}<div class="catalog">${services.map((s) => `<article class="service-detail" id="${s.id}"><div class="svc-heading"><div class="svc-icon">${icon(s.icon, 36)}</div><h2>${s.name}</h2></div><div><p class="lede">${s.detail}</p><ul class="scope">${s.scope.map((x) => `<li>${x}</li>`).join("")}</ul>${btn("contact.html?service=" + s.id + "#enquiry", "Discuss Your Project", "outline")}</div></article>`).join("")}</div></div>${cta()}`,
);
const tags = [
  "All projects",
  "Client project",
  "Demo project",
  ...new Set(projects.map((p) => p.category)),
];
const chips = tags
  .map(
    (t, i) =>
      `<button type="button" aria-pressed="${i === 0}" data-filter="${esc(t)}">${esc(t === "Client project" ? "Client projects" : t === "Demo project" ? "Demo projects" : t)}</button>`,
  )
  .join("");
const cases = projects
  .map(
    (p) =>
      `<article class="case" id="${p.id}" data-type="${esc(p.type)}" data-category="${esc(p.category)}"><div class="case-visual">${p.available ? `<div class="preview-tools" hidden><div class="segments"><button type="button" data-view="desktop" aria-pressed="true">Desktop</button><button type="button" data-view="mobile" aria-pressed="false">Mobile</button></div><button type="button" class="expand" data-desktop="${esc(p.desktop)}" data-mobile="${esc(p.mobile)}">${icon("expand", 16)} Expand preview</button></div><div class="preview-stage"><div class="deskshot">${frame(p)}</div><div class="phoneshot" hidden><img src="${esc(p.mobilePreview)}" width="390" height="844" loading="lazy" alt="${esc(p.name)} website, mobile view"></div></div>` : ""}</div><div class="case-copy"><div class="project-meta"><span>${esc(p.type)}</span> / <span>${esc(p.category)}</span></div><h2>${esc(p.name)}</h2><p>${esc(p.description)}</p><ul>${p.highlights.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><a class="text-link" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">View Live Website</a></div></article>`,
  )
  .join("");
await page(
  "portfolio",
  "Website Development Portfolio",
  "Browse Vcretix Technology’s client websites and studio demos. See live projects and desktop and mobile previews.",
  `<div class="wrap">${head("Portfolio", "Our work.", "Explore client websites and studio demos. Open a preview to see how each experience translates from desktop to mobile.")}<div class="filters" hidden role="group" aria-label="Filter projects">${chips}</div><p class="sr" role="status" id="filter-count"></p><div class="case-list">${cases}</div></div><dialog class="viewer" aria-labelledby="preview-title"><header><h2 id="preview-title">Project preview</h2><button class="close" aria-label="Close preview">×</button></header><div class="viewer-scroll"><img alt=""></div></dialog>${cta()}`,
);
await page(
  "about",
  "About the Technology Studio",
  "Meet the founders of Vcretix Technology and learn how the studio approaches website design, software development and long-term collaboration.",
  `<div class="wrap"><div class="about-head">${head("About the studio · Est. 2024", "Turning Ideas Into Digital Reality.", "Vcretix Technology was founded in 2024 with a vision to transform ideas into meaningful digital solutions.")}<div class="identity">${mark("large")}</div></div><section class="split section ruled">${label("Our philosophy")}<div><h2>You Dream.<br>We Create.</h2><p class="lede">Every successful digital product begins with a dream. Our clients imagine what a better experience could look like. Our work gives that idea a form people can use.</p><p>We believe technology should empower businesses, simplify operations and create opportunities for growth. Through creativity, thoughtful design and reliable development, we help businesses bring their digital ambitions to life.</p></div></section><section class="section ruled"><div class="section-head"><div>${label("Leadership")}<h2>Founding team.</h2></div></div><div class="founders">${[
    ["DK", "Dhanush Kumar", "Founder"],
    ["SP", "Sai Purushothaman", "Co-Founder"],
  ]
    .map(
      ([a, n, r]) =>
        `<article><div class="initials" aria-hidden="true">${a}</div><div><span class="meta">${r}</span><h3>${n}</h3></div></article>`,
    )
    .join(
      "",
    )}</div></section></div><section class="wash section"><div class="wrap pair"><div>${label("Mission")}<p class="statement">To empower businesses through innovative, accessible and reliable technology solutions that simplify operations, enhance digital experiences and support business growth.</p></div><div>${label("Vision")}<p class="statement">To become a trusted technology partner for businesses seeking meaningful digital transformation through intelligent software, creative design and modern engineering.</p></div></div></section><section class="section wrap split"><div>${label("Company values")}<h2>What guides<br>our work.</h2></div><ul class="values">${["Innovation", "Creativity", "Quality", "Reliability", "Transparency", "Client satisfaction", "Continuous improvement"].map((x) => `<li>${x}</li>`).join("")}</ul></section>${cta()}`,
);
const options = (values) =>
  values.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join("");
function field(name, caption, control, wide = false, required = false) {
  return `<div class="field ${wide ? "wide" : ""}"><label for="${name}">${caption}${required ? ' <span aria-hidden="true">*</span>' : ""}</label>${control.replace("CONTROL", `id="${name}" name="${name}" aria-describedby="${name}-error" ${required ? "required" : ""}`)}<small class="field-error" id="${name}-error"></small></div>`;
}
const fields = [
  field(
    "fullName",
    "Full name",
    '<input CONTROL autocomplete="name" minlength="2" maxlength="100">',
    false,
    true,
  ),
  field(
    "email",
    "Email address",
    '<input CONTROL type="email" autocomplete="email" maxlength="254">',
    false,
    true,
  ),
  field(
    "phone",
    "Contact number",
    '<input CONTROL type="tel" autocomplete="tel" maxlength="30">',
    false,
    true,
  ),
  field(
    "company",
    "Company or business name",
    '<input CONTROL autocomplete="organization" maxlength="120">',
  ),
  field(
    "service",
    "Required service",
    `<select CONTROL><option value="">Select a service</option>${serviceNames
      .map((name) => {
        const service = services.find((item) => item.name === name);
        return `<option value="${esc(name)}"${service ? ` data-service-id="${esc(service.id)}"` : ""}>${esc(name)}</option>`;
      })
      .join("")}</select>`,
    true,
    true,
  ),
  field(
    "requirements",
    "Project requirements",
    '<textarea CONTROL rows="5" minlength="15" maxlength="5000" placeholder="What would you like to build, and who will use it?"></textarea>',
    true,
    true,
  ),
  field(
    "website",
    "Existing website",
    '<input CONTROL type="url" placeholder="https://" maxlength="500">',
    true,
  ),
  field(
    "method",
    "Preferred contact method",
    `<select CONTROL><option value="">No preference</option>${options(methods)}</select>`,
  ),
  field(
    "timeline",
    "Expected project timeline",
    `<select CONTROL><option value="">Select a timeline</option>${options(timelines)}</select>`,
  ),
  field(
    "additional",
    "Additional information",
    '<textarea CONTROL rows="3" maxlength="2000"></textarea>',
    true,
  ),
].join("");
await page(
  "contact",
  "Contact & Project Enquiries",
  "Send Vcretix Technology a project enquiry for your website, app or software. Reach the studio through the contact form, phone, email or WhatsApp.",
  `<div class="wrap">${head("Project enquiries", "Start a conversation.", "Tell us about the idea, the people it serves and the change you want to make.")}<div class="contact-grid"><aside class="contact-aside">${mark()}<h2>Contact the studio</h2><p>For a quick question or a first conversation, reach us directly.</p><div><span>Email</span><a href="mailto:vcretixtechnology@gmail.com">vcretixtechnology@gmail.com</a></div><div><span>Phone</span><a href="tel:+919791005381">+91 9791005381</a></div><a class="text-link" href="${wa}">Connect on WhatsApp</a></aside><section id="enquiry"><h2>Project enquiry</h2><p>Fields marked * are required.</p><form method="post" action="/api/contact" class="form-grid">${fields}<label class="trap" aria-hidden="true">Leave this field empty<input name="fax" tabindex="-1" autocomplete="off"></label><p class="wide fine">We use these details to respond to your enquiry. Read our <a href="privacy.html">privacy policy</a>.</p><div class="wide"><button type="submit" class="button solid">Send Enquiry</button><p id="form-status" role="status" aria-live="polite"></p><a class="text-link" id="form-alt" hidden href="${wa}">Continue on WhatsApp</a></div></form></section></div></div>`,
);
await page(
  "thank-you",
  "Thank You",
  "Confirmation of a project enquiry submitted to Vcretix Technology.",
  `<section class="wrap result"><div class="success-mark">${icon("check", 32)}</div>${label("Project enquiry")}<h1>Thank you for<br>sharing your vision.</h1><p>Your project enquiry has been submitted successfully. Our team will review your requirements and contact you soon.</p><p id="reference" hidden></p><div class="actions">${btn("index.html", "Return to Home")}${btn("portfolio.html", "Explore Our Work", "outline")}${btn(wa, "Continue on WhatsApp", "outline")}</div></section>`,
);
await page(
  "404",
  "Page Not Found",
  "Find your way back to the Vcretix Technology studio, portfolio or contact page.",
  `<section class="wrap result">${label("Error 404")}<h1>This page took a<br>different direction.</h1><p>The address may have changed. Explore our work or get in touch with the studio.</p><div class="actions">${btn("index.html", "Return to Home")}${btn("portfolio.html", "Explore Our Work", "outline")}${btn("contact.html", "Contact", "outline")}</div></section>`,
);
await page(
  "privacy",
  "Privacy Policy",
  "How Vcretix Technology handles project enquiry information, email delivery, browser storage and direct contact requests.",
  `<div class="wrap">${head("Privacy", "Your enquiry details.", "This policy explains how Vcretix Technology handles information shared through this website.")}<article class="policy"><h2>Information you share</h2><p>The project enquiry form asks for your name, email, phone number, selected service and project requirements. You may also provide a business name, website, contact preference, timeline and additional information. Please keep sensitive personal information out of your project brief.</p><h2>How we use it</h2><p>We use your details to review the request, discuss its scope, prepare a quotation where appropriate and follow up through the contact channels you provide.</p><h2>Transmission and email</h2><p>The form sends your enquiry to our web server. After validation, the server sends it through the studio’s configured email provider to vcretixtechnology@gmail.com. The provider processes the message for delivery. The mailbox and its provider may retain messages and replies.</p><h2>Browser storage and technical data</h2><p>We use session storage to remember the introduction and display your enquiry reference in the current tab. The form does not save your project details to browser storage. The server temporarily counts requests by network address to limit spam. Hosting and email providers may maintain operational logs.</p><h2>External services</h2><p>Portfolio links take you to independent websites. WhatsApp links open a conversation with the studio. Those providers handle information according to their own policies when you use their services.</p><h2>Questions and deletion requests</h2><p>To ask about an enquiry, request a correction or discuss deletion, email <a href="mailto:vcretixtechnology@gmail.com">vcretixtechnology@gmail.com</a>. Include your enquiry reference if you have it. We will review the request and explain what can be updated or removed.</p></article></div>`,
);
console.log("Built eight pages.");
