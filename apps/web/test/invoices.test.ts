import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const openInvoice = {
  id: "8f1d2e3c-4a5b-4c6d-8e9f-0a1b2c3d4e5f",
  number: "2026-00412",
  customer: "Gärtnerei Lindenau GmbH",
  issuedAt: "2026-04-01T08:00:00.000Z",
  dueOn: "2026-04-15",
};

async function loadPage() {
  document.body.innerHTML = readFileSync("index.html", "utf8").match(/<body>(.*)<\/body>/s)![1]!;
  vi.resetModules();
  await import("../src/main.ts");
}

function row() {
  return document.querySelector<HTMLTableRowElement>("#invoices tr")!;
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("open invoices", () => {
  it("marks the invoice as paid and removes it from the list", async () => {
    const payment = vi.fn().mockResolvedValue(Response.json(openInvoice));
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input), "http://localhost");
        if (url.pathname === "/api/invoices" && !init) return Promise.resolve(Response.json([openInvoice]));
        return payment(input, init);
      }),
    );

    await loadPage();
    row().querySelector("button")!.click();
    await vi.waitFor(() => expect(document.querySelector("#invoices tr")).toBeNull());

    expect(payment).toHaveBeenCalledWith(`/api/invoices/${openInvoice.id}/payment`, { method: "POST" });
  });
});
