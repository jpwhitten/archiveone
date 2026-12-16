# Archive Nº1

The shop for [archiveone.studio](https://www.archiveone.studio): photographs sold as made-to-order fine-art prints.

- **Next.js 16** (App Router) on Vercel. This version differs from older Next.js; see `AGENTS.md`.
- **Sanity** holds the photos, collections and orders. The Studio is at `/studio`.
- **Stripe Checkout** takes payment. Its webhook (`/api/webhooks/stripe`) records the order and sends it to a printer.
- **Artelo** prints and ships North American orders. **Prodigi** handles everywhere else. If either is switched off or refuses an order, it goes to the owner by email to place by hand (`lib/fulfillment/dispatcher.ts`).
- **Resend** sends order confirmations, shipping emails and newsletter sign-ups.

## Running it

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>. Copy the environment variables below into `.env.local` first.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm test` | Unit tests (Jest) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generates route types, then runs TypeScript |
| `npm run build` | Production build |
| `npm run setup-pricing -- <slug>` | Creates the Stripe prices for a photo and puts it on sale (test keys only) |
| `npm run check-prodigi` | Checks every print option still exists in Prodigi's catalogue |
| `npm run apply-crops` | Cuts print files to a moved crop |

CI (`.github/workflows/ci.yml`) runs lint, typecheck and tests on every push and pull request.

## Environment variables

| Variable | Needed for |
| --- | --- |
| `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET` | Reading content |
| `SANITY_API_TOKEN` | Writing orders and edition counts |
| `SANITY_REVALIDATE_SECRET` | Showing Sanity edits straight away (see below) |
| `NEXT_PUBLIC_SITE_URL` | Links in emails and Stripe's return addresses, e.g. `https://www.archiveone.studio` |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Checkout and its webhook |
| `STRIPE_PROMOTION_CODES` | `true` to show Stripe's promotion code box at checkout |
| `ARTELO_ENABLED`, `ARTELO_API_KEY` | Sending North American orders to Artelo |
| `PRODIGI_ENABLED`, `PRODIGI_SHIPPING_METHOD` | Sending other orders to Prodigi |
| `PRODIGI_API_KEY`, `PRODIGI_SANDBOX_API_KEY`, `PRODIGI_SANDBOX` | The live key, and the sandbox key used instead while `PRODIGI_SANDBOX=true`. Going live is just removing `PRODIGI_SANDBOX` |
| `PRODIGI_PACKING_SLIP` | `true` packs our own black-and-white packing slip with each Prodigi order (`/api/packing-slip`). Free in black and white; check branding is on in Prodigi's dashboard (Settings → Branding) first |
| `RESEND_API_KEY`, `ORDER_EMAIL_FROM`, `OWNER_EMAIL` | Emails to customers and the owner |
| `RESEND_SEGMENT_ID` | Optional: a segment for newsletter sign-ups |
| `CRON_SECRET` | The daily jobs in `vercel.json`: the shipping check, and the order catch-up that processes any paid checkout the Stripe webhook missed. Both stay off without it |
| `NEXT_PUBLIC_SOLD_OUT` | `true` shows everything as sold out and blocks checkout (needs a redeploy) |

## Showing Sanity edits straight away

Pages refresh from Sanity every 60 seconds by themselves. To show an edit the moment it is published, add a webhook in Sanity (manage.sanity.io → API → Webhooks):

- URL: `https://www.archiveone.studio/api/revalidate`
- Trigger on: create, update, delete
- Filter: `_type in ["photo", "collection"]`
- Projection: `{_type}`
- Secret: the same value as `SANITY_REVALIDATE_SECRET`

## How an order flows

1. The cart posts to `/api/checkout`. It checks every line against Sanity (the price belongs to the photo, the size is allowed, editions have copies left, prices are current), then opens a Stripe Checkout session.
2. Stripe calls `/api/webhooks/stripe` once payment succeeds. The order record in Sanity doubles as a claim. Each step (counting the edition, emailing the customer, sending the print order) is recorded as it is done, so a repeated delivery never repeats a step.
3. Prodigi's webhook and the daily cron add tracking details. Customers can follow their order at `/order/<session id>`.
