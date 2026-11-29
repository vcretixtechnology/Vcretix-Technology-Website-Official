# Vcretix Technology — website and admin dashboard

## Start locally

Extract this ZIP. Open a terminal in the folder containing package.json. Use Node.js 24 and run:

    npm ci
    npm run cms:migrate
    npm run admin:create -- owner@example.com "Studio owner"
    npm start

Use your own email in the third command. Enter a new password of at least 12 characters when prompted. Open http://localhost:3000 for the site or http://localhost:3000/admin for the dashboard. Local setup uses embedded PostgreSQL and stores its database and private media in .vcretix-data. Stop the local server before running setup, backup or capture-import commands against that directory.

## Watch the logo intro

The intro plays automatically on the first visit of a tab session when motion is enabled. Use **Replay logo intro** in the footer to see it any time. Reduced motion skips autoplay. Selecting Replay logo intro explicitly starts the animated sequence. The home page can still start the intro when opened from disk and browser session storage is blocked.

## Manage the site

Use Portfolio to create a draft, assign categories, add descriptions, choose images and preview it. Publish to show it on the portfolio page. Under Featured projects select and order the homepage entries, then save. Website settings controls the number shown. Services controls the catalogue, homepage service selection and enquiry choices. Website content controls copy, founder photographs and page metadata. Media Library supports uploads, replacement, alt text and usage checks. Account settings supports name and password changes. Recovery links require working SMTP.

## Production

Deploy the complete application on a Node-compatible host. Install with npm ci --omit=dev and start with npm start. The public directory alone is an offline design preview. A static Netlify Drop upload cannot run the dashboard or enquiry API.

Create a Supabase project, disable public signups in Auth, and create a PRIVATE storage bucket named vcretix-media. Configure a PostgreSQL connection string for the schema-owning backend role in DATABASE_URL (use TLS), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_PUBLISHABLE_KEY. Keep privileged keys in the host secret store. Use a deployment secret rather than embedding it in source. Set PUBLIC_SITE_URL to the final HTTPS origin, NODE_ENV=production and the SMTP settings from .env.example. Configure HTTPS and the verified proxy hop count for your host. Use one Node instance or shared edge rate limits for multi-instance deployments.

Run cms:migrate and admin:create in the deployed environment, using a dedicated new administrator email. For noninteractive setup, temporarily supply ADMIN_BOOTSTRAP_PASSWORD through a secret manager. Migration creates the private vcretix schema, enables row-level security and seeds the records once. The production identity provider is Supabase Auth. The server issues expiring HTTP-only sessions. Verify sign-in, password recovery, a private image upload and one enquiry received at the studio inbox after connecting the owner accounts.

## Backup and maintenance

For local backup, stop the process and copy the entire CMS_DATA_DIR to protected storage. Restore the whole directory before restarting. For production, take synchronized backups of PostgreSQL (including authentication identities), the private Storage bucket and its metadata. Pause edits while exporting. Restore the database and bucket together into a staging project, configure that project's credentials, then verify admin login, draft privacy and published images before switching traffic. A database dump alone does not contain the uploaded image files.

Run npm test after installing browsers with npx playwright install chromium firefox webkit. npm run lint and npm run validate-links check code and local assets. npm run build regenerates the static baseline from its templates. Ordinary CMS edits take effect immediately through the running server. See MEDIA-GUIDE.md for screenshot capture and media management.
