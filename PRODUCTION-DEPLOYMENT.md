# Production migration checkpoint

The official GitHub repository is `vcretixtechnology/Vcretix-Technology-Website-Official`. The production migration branch starts at the verified removal commit on `main`. The approved website source was restored from the repository import prepared from the supplied ZIP. The ZIP's local environment file, database and installed dependencies were excluded.

## Supabase setup

Use the newly authorized `vcretixagency` Free organization and the dedicated `vcretix-technology-production` project in Mumbai (`ap-south-1`). Apply the three migrations in timestamp order to the new project. The first provisions the private CMS schema. The second creates the enquiries and email delivery tables. The third seeds the approved portfolio and creates the private image bucket. Existing client projects are outside this deployment.

`enquiry` accepts a validated JSON request from the approved website origin and requires an idempotency key. It stores the enquiry and a pending notification record in one transaction before attempting email. Raw request content and provider errors stay out of function logs. The function uses its server-side `SUPABASE_DB_URL`, `VCRETIX_ENQUIRY_RATE_SECRET`, and optional `VCRETIX_ALLOWED_ORIGINS`. The SMTP configuration uses `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM`. Supabase blocks the supplied configuration's port 587. The function accepts implicit TLS on port 465 for Gmail. Confirm provider acceptance with the original password kept byte-for-byte.

## Website build

Pass the verified public HTTPS enquiry function URL as `VCRETIX_ENQUIRY_ENDPOINT` to `npm run build`. This embeds the endpoint without credentials in the contact page. The generated page keeps the approved form and presents a retryable error if submission fails. GitHub Pages uses the `public` output at the repository subpath.

## Verification and remaining work

Run `node --test tests/edge-enquiry.test.js` for request validation, idempotency, mail failure preservation, and local PostgreSQL migration and access checks. Run `npx deno check --node-modules-dir=none supabase/functions/enquiry/index.ts` for the Edge Function. Run `npm run validate-links` for the static pages.

This is a local checkpoint. Project provisioning, hosted migration and function rollout, live email delivery, and the GitHub Pages rollout await the authorized project. The existing CMS still uses Express, so it also needs an Edge-compatible admin API, authenticated static dashboard, media handling and published-content integration. Official admin provisioning requires a strong password entered through a secure interface. Production verification must cover these features before release.
