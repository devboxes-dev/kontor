import { zValidator } from "@hono/zod-validator";
import {
  addDays,
  customers,
  type Database,
  findInvoice,
  invoices,
  leipzigDate,
  lineItems,
  reminders,
} from "@kontor/db";
import { renderInvoicePdf } from "@kontor/pdf";
import { and, asc, desc, eq, gte, isNull, lt } from "drizzle-orm";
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

const berlinDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function monthStart(year: number, month: number) {
  const date = new Date(Date.UTC(year, month - 1, 1, 12));
  const offset = new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Berlin",
    timeZoneName: "longOffset",
  })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")!.value.replace("GMT", "");
  return new Date(`${date.toISOString().slice(0, 7)}-01T00:00:00${offset}`);
}

function previousMonthRange(now: Date) {
  const parts = Object.fromEntries(berlinDate.formatToParts(now).map(({ type, value }) => [type, value]));
  const year = Number(parts.year);
  const month = Number(parts.month);
  const previousMonth = month === 1 ? 12 : month - 1;
  return {
    from: monthStart(year, month - 1),
    to: monthStart(year, month),
    label: `${month === 1 ? year - 1 : year}-${String(previousMonth).padStart(2, "0")}`,
  };
}

function germanCsvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

function germanInvoiceCsv(
  rows: Array<{
    number: string;
    customer: string;
    issuedAt: Date;
    dueOn: string;
    paidAt?: Date | null;
    vatRatePercent: number;
    lineQuantity: number;
    unitPriceCents: number;
  }>,
  lateFees: Map<string, number>,
  paid = false,
) {
  const date = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin" });
  const money = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const headers = paid
    ? ["Nummer", "Kunde", "Rechnungsdatum", "Fällig am", "Bezahlt am", "Betrag inkl. MwSt."]
    : ["Nummer", "Kunde", "Rechnungsdatum", "Fällig am", "Betrag inkl. MwSt."];
  const lines = [headers.map(germanCsvCell).join(";")];
  const grouped = new Map<string, typeof rows>();
  for (const row of rows) grouped.set(row.number, [...(grouped.get(row.number) ?? []), row]);
  for (const items of grouped.values()) {
    const invoice = items[0]!;
    const netCents = items.reduce((sum, item) => sum + item.lineQuantity * item.unitPriceCents, 0);
    const totalCents = netCents + Math.round((netCents * invoice.vatRatePercent) / 100) + (lateFees.get(invoice.number) ?? 0);
    lines.push([
      invoice.number,
      invoice.customer,
      date.format(invoice.issuedAt),
      date.format(new Date(`${invoice.dueOn}T12:00:00Z`)),
      ...(paid ? [date.format(invoice.paidAt!)] : []),
      money.format(totalCents / 100),
    ].map(germanCsvCell).join(";"));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

async function invoiceLateFees(db: Database) {
  const rows = await db
    .select({ number: invoices.number, level: reminders.level, lateFeeCents: reminders.lateFeeCents })
    .from(reminders)
    .innerJoin(invoices, eq(reminders.invoiceId, invoices.id));
  const highest = new Map<string, { level: number; cents: number }>();
  for (const row of rows) {
    if (row.level > (highest.get(row.number)?.level ?? 0)) {
      highest.set(row.number, { level: row.level, cents: row.lateFeeCents });
    }
  }
  return new Map([...highest].map(([number, fee]) => [number, fee.cents]));
}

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
      return c.body(germanInvoiceCsv(rows, await invoiceLateFees(db)), 200, {
        "content-type": "text/csv; charset=utf-8; header=present",
        "content-disposition": 'attachment; filename="offene-rechnungen.csv"',
      });
    })
    .get("/export-paid.csv", async (c) => {
      const { from, to, label } = previousMonthRange(new Date());
      const rows = await db
        .select({
          number: invoices.number,
          customer: customers.name,
          issuedAt: invoices.issuedAt,
          dueOn: invoices.dueOn,
          paidAt: invoices.paidAt,
          vatRatePercent: invoices.vatRatePercent,
          lineQuantity: lineItems.quantity,
          unitPriceCents: lineItems.unitPriceCents,
        })
        .from(invoices)
        .innerJoin(customers, eq(invoices.customerId, customers.id))
        .innerJoin(lineItems, eq(lineItems.invoiceId, invoices.id))
        .where(and(gte(invoices.paidAt, from), lt(invoices.paidAt, to)))
        .orderBy(asc(invoices.paidAt));
      return c.body(germanInvoiceCsv(rows, await invoiceLateFees(db), true), 200, {
        "content-type": "text/csv; charset=utf-8; header=present",
        "content-disposition": `attachment; filename="bezahlte-rechnungen-${label}.csv"`,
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
