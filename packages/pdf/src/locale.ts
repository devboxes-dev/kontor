const german = {
  invoice: "Rechnung",
  reminder: { 1: "Zahlungserinnerung", 2: "Mahnung", 3: "Letzte Mahnung" },
  invoiceDate: "Rechnungsdatum",
  position: "Pos.",
  description: "Beschreibung",
  quantity: "Menge",
  unitPrice: "Einzelpreis",
  amount: "Betrag",
  net: "Zwischensumme",
  vat: (ratePercent: number) => `USt. ${ratePercent} %`,
  lateFee: "Mahngebühr",
  total: "Gesamtbetrag",
  paymentTerms: "Zahlbar innerhalb von 14 Tagen ohne Abzug.",
  reminderText: (number: string) =>
    `Zu Rechnung ${number} konnten wir noch keine Zahlung feststellen. Bitte überweisen Sie den offenen Betrag.`,
};

const english = {
  invoice: "Invoice",
  reminder: { 1: "Payment reminder", 2: "Payment notice", 3: "Final payment notice" },
  invoiceDate: "Invoice date",
  position: "No.",
  description: "Description",
  quantity: "Quantity",
  unitPrice: "Unit price",
  amount: "Amount",
  net: "Subtotal",
  vat: (ratePercent: number) => `VAT ${ratePercent} %`,
  lateFee: "Late fee",
  total: "Total",
  paymentTerms: "Payable within 14 days without deduction.",
  reminderText: (number: string) => `We have not yet received payment for invoice ${number}. Please transfer the outstanding amount.`,
};

export function labels(locale: "de" | "en" = "de") {
  return locale === "en" ? english : german;
}

export const countries: Record<string, string> = { DE: "Deutschland", AT: "Österreich" };

const money = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

const day = new Intl.DateTimeFormat("de-DE", {
  timeZone: "Europe/Berlin",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function formatMoney(cents: number, locale: "de" | "en" = "de"): string {
  return new Intl.NumberFormat(locale === "en" ? "en-IE" : "de-DE", { style: "currency", currency: "EUR" }).format(cents / 100);
}

export function formatDate(date: Date, locale: "de" | "en" = "de"): string {
  return new Intl.DateTimeFormat(locale === "en" ? "en-IE" : "de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}
