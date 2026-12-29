import test from "node:test";
import assert from "node:assert/strict";
import { normalizeExtraction } from "../src/services/normalizeExtraction.js";
import { validateExtraction } from "../src/services/validationService.js";
import { extractionSchema } from "../src/validation/extractionSchema.js";

test("normalizes null and missing optional document fields", () => {
  const result = normalizeExtraction({ invoiceNumber: null, invoiceDate: null, taxId: null, subtotal: null, tax: null, total: "590.00" });
  assert.equal(result.invoiceNumber, null);
  assert.equal(result.invoiceDate, null);
  assert.equal(result.taxId, null);
  assert.equal(result.subtotal, null);
  assert.equal(result.tax, null);
  assert.equal(result.total, 590);
  assert.deepEqual(result.lineItems, []);
});

test("normalizes both array and object evidence boxes", () => {
  const result = normalizeExtraction({ evidence: [
    { field: "total", quote: "$590", box: [10, 20, 30, 40] },
    { field: "vendor", quote: "Shop", box: { x: 1, y: 2, width: 3, height: 4 } }
  ] });
  assert.deepEqual(result.evidence[0].box, { x: 10, y: 20, width: 30, height: 40 });
  assert.deepEqual(result.evidence[1].box, { x: 1, y: 2, width: 3, height: 4 });
});

test("preserves different dates on repeated line-item descriptions", () => {
  const result = normalizeExtraction({ lineItems: [
    { description: "Copies", date: "2023-10-04", quantity: "1400", rate: "$0.07", total: "$98" },
    { description: "Copies", itemDate: "October 9, 2023", qty: 900, unitPrice: 0.07, amount: 63 },
    { description: "Consultation", serviceDate: "2023-11-05", dateLabel: "service_date", amount: 200 }
  ] });
  assert.equal(result.lineItems[0].date, "2023-10-04");
  assert.equal(result.lineItems[1].date, "October 9, 2023");
  assert.equal(result.lineItems[2].date, "2023-11-05");
  assert.equal(result.lineItems[2].dateType, "service_date");
  assert.equal(result.lineItems[0].amount, 98);
  assert.equal(extractionSchema.safeParse(result).success, true);
});

test("keeps missing line-item dates null and does not copy invoice date", () => {
  const result = normalizeExtraction({ invoiceDate: "2026-12-01", lineItems: [{ description: "Coffee", amount: 4 }] });
  assert.equal(result.invoiceDate, "2026-12-01");
  assert.equal(result.lineItems[0].date, null);
});

test("keeps incomplete documents reviewable rather than failing optional arithmetic checks", () => {
  const data = normalizeExtraction({ vendor: "Corner Store", total: 590, invoiceNumber: null, invoiceDate: null, subtotal: null, tax: null });
  const validation = validateExtraction(data);
  assert.equal(validation.passed, true);
  assert.ok(validation.checks.some(check => check.name === "Subtotal plus tax" && check.passed));
});

test("fails when the critical total is missing", () => {
  const data = normalizeExtraction({ vendor: "Corner Store", total: null });
  const validation = validateExtraction(data);
  assert.equal(validation.passed, false);
});
