import { zValidator } from "@hono/zod-validator";
import {
  addDays,
  csvLines,
  customers,
  type Database,
  findInvoice,
  invoices,
  leipzigDate,
  lineItems,
} from "@kontor/db";
import { renderInvoicePdf } from "@kontor/pdf";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";

const paymentTermDays = 14;

// German Excel reads a semicolon-separated CSV with comma decimals and a UTF-8 BOM.
const euros = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const csvHeader = ["Nummer", "Kunde", "Rechnungsdatum", "Fällig am", "Betrag"];

const invoiceInput = z.object({
  customerId: z.uuid(),
  lines: z
    .array(
      z.object({
        description: z.string().min(1),
        quantity: z.int().positive(),
        unitPriceCents: z.int().nonnegative(),
      }),
    )
    .min(1),
});

const idParam = z.object({ id: z.uuid() });

export function invoiceRoutes(db: Database) {
  return new Hono()
    .get("/", zValidator("query", z.object({ status: z.literal("open").optional() })), async (c) => {
      const open = c.req.valid("query").status === "open";
      const rows = await db
        .select({
          id: invoices.id,
          number: invoices.number,
          customer: customers.name,
          issuedAt: invoices.issuedAt,
          dueOn: invoices.dueOn,
          paidAt: invoices.paidAt,
        })
        .from(invoices)
        .innerJoin(customers, eq(invoices.customerId, customers.id))
        .where(open ? isNull(invoices.paidAt) : undefined)
        .orderBy(open ? asc(invoices.dueOn) : desc(invoices.issuedAt));
      return c.json(rows);
    })
    .get("/open.csv", async (c) => {
      const rows = await db
        .select({
          number: invoices.number,
          customer: customers.name,
          issuedOn: sql<string>`to_char(${invoices.issuedAt} at time zone 'Europe/Berlin', 'DD.MM.YYYY')`,
          dueOn: sql<string>`to_char(${invoices.dueOn}, 'DD.MM.YYYY')`,
          netCents: sql<number>`sum(${lineItems.quantity} * ${lineItems.unitPriceCents})`.mapWith(Number),
          vatRatePercent: invoices.vatRatePercent,
        })
        .from(invoices)
        .innerJoin(customers, eq(invoices.customerId, customers.id))
        .innerJoin(lineItems, eq(lineItems.invoiceId, invoices.id))
        .where(isNull(invoices.paidAt))
        .groupBy(invoices.id, customers.name)
        .orderBy(asc(invoices.dueOn), asc(invoices.number));
      const lines = rows.map((row) => [
        row.number,
        row.customer,
        row.issuedOn,
        row.dueOn,
        // Gross total: VAT rounded once on the net sum, as on the invoice PDF.
        euros.format((row.netCents + Math.round((row.netCents * row.vatRatePercent) / 100)) / 100),
      ]);
      return c.body("﻿" + csvLines([csvHeader, ...lines]), 200, {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="offene-rechnungen-${leipzigDate(new Date())}.csv"`,
      });
    })
    .post("/", zValidator("json", invoiceInput), async (c) => {
      const input = c.req.valid("json");
      const issuedAt = new Date();
      const issuedOn = leipzigDate(issuedAt);
      const invoice = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(invoices)
          .values({
            customerId: input.customerId,
            issuedAt,
            dueOn: addDays(issuedOn, paymentTermDays),
          })
          .returning();
        await tx
          .insert(lineItems)
          .values(input.lines.map((line, index) => ({ ...line, invoiceId: created!.id, position: index + 1 })));
        return created!;
      });
      return c.json(invoice, 201);
    })
    .get("/:id", zValidator("param", idParam), async (c) => {
      const invoice = await findInvoice(db, c.req.valid("param").id);
      return invoice ? c.json(invoice) : c.notFound();
    })
    .get("/:id/pdf", zValidator("param", idParam), async (c) => {
      const invoice = await findInvoice(db, c.req.valid("param").id);
      if (!invoice) return c.notFound();
      const pdf = await renderInvoicePdf(invoice);
      return c.body(new Uint8Array(pdf), 200, {
        "content-type": "application/pdf",
        "content-disposition": `inline; filename="Rechnung-${invoice.number}.pdf"`,
      });
    })
    .post("/:id/payment", zValidator("param", idParam), async (c) => {
      const [paid] = await db
        .update(invoices)
        .set({ paidAt: new Date() })
        .where(and(eq(invoices.id, c.req.valid("param").id), isNull(invoices.paidAt)))
        .returning();
      return paid ? c.json(paid) : c.notFound();
    });
}
