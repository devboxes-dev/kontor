import { addDays, type Database, findInvoice, invoices, leipzigDate, reminders } from "@kontor/db";
import { labels, renderInvoicePdf } from "@kontor/pdf";
import { and, count, eq, isNotNull, isNull, lt } from "drizzle-orm";
import type { MailSender } from "../mail.ts";

const reminderLevels = [
  { level: 1, daysOverdue: 7, lateFeeCents: 0 },
  { level: 2, daysOverdue: 14, lateFeeCents: 500 },
  { level: 3, daysOverdue: 21, lateFeeCents: 500 },
] as const;

export async function sendReminders(db: Database, mail: MailSender, now = new Date()) {
  const today = leipzigDate(now);
  if (!isWorkingDay(today)) return { sent: 0 };

  const overdue = await db
    .select({ id: invoices.id, dueOn: invoices.dueOn, reminded: count(reminders.id) })
    .from(invoices)
    .leftJoin(reminders, eq(reminders.invoiceId, invoices.id))
    .where(and(isNotNull(invoices.sentAt), isNull(invoices.paidAt), lt(invoices.dueOn, today)))
    .groupBy(invoices.id);

  let sent = 0;
  for (const { id, dueOn, reminded } of overdue) {
    const next = reminderLevels[reminded];
    if (!next || addDays(dueOn, next.daysOverdue) > today) continue;

    const invoice = (await findInvoice(db, id))!;
    const title = labels.reminder[next.level];
    const pdf = await renderInvoicePdf({ ...invoice, reminder: { level: next.level, lateFeeCents: next.lateFeeCents } });
    await mail.send({
      to: invoice.customer.email,
      subject: `${title} zu Rechnung ${invoice.number}`,
      text: `Guten Tag,\n\nzu Rechnung ${invoice.number} konnten wir noch keine Zahlung feststellen. Die Details finden Sie im Anhang.\n\nViele Grüße\nIhr Kontor-Team`,
      attachments: [{ filename: `${title}-${invoice.number}.pdf`, content: pdf }],
    });
    await db.insert(reminders).values({ invoiceId: id, level: next.level, lateFeeCents: next.lateFeeCents, sentOn: today });
    sent++;
  }
  return { sent };
}

function isWorkingDay(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day !== 0 && day !== 6 && !publicHolidays(date.slice(0, 4)).has(date);
}

function publicHolidays(yearText: string): Set<string> {
  const year = Number(yearText);
  const easter = easterSunday(year);
  const dates = [
    `${year}-01-01`, `${year}-01-06`, `${year}-05-01`, `${year}-10-03`,
    `${year}-10-26`, `${year}-11-01`, `${year}-12-08`, `${year}-12-25`, `${year}-12-26`,
    `${year}-03-08`, `${year}-08-15`, `${year}-09-20`, `${year}-10-31`,
    repentanceDay(year),
    addDays(easter, -2), addDays(easter, 1), addDays(easter, 39),
    addDays(easter, 50), addDays(easter, 60),
  ];
  return new Set(dates);
}

function repentanceDay(year: number): string {
  const date = new Date(Date.UTC(year, 10, 23));
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 4) % 7));
  return date.toISOString().slice(0, 10);
}

function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
