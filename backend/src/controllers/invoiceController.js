import Invoice from "../models/Invoice.js";
import { extractWithGemini } from "../services/geminiService.js";
import { validateExtraction } from "../services/validationService.js";

const editableTextFields = [
  "documentType", "vendor", "invoiceNumber", "invoiceDate", "dueDate",
  "transactionDate", "billingPeriodStart", "billingPeriodEnd", "taxId",
  "currency", "paymentMethod"
];
const numericFields = ["subtotal", "tax", "total"];

function nullableNumber(value, fieldName) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`${fieldName} must be a valid number or null`);
  return number;
}

export async function extractInvoice(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ message: "Please upload an invoice or receipt file." });

    const extracted = await extractWithGemini(req.file);
    const validation = validateExtraction(extracted);
    const threshold = Number(process.env.CONFIDENCE_THRESHOLD || 0.8);
    const status = extracted.confidence >= threshold && validation.passed ? "processed" : "needs_review";

    const invoice = await Invoice.create({
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      ...extracted,
      validation,
      status
    });

    res.status(201).json({ invoice });
  } catch (error) { next(error); }
}

export async function listInvoices(_req, res, next) {
  try {
    const invoices = await Invoice.find().sort({ createdAt: -1 }).limit(100);
    res.json({ invoices });
  } catch (error) { next(error); }
}

export async function getInvoice(req, res, next) {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ message: "Document not found" });
    res.json({ invoice });
  } catch (error) { next(error); }
}

export async function reviewInvoice(req, res, next) {
  try {
    const { action, reviewNote = "" } = req.body || {};
    const fields = req.body?.fields && typeof req.body.fields === "object" ? req.body.fields : {};
    if (!["approve", "reject"].includes(action)) return res.status(400).json({ message: "action must be approve or reject" });

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ message: "Document not found" });

    for (const key of editableTextFields) {
      if (fields[key] !== undefined) invoice[key] = fields[key] == null || fields[key] === "" ? null : String(fields[key]);
    }
    for (const key of numericFields) {
      if (fields[key] !== undefined) invoice[key] = nullableNumber(fields[key], key);
    }

    if (fields.lineItems !== undefined) {
      if (!Array.isArray(fields.lineItems)) return res.status(400).json({ message: "lineItems must be an array" });
      invoice.lineItems = fields.lineItems.map((item, index) => ({
        description: String(item.description ?? ""),
        date: item.date == null || item.date === "" ? null : String(item.date),
        dateType: item.dateType == null || item.dateType === "" ? null : String(item.dateType),
        quantity: nullableNumber(item.quantity, `lineItems[${index}].quantity`),
        unitPrice: nullableNumber(item.unitPrice, `lineItems[${index}].unitPrice`),
        amount: nullableNumber(item.amount, `lineItems[${index}].amount`)
      }));
    }

    if (action === "approve") {
      const missing = [];
      if (!invoice.vendor?.trim()) missing.push("vendor");
      if (invoice.total == null || !Number.isFinite(invoice.total)) missing.push("total");
      if (missing.length) return res.status(400).json({ message: `Cannot approve: missing ${missing.join(" and ")}. Please correct the fields first.` });
    }

    invoice.validation = validateExtraction(invoice.toObject());
    invoice.status = action === "approve" ? "approved" : "rejected";
    invoice.reviewNote = String(reviewNote);
    invoice.reviewedAt = new Date();
    await invoice.save();
    res.json({ invoice });
  } catch (error) {
    if (/must be a valid number/.test(error.message)) return res.status(400).json({ message: error.message });
    next(error);
  }
}
