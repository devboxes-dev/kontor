import { describe, expect, it } from "vitest";
import { renderInvoicePdf } from "../src/index.ts";
import { invoice } from "./fixtures.ts";
import { pdfText } from "./pdf-text.ts";

describe("renderInvoicePdf", () => {
  it("renders an invoice", async () => {
    expect(await pdfText(await renderInvoicePdf(invoice))).toMatchSnapshot();
  });

  it("renders in English for a customer whose language is English", async () => {
    const dublin = {
      ...invoice,
      customer: {
        ...invoice.customer,
        street: "12 Abbey Street",
        postalCode: "D01",
        city: "Dublin",
        country: "IE",
        locale: "en" as const,
      },
    };
    const text = await pdfText(await renderInvoicePdf(dublin));
    expect(text).toContain("Invoice 2026-00412");
    expect(text).toContain("Invoice date: 01/04/2026");
    expect(text).toContain("Ireland");
    expect(text).toContain("Due within 14 days without deduction.");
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
