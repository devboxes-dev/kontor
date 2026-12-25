import { zValidator } from "@hono/zod-validator";
import {
  addDays,
  customers,
  type Database,
  findInvoice,
  invoices,
  leipzigDate,
  lineItems,
} from "@kontor/db";
import { renderInvoicePdf } from "@kontor/pdf";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";

const paymentTermDays = 14;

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
    .get("/export.csv", async (c) => {
      const rows = await db
        .select({
          number: invoices.number,
          customer: customers.name,
          issuedAt: invoices.issuedAt,
          dueOn: invoices.dueOn,
          vatRatePercent: invoices.vatRatePercent,
          lineQuantity: lineItems.quantity,
          unitPriceCents: lineItems.unitPriceCents,
        })
        .from(invoices)
        .innerJoin(customers, eq(invoices.customerId, customers.id))
        .innerJoin(lineItems, eq(lineItems.invoiceId, invoices.id))
        .where(isNull(invoices.paidAt))
        .orderBy(asc(invoices.dueOn));
      const grouped = new Map<string, (typeof rows)[number][]>();
      for (const row of rows) grouped.set(row.number, [...(grouped.get(row.number) ?? []), row]);
      const cell = (value: string) => `"${value.replaceAll('"', '""')}"`;
      const date = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin" });
      const money = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const lines = [
        ["Nummer", "Kunde", "Rechnungsdatum", "Fällig am", "Betrag"].map(cell).join(";"),
        ...[...grouped.values()].map((items) => {
          const invoice = items[0]!;
          const netCents = items.reduce((sum, item) => sum + item.lineQuantity * item.unitPriceCents, 0);
          const totalCents = netCents + Math.round((netCents * invoice.vatRatePercent) / 100);
          return [
            invoice.number,
            invoice.customer,
            date.format(invoice.issuedAt),
            date.format(new Date(`${invoice.dueOn}T12:00:00Z`)),
            money.format(totalCents / 100),
          ].map(cell).join(";");
        }),
      ];
      return c.body(`\uFEFF${lines.join("\r\n")}\r\n`, 200, {
        "content-type": "text/csv; charset=utf-8; header=present",
        "content-disposition": 'attachment; filename="offene-rechnungen.csv"',
      });
    })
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
