# Database

The full schema, with comments, is in `supabase/migrations`.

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
