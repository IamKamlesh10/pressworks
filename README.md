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

## How it fits together

| Folder | Holds |
|---|---|
| `src/core` | Pricing, geometry, text fitting, scene building. No framework and no I/O, so the browser, the server and a future mobile app share it |
| `src/server` | Permissions, orders, print files, payments, email. Server only |
| `src/app/api/v1` | The API. The website uses it, and it accepts bearer tokens for a mobile app |
| `src/app`, `src/components` | Pages and interface |
| `supabase/migrations` | Schema, permissions and starting catalogue |

**One scene, four outputs.** `buildScene()` turns a design into outlines in millimetres. The live preview, proof, print PNG and print PDF are all drawn from that list, so what is approved is what prints. `tests/print.test.ts` renders the PDF back to pixels and compares it with the PNG.

**The approval gate** is enforced three times: in the interface, in the API, and by database triggers. An order cannot enter production, and a print file cannot be recorded, without an approved proof.

**Print files** are `PW-1001/v2/PW-1001_race-bibs_2026-12-22_row-0001-101.pdf`: one folder per order and version, then OrderID_ProductType_Date_Output. PDFs carry trim and bleed boxes, crop marks and a `CutContour` spot colour for the cutter.

## Data model

```
divisions 1-n products 1-n templates
profiles 1-n assets, designs, orders        organisations 1-n profiles, orders
orders 1-n order_items 1-n proofs 1-n proof_events
orders 1-n order_events, print_files, email_log
```

A product is one row. Its `spec`, `pricing` and `print` columns hold the allowed sizes, options, rates and print settings, checked by the schemas in `src/core/types.ts`. Order items copy the print settings and price, so catalogue edits never change a live job.

### Who can do what

| | Visitor | Customer | Administrator |
|---|---|---|---|
| Catalogue, gallery, prices, studio | Yes | Yes | Yes |
| Order, upload, save designs | | Own | Own |
| Approve a proof or request changes | | Own orders | |
| See orders and proofs | | Own | All |
| Submit a revised proof | | Own | All |
| Production files, pipeline, reports, users, products | | | Yes |

Administrators cannot approve for a customer, which keeps the approval log honest. Browsers can only read through row-level security; every write that affects money, proofs or production goes through the server. Storage buckets are private and files are shared by links that last one minute.

## Decisions where the brief was silent

| Question | Decision |
|---|---|
| "PRD" is used as the platform's name | Treated as a placeholder; the store is called Pressworks |
| Currency | Pounds: the brief mentions VAT and Xero |
| Who makes proof v1? | The server, straight after payment. Staff step in when changes are requested |
| What moves the pipeline? | Payment and proof decisions move it automatically. Staff record offline payments, complete, reopen and archive |
| Does a reorder need a new approval? | No. The artwork is identical to a version the customer approved; the log names that version. It is charged at today's price |
| "Score / configuration of saved designs" | A print-readiness score out of 100: print area, text fit, colours, image resolution, contrast |
| "Unprintable artwork cannot be created" | The studio holds items inside the print area, and the server refuses anything that is not |
| Basket | One configured job per order, matching one proof thread. The schema already allows several items |
| CSV size | 500 rows per order, to stay inside a serverless time limit. Larger events need a background queue |
| Colour | Files are RGB, with the cutting line as a spot colour. Conversion to CMYK is left to the printer's RIP, which knows its inks |
| Xero lines | Exported as line totals, because Xero rounds unit price × quantity itself and can drift by a penny |
| Artwork at the wrong proportions | Centred, never stretched or cropped, with a warning on the proof |

## Growing it

- **New division or product:** add it in Production > Products. No code.
- **Corporate accounts:** `organisations` is already linked to profiles and orders.
- **Mobile app:** use `/api/v1` with a Supabase access token.
- **Full Xero API:** `src/server/xero.ts` already uses Xero's field names; send them instead of writing a CSV.

## Tests

```bash
npm test            # engine: pricing, print area, fitting, CSV, PDF against PNG, invoice
npm run test:api    # orders, files, uploads and permissions, against a running site
npm run test:e2e    # the brief's checklist in a real browser (needs Playwright)
```

The last two create accounts and orders, so run them against a local Supabase, not production.
