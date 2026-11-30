# Media storage and screenshot capture

## Uploads

Upload static PNG, JPEG or WebP images through the admin media library. The server checks the file signature, MIME type, frame count and full image decode. Each file may contain up to 40 megapixels and occupy up to 24 MiB. A smaller upload remains usable, with a quality note for desktop images below 1920 × 1080 and mobile images below 1080 × 1920.

The library retains the original bytes and generates WebP previews that preserve aspect ratio. Transcoding respects EXIF orientation. Each replacement receives a new random storage directory. Uploaded filenames serve as display labels. Optional demonstration videos use the project's video link field.

The initial library includes 12 desktop/mobile screenshot records, the original logo and the homepage artwork. These records cover 61 bundled image files. Their variants include the full-resolution PNG screenshots and existing WebP previews.

## Development storage

The development server keeps uploaded originals and derivatives in `media/` inside `CMS_DATA_DIR`, which defaults to `.vcretix-data` at the project root when started there. This directory must remain outside `public/`. Back it up together with the CMS database. A fresh installation restores the bundled portfolio and logo from the packaged assets.

## Production storage

Create a private Supabase Storage bucket named `vcretix-media` or set `CMS_MEDIA_BUCKET` to your private bucket's name. Configure it to accept PNG, JPEG and WebP files, with a per-object limit of at least 24 MiB. Use the server-side Supabase credentials listed in the project environment example. Keep the bucket private, omit direct read and write policies for browser roles, and restrict bucket administration to trusted operators. Supabase distinguishes object downloads on private buckets from direct public URLs. [Supabase bucket access](https://supabase.com/docs/guides/storage/buckets/fundamentals)

The site reads the requested image by media ID and variant after checking its publication state or the administrator's session. New uploads remain private until visible content references them. A 404 for an unpublished asset is expected when signed out. Deployment checks should include an uploaded test image viewed while signed in, signed out, published and unpublished.

## Operator screenshot capture

Install development dependencies and Chromium through `npm ci` and `npx playwright install chromium`. An installed Chrome can be used by setting `CAPTURE_CHANNEL=chrome`. Run the following from the project root.

```shell
node scripts/capture-cms.mjs beast-gym desktop
node scripts/capture-cms.mjs suryah-medicals mobile
node scripts/capture-cms.mjs primefit-studio both
```

Choose a reviewed project ID. The current IDs are `beast-gym`, `suryah-medicals`, `berserk-gym`, `primefit-studio`, `a-modern-salon` and `guntupalli-marbles`. The command prints a unique review directory under `CMS_DATA_DIR/capture-review`. Desktop output is 3840 × 2160 and mobile output is 1170 × 2532. Inspect the files, then upload the selected captures through the media library.

For direct local import, stop the development server so the local database lock is available, then run:

```shell
node scripts/capture-cms.mjs beast-gym both --import
```

The command retains review files and inserts the new images as unlinked library items. Restart the server, review the new images, attach them to the intended project and publish when ready. Direct import is limited to persistent, file-backed development installations. Hosted administrators use the normal upload control.

Both screenshot commands use a fixed list of reviewed destinations, a sandboxed Chromium process and ephemeral per-view contexts. A blocking proxy denies direct browser egress. A Node fetcher resolves approved HTTPS hosts to public IPv4 addresses and connects to the checked addresses with TLS hostname verification. It validates redirect destinations and imposes request, payload and time limits. Browser downloads, service workers and WebSocket connections are disabled. The public server does not launch the capture browser. A developer can review and add a new source URL in `scripts/capture-policy.mjs`; other projects can use manual uploads immediately. [Playwright network controls](https://playwright.dev/docs/network) · [IANA special-purpose IPv4 registry](https://www.iana.org/assignments/iana-ipv4-special-registry/)

## Verification

Run `node --test tests/media.test.js` to check original-byte preservation, dimensions, variants, file validation, object cleanup, protected bundled assets, immutable storage, private bucket handling and the capture destination policy. The Supabase test uses a storage adapter double. An end-to-end test against the configured production bucket requires that deployment's credentials.
