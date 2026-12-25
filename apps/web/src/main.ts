interface OpenInvoice {
  id: string;
  number: string;
  customer: string;
  issuedAt: string;
  dueOn: string;
}

const leipzigDay = new Intl.DateTimeFormat("de-DE", {
  timeZone: "Europe/Berlin",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const invoiceRows = document.querySelector<HTMLTableSectionElement>("#invoices")!;
const customerForm = document.querySelector<HTMLFormElement>("#customer")!;

async function showOpenInvoices() {
  const response = await fetch("/api/invoices?status=open");
  const invoices: OpenInvoice[] = await response.json();
  invoiceRows.replaceChildren(
    ...invoices.map((invoice) => {
      const row = document.createElement("tr");
      const pdf = document.createElement("a");
      pdf.href = `/api/invoices/${invoice.id}/pdf`;
      pdf.textContent = "PDF";
      const issuedOn = leipzigDay.format(new Date(invoice.issuedAt));
      const dueOn = invoice.dueOn.split("-").reverse().join(".");
      for (const value of [invoice.number, invoice.customer, issuedOn, dueOn]) {
        row.insertCell().textContent = value;
      }
      row.insertCell().append(pdf);
      return row;
    }),
  );
}

customerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const response = await fetch("/api/customers", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(Object.fromEntries(new FormData(customerForm))),
  });
  if (response.ok) {
    customerForm.querySelector("output")!.textContent = "Kunde angelegt.";
    customerForm.reset();
    return;
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Keep the generic message when the server returns a non-JSON error response.
  }
  const error = typeof body === "object" && body !== null && "error" in body ? body.error : null;
  let issues: unknown[] = [];
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    try {
      const parsed: unknown = JSON.parse(error.message);
      if (Array.isArray(parsed)) issues = parsed;
    } catch {
      // Keep the generic message for responses that don't contain serialized validation issues.
    }
  }
  const issue = issues.find(
    (item): item is { path: string[]; message: string } =>
      typeof item === "object" &&
      item !== null &&
      "path" in item &&
      Array.isArray(item.path) &&
      "message" in item &&
      typeof item.message === "string",
  );
  const fieldLabels: Record<string, string> = {
    postalCode: "Postleitzahl",
    name: "Name",
    email: "E-Mail-Adresse",
    street: "Straße",
    city: "Ort",
    country: "Land",
  };
  const field = issue?.path[0];
  customerForm.querySelector("output")!.textContent =
    field && fieldLabels[field] && issue
      ? `${fieldLabels[field]}: ${issue.message}`
      : "Bitte die Eingaben prüfen.";
});

await showOpenInvoices();
