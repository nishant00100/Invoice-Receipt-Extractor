const toText = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return null;
  const text = String(value).trim();
  return text || null;
};

const toNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    // Accept common currency symbols and grouping separators, without guessing
    // how ambiguous decimal/thousands separators should be interpreted.
    const cleaned = value.replace(/[,\s]/g, "").replace(/[₹$€£]/g, "").trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const toBox = (box) => {
  if (!box) return null;
  let values;
  if (Array.isArray(box) && box.length === 4) values = box;
  else if (typeof box === "object") values = [box.x, box.y, box.width, box.height];
  else return null;
  const [x, y, width, height] = values.map(toNumber);
  if ([x, y, width, height].some(v => v === null)) return null;
  return { x, y, width, height };
};

const normalizeLineItem = (item) => ({
  description: toText(item.description) || "",
  // Keep the date as printed text if it cannot safely be normalized.
  date: toText(item.date ?? item.itemDate ?? item.serviceDate ?? item.transactionDate),
  dateType: toText(item.dateType ?? item.dateLabel ?? item.date_type),
  quantity: toNumber(item.quantity ?? item.qty),
  unitPrice: toNumber(item.unitPrice ?? item.unit_price ?? item.rate ?? item.unitCost),
  amount: toNumber(item.amount ?? item.total ?? item.lineTotal ?? item.line_total)
});

export function normalizeExtraction(input = {}) {
  const data = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const rawItems = Array.isArray(data.lineItems) ? data.lineItems : (Array.isArray(data.items) ? data.items : []);
  const rawEvidence = Array.isArray(data.evidence) ? data.evidence : [];

  return {
    documentType: toText(data.documentType ?? data.document_type),
    vendor: toText(data.vendor ?? data.supplier ?? data.merchant),
    invoiceNumber: toText(data.invoiceNumber ?? data.invoice_number ?? data.receiptNumber),
    invoiceDate: toText(data.invoiceDate ?? data.invoice_date ?? data.issueDate),
    dueDate: toText(data.dueDate ?? data.due_date ?? data.paymentDueDate),
    transactionDate: toText(data.transactionDate ?? data.transaction_date ?? data.purchaseDate),
    billingPeriodStart: toText(data.billingPeriodStart ?? data.billing_period_start ?? data.periodStart),
    billingPeriodEnd: toText(data.billingPeriodEnd ?? data.billing_period_end ?? data.periodEnd),
    taxId: toText(data.taxId ?? data.tax_id ?? data.gstin ?? data.vatNumber),
    currency: toText(data.currency) || "",
    paymentMethod: toText(data.paymentMethod ?? data.payment_method),
    lineItems: rawItems.filter(item => item && typeof item === "object" && !Array.isArray(item)).map(normalizeLineItem),
    subtotal: toNumber(data.subtotal),
    tax: toNumber(data.tax ?? data.taxAmount ?? data.tax_amount),
    total: toNumber(data.total ?? data.grandTotal ?? data.grand_total ?? data.amountDue),
    confidence: Math.max(0, Math.min(1, toNumber(data.confidence) ?? 0.3)),
    evidence: rawEvidence.filter(item => item && typeof item === "object" && !Array.isArray(item)).map(item => ({
      field: toText(item.field) || "",
      quote: toText(item.quote) || "",
      page: Math.max(1, Math.floor(toNumber(item.page) ?? 1)),
      box: toBox(item.box)
    }))
  };
}
