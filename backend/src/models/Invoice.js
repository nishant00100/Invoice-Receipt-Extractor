import mongoose from "mongoose";

const evidenceSchema = new mongoose.Schema({
  field: String,
  quote: String,
  page: { type: Number, default: 1 },
  box: { x: Number, y: Number, width: Number, height: Number }
}, { _id: false });

const lineItemSchema = new mongoose.Schema({
  description: { type: String, default: "" },
  date: { type: String, default: null },
  dateType: { type: String, default: null },
  quantity: { type: Number, default: null },
  unitPrice: { type: Number, default: null },
  amount: { type: Number, default: null }
}, { _id: false });

const invoiceSchema = new mongoose.Schema({
  originalName: { type: String, required: true },
  mimeType: { type: String, required: true },
  documentType: String,
  vendor: String,
  invoiceNumber: String,
  invoiceDate: String,
  dueDate: String,
  transactionDate: String,
  billingPeriodStart: String,
  billingPeriodEnd: String,
  taxId: String,
  currency: { type: String, default: "" },
  paymentMethod: String,
  lineItems: [lineItemSchema],
  subtotal: Number,
  tax: Number,
  total: Number,
  confidence: { type: Number, default: 0 },
  evidence: [evidenceSchema],
  validation: {
    passed: { type: Boolean, default: false },
    checks: [{ name: String, passed: Boolean, message: String, severity: String }]
  },
  status: {
    type: String,
    enum: ["processed", "needs_review", "approved", "rejected"],
    default: "needs_review"
  },
  reviewNote: String,
  createdAt: { type: Date, default: Date.now },
  reviewedAt: Date
});

export default mongoose.model("Invoice", invoiceSchema);
