import {renderPage} from './cms/render.js';
import {installCms} from "./cms/index.js";
import express from "express";
import helmet from "helmet";
import compression from "compression";
import { rateLimit } from "express-rate-limit";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { validate } from "./middleware/validation.js";
import { createMailer, deliver } from "./services/email.service.js";
const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
const pages = [
  "index",
  "services",
  "portfolio",
  "about",
  "contact",
  "privacy",
  "thank-you",
  "404",
];
export function createApp({
  env = process.env,
  mailer = createMailer(env),
  limit = 6,
  cms,
} = {}) {
  const app = express();
  const site = env.PUBLIC_SITE_URL ? new URL(env.PUBLIC_SITE_URL).origin : "";
  if (site && !/^https?:\/\//.test(site))
    throw new Error("PUBLIC_SITE_URL must be an HTTP(S) origin.");
  if (env.NODE_ENV === "production" && site && !site.startsWith("https://"))
    throw new Error("Production public URL must use HTTPS.");
  if (env.TRUST_PROXY_HOPS) {
    const hops = Number(env.TRUST_PROXY_HOPS);
    if (!Number.isInteger(hops) || hops < 0)
      throw new Error("Invalid trusted proxy count.");
    app.set("trust proxy", hops);
  }
  app.disable("x-powered-by");
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "script-src": ["'self'"],
          "style-src": ["'self'"],
          "img-src": ["'self'", "blob:"],
          "frame-src":["'self'"],
          "form-action": ["'self'"],
          "upgrade-insecure-requests":
            env.NODE_ENV === "production" ? [] : null,
        },
      },
      strictTransportSecurity:
        env.NODE_ENV === "production" ? undefined : false,
    }),
    compression(),
  );
  if(cms) installCms(app,cms);
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      message:
        "Too many attempts. Please try again in 15 minutes or use WhatsApp.",
    },
  });
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.post(
    "/api/contact",
    limiter,
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      const origin = req.get("origin");
      if (origin && origin !== (site || req.protocol + "://" + req.get("host")))
        return res
          .status(403)
          .json({ message: "Please submit the form from the studio website." });
      if (!req.is(["application/json", "application/x-www-form-urlencoded"]))
        return res.status(415).json({ message: "Unsupported request format." });
      next();
    },
    express.json({ limit: "24kb" }),
    express.urlencoded({ extended: false, limit: "24kb", parameterLimit: 16 }),
    async (req, res) => {
      if (req.body?.fax)
        return res
          .status(400)
          .json({ message: "Unable to process this enquiry." });
      const { data, errors } = validate(req.body, cms ? [...(await cms.repo.state()).services.filter(s=>s.status==="published").map(s=>s.name),"Other Requirements"] : undefined);
      if (Object.keys(errors).length)
        return res
          .status(400)
          .json({ message: "Please check the highlighted fields.", errors });
      if (!mailer)
        return res
          .status(503)
          .json({
            message:
              "Studio email is awaiting configuration. Please contact us on WhatsApp.",
          });
      try {
        const reference = await deliver(mailer, data, env);
        if (req.is("application/x-www-form-urlencoded"))
          return res.redirect(303, "/thank-you.html");
        return res.json({ reference });
      } catch {
        return res
          .status(503)
          .json({
            message:
              "The mail service could not confirm acceptance. Please try again or use WhatsApp.",
          });
      }
    },
  );
  const basePage = (name) =>
    readFileSync(join(publicDir, name + ".html"), "utf8");
  const markup = new Map(
    pages.map((name) => {
      let html = basePage(name);
      if (site) {
        const url = site + (name === "index" ? "/" : "/" + name + ".html");
        const meta =
          '<link rel="canonical" href="' +
          url +
          '"><meta property="og:url" content="' +
          url +
          '">';
        html = html
          .replace("<!-- production-meta -->", meta)
          .replace(
            'content="assets/images/brand/vcretix.png"',
            'content="' + site + '/assets/images/brand/vcretix.png"',
          )
          .replace(
            '"logo":"assets/images/brand/vcretix.png"',
            '"url":"' +
              site +
              '","logo":"' +
              site +
              '/assets/images/brand/vcretix.png"',
          );
      }
      if (name === "404")
        html = html.replace("<head>", '<head><base href="/">');
      return [name, html];
    }),
  );
  app.get("/robots.txt", (_req, res) =>
    res
      .type("text")
      .send(
        "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\n" +
          (site ? "Sitemap: " + site + "/sitemap.xml\n" : ""),
      ),
  );
  app.get("/sitemap.xml", (_req, res) =>
    res.type("application/xml").send(
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        (site
          ? pages
              .filter((x) => !["thank-you", "404"].includes(x))
              .map(
                (x) =>
                  "<url><loc>" +
                  site +
                  (x === "index" ? "/" : "/" + x + ".html") +
                  "</loc></url>",
              )
              .join("")
          : "") +
        "</urlset>",
    ),
  );
  for (const name of pages)
    app.get(
      name === "index" ? ["/", "/index.html"] : "/" + name + ".html",
      (_req, res) =>
        res
          .status(name === "404" ? 404 : 200)
          .type("html")
          .send(markup.get(name)),
    );
  if(cms){
    for(const dir of ['css','js','assets/fonts','assets/icons','assets/images/brand','assets/images/backgrounds']){
      app.use('/'+dir,express.static(join(publicDir,dir),{index:false,maxAge:'1h',dotfiles:'deny'}));
    }
  }else app.use(express.static(publicDir,{index:false,maxAge:'1h',dotfiles:'deny'}));
  app.use(async(_req,res)=>res.status(404).type('html').send(cms?renderPage('404',await cms.repo.state(),site):markup.get('404')));
  app.use((error, _req, res, _next) => {
    const code = error.status === 413 ? 413 : error.status === 400 ? 400 : 500;
    res
      .status(code)
      .json({
        message:
          code === 413
            ? "The enquiry is too large."
            : code === 400
              ? "The enquiry could not be read."
              : "The request could not be completed.",
      });
  });
  return app;
}
