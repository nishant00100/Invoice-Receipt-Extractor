const round2 = value => Math.round(value * 100) / 100;
const closeEnough = (a, b, tolerance = 1.5) => Math.abs(a - b) <= tolerance;

function isValidIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateExtraction(data) {
  const checks = [];
  const add = (name, passed, message, severity = "warning") => checks.push({ name, passed, message, severity });

  add("Vendor", Boolean(data.vendor), data.vendor ? "Vendor name extracted." : "Vendor name was not found.");
  add("Document date", Boolean(data.invoiceDate || data.transactionDate), data.invoiceDate || data.transactionDate ? `Date extracted: ${data.invoiceDate || data.transactionDate}` : "Document date was not found.");
  add("Document number", Boolean(data.invoiceNumber), data.invoiceNumber ? `Number extracted: ${data.invoiceNumber}` : "Invoice/receipt number was not found. This can be normal for receipts.");
  add("Total", data.total !== null && data.total !== undefined, data.total != null ? `Total extracted: ${data.total}` : "Total amount was not found.", "error");

  if (data.lineItems.length) {
    const amounts = data.lineItems.map(item => item.amount);
    const allAmounts = amounts.every(value => value !== null && Number.isFinite(value));
    if (allAmounts && data.subtotal !== null) {
      const sum = round2(amounts.reduce((total, value) => total + value, 0));
      add("Line item subtotal", closeEnough(sum, data.subtotal), `Line items sum to ${sum}; subtotal is ${data.subtotal}.`, "error");
    } else {
      add("Line item subtotal", true, "Not checked because line-item amounts or subtotal are unavailable.", "info");
    }

    const datedItems = data.lineItems.filter(item => item.date);
    const invalidIsoDates = datedItems.filter(item => isValidIsoDate(item.date) === false);
    add("Line-item dates", invalidIsoDates.length === 0,
      datedItems.length
        ? `${datedItems.length} of ${data.lineItems.length} line items have an associated date. Printed non-ISO dates are retained for review.`
        : "No individual line-item dates were detected. This may be normal for this document.",
      invalidIsoDates.length ? "warning" : "info");
  } else {
    add("Line items", true, "No line items were detected; this is acceptable for some receipts.", "info");
  }

  if (data.subtotal !== null && data.tax !== null && data.total !== null) {
    const expected = round2(data.subtotal + data.tax);
    add("Subtotal plus tax", closeEnough(expected, data.total), `Subtotal + tax = ${expected}; total = ${data.total}.`, "error");
  } else {
    add("Subtotal plus tax", true, "Not checked because one or more components are not printed or were not extracted.", "info");
  }

  const documentDates = [data.invoiceDate, data.dueDate, data.transactionDate, data.billingPeriodStart, data.billingPeriodEnd].filter(Boolean);
  const invalidDocumentDates = documentDates.filter(value => isValidIsoDate(value) === false);
  if (invalidDocumentDates.length) {
    add("Date format", true, "One or more dates were retained in their original printed format because they could not safely be normalized.", "info");
  } else if (documentDates.length) {
    add("Date format", true, "Available document-level dates use valid ISO calendar dates.", "info");
  }

  const hasCriticalIssue = checks.some(check => check.severity === "error" && !check.passed);
  const passed = !hasCriticalIssue && Boolean(data.vendor) && data.total !== null;
  return { passed, checks };
}
