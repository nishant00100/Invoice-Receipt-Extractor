import { GoogleGenAI } from "@google/genai";
import { extractionSchema } from "../validation/extractionSchema.js";
import { normalizeExtraction } from "./normalizeExtraction.js";

const prompt = `You are a careful document-understanding and financial data extraction system. Extract information from the attached invoice, receipt, bill, statement, purchase order or service document. The document may have any layout, language, column names or number of pages.

Return exactly one JSON object using this structure:
{
  "documentType": string|null,
  "vendor": string|null,
  "invoiceNumber": string|null,
  "invoiceDate": string|null,
  "dueDate": string|null,
  "transactionDate": string|null,
  "billingPeriodStart": string|null,
  "billingPeriodEnd": string|null,
  "taxId": string|null,
  "currency": string,
  "paymentMethod": string|null,
  "lineItems": [{
    "description": string,
    "date": string|null,
    "dateType": string|null,
    "quantity": number|null,
    "unitPrice": number|null,
    "amount": number|null
  }],
  "subtotal": number|null,
  "tax": number|null,
  "total": number|null,
  "confidence": number,
  "evidence": [{"field": string, "quote": string, "page": number, "box": {"x": number, "y": number, "width": number, "height": number}|null}]
}

CRITICAL EXTRACTION RULES:
1. Read the entire document, including headers, footers, tables, small text and every page. Do not assume a standard invoice layout.
2. Extract every visible line item. Do not merge separate rows merely because they have the same description.
3. For EACH line item, inspect its own row and nearby table columns for a date. Extract the date into lineItems[].date and identify its meaning in lineItems[].dateType when clear (examples: service_date, purchase_date, transaction_date, delivery_date, usage_date, work_date). A date printed in a row must stay associated with that row.
4. Date column headings may be Date, Service Date, Transaction Date, Purchase Date, Delivery Date, Work Date, Usage Date or another equivalent label. Recognize the meaning from the document rather than relying on a fixed heading.
5. Do not confuse document issue date, due date, billing-period dates or payment date with a line-item date. Put document-level dates in their respective top-level fields. Only put a date on a line item when the layout clearly associates it with that row. Never copy the invoice date into every line item.
6. If a date is shared by a group of rows, apply it only when the layout clearly indicates that it applies to each row in that group. Otherwise use null for uncertain line-item dates.
7. Preserve every distinct line item and its row association: description, date, quantity, unit price/rate and amount/total. Do not reorder values across columns.
8. Normalize unambiguous dates to YYYY-MM-DD. If the printed date is ambiguous or lacks enough context to determine the year, preserve the printed date as text. Never invent a year or date.
9. For lineItems[].dateType, use a short snake_case label only when the date meaning is reasonably clear; otherwise use null.
10. Extract documentType (invoice, receipt, utility_bill, service_invoice, statement, purchase_order or another concise type) when recognizable.
11. Use null for a missing or unreadable scalar field, [] for no line items/evidence, and an empty string for unknown currency. Never invent values or infer a missing tax/total.
12. Numeric amounts must be JSON numbers without currency symbols or thousands separators. Keep decimal values accurate.
13. Do not treat quantity as an amount or unit price as a line total. Preserve negative values/refunds when printed.
14. If the document contains subtotal, tax, discount, shipping, tip, balance due or payment amount, extract the available core fields in the schema. Do not silently substitute one for another.
15. Evidence quotes should be short exact snippets from the document. Evidence boxes are approximate normalized coordinates from 0 to 1000, origin top-left; use null when uncertain.
16. Confidence must be between 0 and 1 and reflect legibility, completeness and row/date association accuracy.
17. Return valid JSON only. No Markdown fences, comments or explanatory text.`;

function parseJson(text) {
  const cleaned = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try { return JSON.parse(cleaned); }
  catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error("Gemini returned a response that was not valid JSON. Please retry with a clearer image or PDF.");
  }
}

export async function extractWithGemini(file) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is missing. Add it to backend/.env and restart the backend.");
  if (!file?.buffer || !file?.mimetype) throw new Error("Uploaded file could not be read.");

  const ai = new GoogleGenAI({ apiKey });
  let response;
  try {
    response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      contents: [{ role: "user", parts: [
        { text: prompt },
        { inlineData: { mimeType: file.mimetype, data: file.buffer.toString("base64") } }
      ] }],
      config: { responseMimeType: "application/json", temperature: 0.1 }
    });
  } catch (error) {
    const message = error?.message || "Unknown Gemini API error";
    if (/quota|rate.?limit|429/i.test(message)) throw new Error("Gemini API rate limit or quota reached. Wait and try again, or check your Google AI Studio quota.");
    if (/api key|unauthorized|401|403/i.test(message)) throw new Error("Gemini rejected the API key. Check GEMINI_API_KEY in backend/.env.");
    throw new Error(`Gemini extraction failed: ${message}`);
  }

  const raw = parseJson(response?.text);
  const normalized = normalizeExtraction(raw);
  const result = extractionSchema.safeParse(normalized);
  if (!result.success) {
    console.error("Normalized Gemini response failed schema validation:", result.error.flatten());
    throw new Error("Gemini returned document data in an unsupported format. Please retry; check the backend log for schema details.");
  }
  return result.data;
}
