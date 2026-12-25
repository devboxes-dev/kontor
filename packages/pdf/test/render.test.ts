import { describe, expect, it } from "vitest";
import { renderInvoicePdf } from "../src/index.ts";
import { invoice } from "./fixtures.ts";
import { pdfText } from "./pdf-text.ts";

describe("renderInvoicePdf", () => {
  it("renders an invoice", async () => {
    expect(await pdfText(await renderInvoicePdf(invoice))).toMatchSnapshot();
  });

  it("prints the country for addresses outside Germany", async () => {
    const austrian = { ...invoice, customer: { ...invoice.customer, postalCode: "1070", city: "Wien", country: "AT" } };
    expect(await pdfText(await renderInvoicePdf(austrian))).toContain("Österreich");
  });

  it("wraps long descriptions before the quantity and price columns", async () => {
    const longLine = {
      ...invoice,
      lines: [{ ...invoice.lines[0]!, description: "Einrichtung und Datenübernahme aus dem alten Programm, inklusive Schulung vor Ort für vier Personen" }],
    };
    const output = (await pdfText(await renderInvoicePdf(longLine))).join(" ");
    expect(output).toContain("Schulung vor Ort für vier Personen");
    expect(output).toContain("1 29,00 € 29,00 €");
  });

  it("renders a reminder with the late fee", async () => {
    const reminder = { ...invoice, reminder: { level: 2 as const, lateFeeCents: 500 } };
    expect(await pdfText(await renderInvoicePdf(reminder))).toMatchSnapshot();
  });
});
