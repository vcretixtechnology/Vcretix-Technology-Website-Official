# Production migration checkpoint

The official GitHub repository is `vcretixtechnology/Vcretix-Technology-Website-Official`. The production migration branch starts at the verified removal commit on `main`. The approved website source was restored from the repository import prepared from the supplied ZIP. The ZIP's local environment file, database and installed dependencies were excluded.

## Supabase setup

Use the newly authorized `vcretixagency` Free organization and the dedicated `vcretix-technology-production` project in Mumbai (`ap-south-1`). Apply the three migrations in timestamp order to the new project. The first provisions the private CMS schema. The second creates the enquiries and email delivery tables. The third seeds the approved portfolio and creates the private image bucket. Existing client projects are outside this deployment.

`enquiry` accepts a validated JSON request from the approved website origin and requires an idempotency key. It stores the enquiry and a pending notification record in one transaction before attempting email. Raw request content and provider errors stay out of function logs. The function uses its server-side `SUPABASE_DB_URL`, `VCRETIX_ENQUIRY_RATE_SECRET`, and optional `VCRETIX_ALLOWED_ORIGINS`. The SMTP configuration uses `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM`. Supabase blocks the supplied configuration's port 587. The function accepts implicit TLS on port 465 for Gmail. Confirm provider acceptance with the original password kept byte-for-byte.

## Website build

Pass the verified public HTTPS enquiry function URL as `VCRETIX_ENQUIRY_ENDPOINT` to `npm run build`. This embeds the endpoint without credentials in the contact page. The generated page keeps the approved form and presents a retryable error if submission fails. GitHub Pages uses the `public` output at the repository subpath.

## Verification and remaining work

Run `node --test tests/edge-enquiry.test.js` for request validation, idempotency, mail failure preservation, and local PostgreSQL migration and access checks. Run `npx deno check --node-modules-dir=none supabase/functions/enquiry/index.ts` for the Edge Function. Run `npm run validate-links` for the static pages.

This is a local checkpoint. The new project is healthy in Mumbai (reference bqharskzrgmwtgcavhem). The CLI must be authorized under the vcretixagency account to apply the migrations, set server secrets, deploy both functions and validate the release.

Build the Pages files with npm run build followed by node scripts/prepare-edge.mjs with VCRETIX_SUPABASE_URL set to the verified public project URL. The script produces the static authentication screens, Edge-backed content loading and enquiry workspace. VCRETIX_PUBLIC_SITE overrides the current GitHub Pages base when a custom domain is purchased. Keep the trailing slash, set the corresponding Edge Function origin and public site values, and allowlist the new admin recovery URL in Supabase Auth. Set DNS and HTTPS on GitHub Pages after domain verification.

The cms function authenticates dashboard requests using Supabase user tokens and a server-side administrator record. Private upload links expire after five minutes. The Edge upload route validates type, dimensions and size and stores originals. Image derivation and email retries are pending. The dashboard and contact flow have passed static browser tests against mocked endpoints. Cloud deployment, RLS testing against Supabase roles, SMTP acceptance, and dashboard mutations against hosted data are still to be verified.
