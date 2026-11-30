# Portfolio source verification

All six public landing pages returned HTTP 200 during the November 28, 2026 inspection. The client and demo classifications come from the supplied project brief. Descriptions reflect visible content and controls. No booking, order, prescription, callback or membership enquiry was submitted to any external business.

## Client websites

- **Beast Gym & Fitness.** Programme pages cover CrossFit, coaching, weight training and Zumba. The navigation includes memberships, a gallery and contact. The hero carousel links to the pharmacy. [Live gym website](https://suryahfitwellandpharma.pages.dev/beast-gym)
- **Suryah Medicals.** The gym’s “Visit Suryah Medicals” link points to `index.html`. The shared domain root serves the pharmacy homepage, with product categories, local delivery details, a cart and WhatsApp ordering. The pharmacy also links back to the gym. [Live pharmacy website](https://suryahfitwellandpharma.pages.dev/)

## Demo websites

- **Berserk Gym.** The page presents training facilities, membership comparisons, a visit section and map directions. The demo uses its map destination for contact. [Live demo](https://sabee16.github.io/br/)
- **PrimeFit Studio.** The page includes training programmes, facility images, fitness articles and an enquiry form with an interest selector. [Live demo](https://sabee16.github.io/fit/)
- **A Modern Salon.** Hair, skin, nail and bridal services sit alongside a package overview and booking request form. The hero video rendered at both viewport sizes. The external host returned HTTP 404 for its video poster and three gallery JPEGs during capture. [Live demo](https://elegant-piroshki-40f11c.netlify.app/)
- **Guntupalli Marbles.** The page introduces stone collections, a four-step selection and delivery process, yard directions and a callback form. [Live demo](https://heroic-bubblegum-b67622.netlify.app/)

## Preview files

Playwright captured the original sites in Chromium. The desktop viewport was 1920 × 1080 CSS pixels at device scale factor 2. The mobile viewport was 390 × 844 CSS pixels at device scale factor 3, with mobile layout and touch enabled. The two client carousels were set to their first slide using their own controls. Sharp verified all original dimensions and generated responsive WebP copies.

Run `npm run screenshots` after installing Chromium with `npx playwright install chromium`, then run `npm run optimize-images`. To use an installed Chrome, set `CAPTURE_CHANNEL=chrome` in the environment first. Each script also accepts one or more project IDs from `projects.json` after `--`.
