# Vcretix Technology production deployment

Deployed on 30 November 2026 using GitHub Pages and the dedicated Supabase project. The approved design, logo, animations and portfolio were carried forward. GitHub Pages and Supabase serve production without a local Node server.

- Public website: https://vcretixtechnology.github.io/Vcretix-Technology-Website-Official/
- Admin sign-in: https://vcretixtechnology.github.io/Vcretix-Technology-Website-Official/admin/login.html
- Official repository: https://github.com/vcretixtechnology/Vcretix-Technology-Website-Official
- Production source branch: main. Code release commit: 727aee982aad3348aa88aa43192db73b20a7ff91.
- Pages branch: gh-pages. Deployment commit: 325e784a0e0167f43506e142633eaa98874649a4.
- Supabase: vcretix-technology-production, bqharskzrgmwtgcavhem, South Asia (Mumbai), ap-south-1, vcretixagency Free organization.
- Supabase dashboard: https://supabase.com/dashboard/project/bqharskzrgmwtgcavhem

## Database, storage and deployment

Four version-controlled migrations ran against the dedicated project. The private vcretix schema includes site settings, content records, content relationships, homepage features, administrator role records, legacy sessions and recovery tables, enquiries, enquiry email delivery logs and administrator activity. Public visitors receive published projects through the CMS function. Admin endpoints verify the Supabase user token and active server-side role. The vcretix-media storage bucket is private. The dashboard uploads originals after checking image type, dimensions and size. It uses short-lived signed links for newly uploaded files.

Both Edge Functions, cms and enquiry, are deployed. The enquiry form stores work before attempting email. It includes input validation, origin checks, rate limits and idempotency. The old client account and its projects were outside the deployment.

## Production checks

- Verified the six portfolio projects and the two homepage features. All six external portfolio URLs returned HTTP 200.
- Verified the homepage, portfolio, intro replay, enquiry form and admin sign-in route in Chromium at 320, 390, 768, 1366 and 1920 pixels.
- Submitted a test enquiry from the production form and reached the confirmation screen. A separate production API test retried a submission and received the same reference without a duplicate notification.
- Verified that anonymous and ordinary authenticated roles lack access to private enquiry tables and that every vcretix table has RLS enabled. The signed-out admin API returned 401 and an unapproved enquiry origin returned 403.
- Used a temporary administrator to verify the hosted sign-in, role gate, category creation, image upload, publishing and unpublishing, featuring, service creation and enquiry status updates. Removed the temporary user, upload and test data.
- Gmail accepted the two test notifications and the official administrator's one-time setup email. Inbox receipt wasn't verified directly. Gmail uses implicit TLS on port 465 for the Edge Function, with the supplied password's spacing preserved.
- The approved admin identity is vcretixtechnology@gmail.com. Public registration is disabled and the password minimum is 12 characters. The administrator must complete the emailed password setup before their own sign-in can be verified. Cloud credentials were kept in server configuration and excluded from the repository.

## Remaining limitations

Service records can be managed in the dashboard. A separate service-category editor has not been implemented. Existing portfolio previews are pre-generated. New uploads currently store the original image and do not generate automatic derivatives. Failed email notifications are recorded and visible in the dashboard. The dashboard has no retry control. Official account activation, end-to-end password recovery and full accessibility conformance are unverified. Previously public bundled portfolio images remain static assets even when a project is removed from the public listing. New private uploads use signed access.

## Operating the deployment

Compile the approved site with npm run build, then run node scripts/prepare-edge.mjs with VCRETIX_SUPABASE_URL set to the verified public project URL. Generated public files form the Pages build. The same preparation generates the shared CMS function modules. Run the checked-in Supabase migrations in order and deploy cms and enquiry with the Supabase CLI. See Supabase Edge Function settings for project secrets. Do not copy the archive's local environment file into the public repository.

Run node --test tests/edge-enquiry.test.js, npm run validate-links and deno check for both Edge Function entrypoints. Keep database exports and Storage object backups separately in authorized private storage. Restore the database and bucket together into an isolated project and verify the dashboard role mapping before routing traffic.

## Custom domain and costs

When a domain is purchased, verify it with GitHub Pages, set the required DNS records for the selected apex domain or subdomain, and enable HTTPS in Pages. Rebuild with VCRETIX_PUBLIC_SITE set to the HTTPS base ending in a slash. Update the Functions' allowed origin and site base, and change the Supabase Auth site URL and recovery redirect allowlist. Verify canonical URLs, sitemap, enquiry submission and admin sign-in on the new host before sending traffic there.

This deployment uses GitHub Pages, Supabase Free and the existing Gmail account. No paid infrastructure or domain was purchased. The Supabase Free plan currently includes a 500 MB database, 1 GB file storage and a 5 GB egress allowance, with a separate cached egress allowance. Free projects may pause after a week of inactivity. Gmail and Edge Functions have their own throughput limits.

- https://supabase.com/pricing
- https://supabase.com/docs/guides/functions/limits
- https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
