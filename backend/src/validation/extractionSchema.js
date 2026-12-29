import { z } from "zod";

const nullableNumber = z.number().finite().nullable().default(null);
const nullableString = z.string().nullable().default(null);

const boxSchema = z.union([
  z.object({
    x: z.number().finite().min(0).max(1000),
    y: z.number().finite().min(0).max(1000),
    width: z.number().finite().min(0).max(1000),
    height: z.number().finite().min(0).max(1000)
  }),
  z.array(z.number().finite()).length(4)
]).nullable().optional();

const lineItemSchema = z.object({
  description: z.string().nullable().default(""),
  // A line-item date is optional because many receipts do not print one per row.
  date: nullableString,
  // Examples: purchase_date, service_date, transaction_date, delivery_date.
  dateType: nullableString,
  quantity: nullableNumber,
  unitPrice: nullableNumber,
  amount: nullableNumber
}).passthrough();

export const extractionSchema = z.object({
  documentType: nullableString,
  vendor: nullableString,
  invoiceNumber: nullableString,
  invoiceDate: nullableString,
  dueDate: nullableString,
  transactionDate: nullableString,
  billingPeriodStart: nullableString,
  billingPeriodEnd: nullableString,
  taxId: nullableString,
  currency: z.string().default(""),
  paymentMethod: nullableString,
  lineItems: z.array(lineItemSchema).default([]),
  subtotal: nullableNumber,
  tax: nullableNumber,
  total: nullableNumber,
  confidence: z.number().finite().min(0).max(1).default(0.3),
  evidence: z.array(z.object({
    field: z.string().default(""),
    quote: z.string().default(""),
    page: z.number().int().positive().default(1),
    box: boxSchema
  })).default([])
}).passthrough();
