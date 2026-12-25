import { describe, expect, it } from "vitest";
import { renderInvoicePdf } from "../src/index.ts";
import { invoice } from "./fixtures.ts";
import { pdfText } from "./pdf-text.ts";

describe("renderInvoicePdf", () => {
  it("renders an invoice", async () => {
    expect(await pdfText(await renderInvoicePdf(invoice))).toMatchSnapshot();
  });

  it("renders an English invoice for an English-speaking customer", async () => {
    const english = { ...invoice, customer: { ...invoice.customer, locale: "en" as const } };
    const text = (await pdfText(await renderInvoicePdf(english))).join(" ");
    expect(text).toContain("Invoice date");
    expect(text).toContain("Description");
    expect(text).toContain("Subtotal");
    expect(text).toContain("€29.00");
    expect(text).not.toContain("Rechnung");
  });

  it("prints the country for addresses outside Germany", async () => {
    const austrian = { ...invoice, customer: { ...invoice.customer, postalCode: "1070", city: "Wien", country: "AT" } };
    expect(await pdfText(await renderInvoicePdf(austrian))).toContain("Österreich");
  });

  it("renders a reminder with the late fee", async () => {
    const reminder = { ...invoice, reminder: { level: 2 as const, lateFeeCents: 500 } };
    expect(await pdfText(await renderInvoicePdf(reminder))).toMatchSnapshot();
  });
});
