# Website and administration upgrade
Delivered 29 November 2026.

The existing eight pages, original logo, six project showcases, six services, two initial homepage features, enquiry mail transport and WhatsApp contact paths were preserved. A skippable 3.6-second introduction now plays once per tab session and respects reduced motion. Page sections reveal as they enter view.

The admin workspace includes overview, projects, categories, featured selections, services, structured website content, a media library, public settings and account controls. Published changes render on the server immediately. Existing screenshots are indexed alongside uploads. Uploads retain originals and generate responsive derivatives. Published references control anonymous access. Media and category usage checks protect referenced records. The CMS validates new values and serializes multi-record edits with revision checks.

Hosted operation uses Supabase PostgreSQL, private Storage and Auth. Local operation uses persistent embedded PostgreSQL, a private filesystem store and salted password hashing. Sessions, recovery tokens and administrator authorization are server-side. Cookie-authenticated writes require same-origin and CSRF checks. Protected pages carry noindex and no-store headers.

Verification included 16 passing backend/media tests, 68 passing browser checks across Chromium, WebKit and Firefox, and eight Chromium accessibility scans included in that browser total. The suite skips repeating those eight scans in the other two engines. Responsive checks cover 320 to 2560 CSS pixels. Admin sign-in, project creation, publishing, preview, featured selection, service and content editing, uploads, attachment, duplication and deletion protection were also exercised through the integrated dashboard. Persistence was verified by reopening the local database. Admin desktop and phone screenshots are in reports.

The mobile first-visit Lighthouse report is in reports/mobile-first-visit.json. Scores: performance 98, accessibility 100, best-practices 100, seo 100. The older lighthouse-mobile.json is the previous release baseline. Final paired intro-disabled performance and a complete physical-device/admin accessibility audit remain unverified.

The live Supabase tenant, public hosting, domain, password recovery inbox and SMTP delivery still require owner configuration and verification. See README.md for startup, first administrator setup, publishing, backup and restore. See MEDIA-GUIDE.md for image workflow and local operator capture.

## Logo intro update

The first-visit check uses a new session key for the upgraded sequence. The homepage falls back to browser history when opening the site from disk with session storage blocked. The footer offers manual replay when the intro is enabled in Website Settings.
