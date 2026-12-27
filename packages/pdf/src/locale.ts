export type Locale = "de" | "en";

export interface Labels {
  invoice: string;
  reminder: Record<1 | 2 | 3, string>;
  invoiceDate: string;
  position: string;
  description: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  net: string;
  vat: (ratePercent: number) => string;
  lateFee: string;
  total: string;
  paymentTerms: string;
  reminderText: (number: string) => string;
  mail: {
    invoiceSubject: (number: string) => string;
    invoiceText: (number: string) => string;
    reminderSubject: (title: string, number: string) => string;
    reminderText: (number: string) => string;
  };
}

const translations: Record<Locale, Labels> = {
  de: {
    invoice: "Rechnung",
    reminder: { 1: "Zahlungserinnerung", 2: "Mahnung", 3: "Letzte Mahnung" },
    invoiceDate: "Rechnungsdatum",
    position: "Pos.",
    description: "Beschreibung",
    quantity: "Menge",
    unitPrice: "Einzelpreis",
    amount: "Betrag",
    net: "Zwischensumme",
    vat: (ratePercent) => `USt. ${ratePercent} %`,
    lateFee: "Mahngebühr",
    total: "Gesamtbetrag",
    paymentTerms: "Zahlbar innerhalb von 14 Tagen ohne Abzug.",
    reminderText: (number) =>
      `Zu Rechnung ${number} konnten wir noch keine Zahlung feststellen. Bitte überweisen Sie den offenen Betrag.`,
    mail: {
      invoiceSubject: (number) => `Ihre Rechnung ${number}`,
      invoiceText: (number) =>
        `Guten Tag,\n\nim Anhang finden Sie Ihre Rechnung ${number}.\n\nViele Grüße\nIhr Kontor-Team`,
      reminderSubject: (title, number) => `${title} zu Rechnung ${number}`,
      reminderText: (number) =>
        `Guten Tag,\n\nzu Rechnung ${number} konnten wir noch keine Zahlung feststellen. Die Details finden Sie im Anhang.\n\nViele Grüße\nIhr Kontor-Team`,
    },
  },
  en: {
    invoice: "Invoice",
    reminder: { 1: "Payment reminder", 2: "Second reminder", 3: "Final reminder" },
    invoiceDate: "Invoice date",
    position: "No.",
    description: "Description",
    quantity: "Qty",
    unitPrice: "Unit price",
    amount: "Amount",
    net: "Subtotal",
    vat: (ratePercent) => `VAT ${ratePercent} %`,
    lateFee: "Late fee",
    total: "Total",
    paymentTerms: "Due within 14 days without deduction.",
    reminderText: (number) =>
      `We have not yet received payment for invoice ${number}. Please transfer the outstanding amount.`,
    mail: {
      invoiceSubject: (number) => `Your invoice ${number}`,
      invoiceText: (number) => `Hello,\n\nplease find your invoice ${number} attached.\n\nBest regards\nYour Kontor team`,
      reminderSubject: (title, number) => `${title} for invoice ${number}`,
      reminderText: (number) =>
        `Hello,\n\nwe have not yet received payment for invoice ${number}. Please find the details attached.\n\nBest regards\nYour Kontor team`,
    },
  },
};

export function labels(locale: Locale): Labels {
  return translations[locale];
}

export const countries: Record<Locale, Record<string, string>> = {
  de: { DE: "Deutschland", AT: "Österreich", IE: "Irland" },
  en: { DE: "Germany", AT: "Austria", IE: "Ireland" },
};

const money: Record<Locale, Intl.NumberFormat> = {
  de: new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }),
  en: new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }),
};

const day: Record<Locale, Intl.DateTimeFormat> = {
  de: new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }),
  en: new Intl.DateTimeFormat("en-IE", {
    timeZone: "Europe/Berlin",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }),
};

export function formatMoney(cents: number, locale: Locale): string {
  return money[locale].format(cents / 100);
}

export function formatDate(date: Date, locale: Locale): string {
  return day[locale].format(date);
}
