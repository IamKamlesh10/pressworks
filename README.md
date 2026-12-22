# Pressworks

A web-to-print platform for a print house with six divisions, built from the Digital Heroes PRD (Level 2).
Customers set a size, see the price, design in the browser, approve a proof and pay. Staff run every job from quote to completed and download print-ready files.

**Live site:** https://pressworks-brown.vercel.app (test logins are supplied with the submission, not kept here)

**Stack:** Next.js 16, React 19, Tailwind 4, Supabase (Postgres, Auth, Storage), Stripe Checkout, Node.js on Vercel.

## Set up

1. Create a new Supabase project. Run the two files in `supabase/migrations` in order (SQL editor, or `supabase db push`).
2. Copy `.env.example` to `.env.local` and fill it in. In Vercel, add the same variables under Settings > Environment Variables.
3. `npm install`, then `npm run dev`.
4. Create an account on the site, then make it an administrator:

   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```

**Vercel:** import the repository; no build settings are needed. In Supabase, under Authentication > URL Configuration, set the Site URL to the deployed address and add `https://<your-site>/api/v1/auth/callback` as a redirect URL. In Stripe, add a webhook to `https://<your-site>/api/v1/webhooks/stripe` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`.

`PAYMENTS_DEMO=true` turns on a labelled test checkout that takes no money. It switches itself off when a Stripe key is present.

## Project structure

```
src/
  app/                    Pages and routes (Next.js App Router)
    (shop)/               Home, products, gallery, design studio, checkout
    (auth)/               Sign in, sign up, forgotten and new password
    account/              Customer dashboard
    admin/                Production dashboard
    api/v1/               The API, used by the website and ready for a mobile app
  components/             React components, grouped by the area that uses them
    ui/  layout/          Shared building blocks, site header and footer
    studio/  checkout/  orders/  account/  admin/  auth/
  core/                   Business rules. No framework, no network, no database
    types.ts              Shapes and validation for every product, design and order
    design/               Text fitting, print area, scene building, readiness score
    orders/               Pricing, CSV merging, file naming
  server/                 Code that must never reach the browser
    platform/             Settings, database clients, sign-in, error handling
    services/             Catalogue, orders, payments, uploads, email
    documents/            Proofs, print files, invoices, Xero export
  lib/                    Small helpers: API client, London dates, safe redirects
  proxy.ts                Session refresh and sign-in redirects
supabase/migrations/      Database schema, permissions and starting catalogue
tests/                    unit/, api/ and e2e/
docs/                     Architecture, database and decisions
```

## Documentation

- [Architecture](docs/architecture.md): how the code is organised, how print files are made, how to extend it
- [Database](docs/database.md): tables, relationships and who can do what
- [Decisions](docs/decisions.md): what the brief left open, and what was chosen

## Tests

```bash
npm run format      # tidy the code layout with Prettier
npm test            # engine: pricing, print area, fitting, CSV, PDF against PNG, invoice
npm run test:api    # orders, files, uploads and permissions, against a running site
npm run test:e2e    # the brief's checklist in a real browser (needs Playwright)
```

The last two create accounts and orders, so run them against a local Supabase, not production.
