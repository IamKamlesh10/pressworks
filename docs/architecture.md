# Architecture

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

The parentheses in `(shop)` and `(auth)` group pages without changing their addresses.

**Which way imports go:** `app` uses `components` and `server`; `server` uses `core`; `core` uses nothing outside itself. Components may import *types* from `server`, and server components may call it. Files in `server` are marked `server-only`, so the build fails if one is pulled into the browser.

## How it works

**One scene, four outputs.** `buildScene()` turns a design into outlines in millimetres. The live preview, proof, print PNG and print PDF are all drawn from that list, so what is approved is what prints. `tests/unit/print.test.ts` renders the PDF back to pixels and compares it with the PNG.

**The design studio** (`src/components/studio`) keeps its logic in `hooks/` and its screen in `canvas/`, `panels/` and `fields/`. `use-editor.ts` holds the artwork, `use-canvas-input.ts` handles dragging and keys, and `use-studio-actions.ts` does everything that calls the server.

**The approval gate** is enforced three times: in the interface, in the API, and by database triggers. An order cannot enter production, and a print file cannot be recorded, without an approved proof.

**Print files** are `PW-1001/v2/PW-1001_race-bibs_2026-12-22_row-0001-101.pdf`: one folder per order and version, then OrderID_ProductType_Date_Output. PDFs carry trim and bleed boxes, crop marks and a `CutContour` spot colour for the cutter.

## Growing it

- **New division or product:** add it in Production > Products. No code.
- **Corporate accounts:** `organisations` is already linked to profiles and orders.
- **Mobile app:** use `/api/v1` with a Supabase access token.
- **Full Xero API:** `src/server/documents/xero.ts` already uses Xero's field names; send them instead of writing a CSV.
