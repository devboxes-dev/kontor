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

  it("wraps a long description instead of running through quantity and price", async () => {
    const long = {
      ...invoice,
      lines: [
        {
          description:
            "Einrichtung und Datenübernahme aus dem alten Programm, inklusive Schulung vor Ort für vier Personen",
          quantity: 1,
          unitPriceCents: 45000,
        },
      ],
    };
    const lines = await pdfText(await renderInvoicePdf(long));
    const first = lines.findIndex((line) => line.includes("Einrichtung und"));
    expect(first).toBeGreaterThan(-1);
    // The full description does not fit on one line, so it wraps: the rest
    // sits on the next line instead of running through the other columns.
    expect(lines[first]).not.toContain("Personen");
    expect(lines[first]).toContain("450,00 €");
    expect(lines[first + 1]).not.toContain("€");
    expect(lines.slice(first + 1, first + 3).join(" ")).toContain("Personen");
  });

  it("renders a reminder with the late fee", async () => {
    const reminder = { ...invoice, reminder: { level: 2 as const, lateFeeCents: 500 } };
    expect(await pdfText(await renderInvoicePdf(reminder))).toMatchSnapshot();
  });
});
