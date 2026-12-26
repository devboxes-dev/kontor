# Invoices

## Numbers and dates

- Invoice numbers have the form `2026-00412`: the year in Leipzig, then a number from one sequence that never restarts.
- The invoice date is the day in Leipzig when the invoice was created. Payment is due 14 days later.
- VAT is 19 %, rounded once on the net total.

## Payment

`POST /invoices/:id/payment` records a payment and stamps the invoice as paid. The bank import calls it; when the invoice is already paid it answers `409 Conflict` instead of `404`, so a repeated import is not mistaken for a lost invoice. An invoice that does not exist still answers `404`.

## Sending

The worker emails new invoices every 10 minutes, with the PDF attached. Each email carries the idempotency key `invoice-<id>`, so the mail API delivers it only once, even when the job runs again after a failure.

## Language

Each customer has a language, German or English, chosen in the customer form. Invoices, reminders and their emails use the customer's language.

## PDF

`packages/pdf` renders invoices and reminders. Its tests compare the text of the PDF with snapshots in `packages/pdf/test/__snapshots__`. To look at the PDF itself, run `pnpm --filter @kontor/pdf render-fixture invoice.pdf`.
