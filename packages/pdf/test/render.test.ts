import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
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

  it("keeps normal row spacing for empty descriptions", async () => {
    const emptyLines = {
      ...invoice,
      lines: [
        { ...invoice.lines[0]!, description: "" },
        { ...invoice.lines[1]!, description: "" },
      ],
    };
    const loading = getDocument({ data: await renderInvoicePdf(emptyLines) });
    const document = await loading.promise;
    const items = (await (await document.getPage(1)).getTextContent()).items;
    const quantityYs = items.flatMap((item) =>
      "str" in item && "transform" in item && ["1", "3"].includes(item.str) && item.transform[4] > 300 && item.transform[4] < 360
        ? [item.transform[5]]
        : [],
    );
    await loading.destroy();
    expect(quantityYs).toHaveLength(2);
    expect(Math.abs(quantityYs[0]! - quantityYs[1]!)).toBe(18);
  });

  it("splits a long unbreakable description token within the description column", async () => {
    const token = "https://example.com/" + "verylongidentifier".repeat(8);
    const longTokenInvoice = {
      ...invoice,
      lines: [{ ...invoice.lines[0]!, description: token }],
    };
    const loading = getDocument({ data: await renderInvoicePdf(longTokenInvoice) });
    const document = await loading.promise;
    const items = (await (await document.getPage(1)).getTextContent()).items;
    const descriptionItems = items.flatMap((item) =>
      "str" in item &&
      "transform" in item &&
      "width" in item &&
      item.transform[4] >= 92 &&
      item.transform[4] < 348 &&
      item.transform[5] < 590
        ? [{ text: item.str, x: item.transform[4], width: item.width }]
        : [],
    );
    expect(descriptionItems.map((item) => item.text).join("")).toBe(token);
    expect(descriptionItems.every((item) => item.x + item.width <= 348)).toBe(true);
    await loading.destroy();
  });

  it("renders a reminder with the late fee", async () => {
    const reminder = { ...invoice, reminder: { level: 2 as const, lateFeeCents: 500 } };
    expect(await pdfText(await renderInvoicePdf(reminder))).toMatchSnapshot();
  });
});
