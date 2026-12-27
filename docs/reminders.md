# Payment reminders

The worker reminds customers of invoices that were sent and are not paid.

## When

The reminder job runs every day at 06:00 Leipzig time. For each overdue invoice it sends at most the next reminder:

| Level | Sent | Title | Late fee |
| --- | --- | --- | --- |
| 1 | 7 days after the due date | Zahlungserinnerung | none |
| 2 | 14 days after the due date | Mahnung | 5,00 € |
| 3 | 21 days after the due date | Letzte Mahnung | 5,00 € |

Since 1.5.0 the job sends nothing on Saturdays and Sundays, and it also skips a customer's public holidays. A reminder that falls on a weekend or a holiday goes out the next working day. Customers told support that reminders on a weekend felt pushy, and many pay on Friday by bank transfer, which only arrives on Monday.

Customers live in every German state and in Austria, and the customer record holds no state, so a day counts as a holiday when it is a public holiday in at least one state of the customer's country — the only rule under which nobody is reminded on their own day off. For a German customer that is the nationwide holidays plus the state holidays like Fronleichnam, Allerheiligen and Buß- und Bettag; for an Austrian customer it is the Austrian holiday calendar. Days that are off in a single town, like the Augsburger Friedensfest, do not count.

## What the customer gets

An email to the customer's address with the reminder as a PDF attachment. The subject names the reminder and the invoice number, for example "Mahnung zu Rechnung 2026-00412". The PDF lists the invoice lines and, from level 2, the late fee.

## Failures

The worker gives up on a mail API call after 10 seconds. When the job fails, the worker runs it again 15 minutes later, up to three attempts in total. Reminders that the job already recorded are not sent again.
