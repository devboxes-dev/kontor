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

  const result = await response.json();
  let issues: unknown = result.issues;
  if (!issues && typeof result.error?.message === "string") {
    try {
      issues = JSON.parse(result.error.message);
    } catch {
      issues = undefined;
    }
  }
  const labels: Record<string, string> = {
    name: "Name",
    email: "E-Mail",
    street: "Straße",
    postalCode: "PLZ",
    city: "Ort",
    country: "Land",
  };
  const messages = Array.isArray(issues)
    ? issues.flatMap((issue: { path?: unknown; message?: unknown }) => {
        const field = Array.isArray(issue.path) ? issue.path[0] : undefined;
        const label = typeof field === "string" ? labels[field] : undefined;
        return label && typeof issue.message === "string" ? [`${label}: ${issue.message}`] : [];
      })
    : [];
  const message = messages.length ? messages.join("\n") : "Bitte die Eingaben prüfen.";
  customerForm.querySelector("output")!.textContent = message;
});

await showOpenInvoices();
