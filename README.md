# Invoice & Receipt Extractor

A full-stack prototype that extracts structured information from invoices, receipts, bills and service documents using Gemini, stores the results in MongoDB, performs consistency checks and provides a human-review dashboard.

## Technology
- React + Vite frontend
- Node.js + Express backend
- MongoDB + Mongoose
- Google Gemini API (`@google/genai`)
- Multer file uploads
- Zod response validation

## Setup

### Requirements
- Node.js 20 or newer
- MongoDB local instance or MongoDB Atlas database
- Google AI Studio Gemini API key

### Backend
```bash
cd backend
npm install
```
Create `backend/.env` from `.env.example` and configure:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/invoice_extractor
GEMINI_API_KEY=your_google_ai_studio_api_key
GEMINI_MODEL=gemini-2.5-flash
CONFIDENCE_THRESHOLD=0.80
MAX_FILE_SIZE_MB=12
CLIENT_ORIGIN=http://localhost:5173
```

Start MongoDB, then run:
```bash
npm run dev
```
Check `http://localhost:5000/api/health`.

### Frontend
Open another terminal:
```bash
cd frontend
npm install
```
Create `frontend/.env` from `.env.example`:
```env
VITE_API_URL=http://localhost:5000/api
```
Then run:
```bash
npm run dev
```
Open `http://localhost:5173`.

## Extraction fields
The application uses a stable structure for different document layouts. It attempts to extract:
- Document type, vendor, invoice/receipt number, invoice date, due date and transaction date.
- Billing period start/end, tax ID, currency and payment method.
- Every line item, including description, its own optional date, date meaning (`dateType`), quantity, unit price and amount.
- Subtotal, tax, total and supporting text/approximate page evidence.

The extraction prompt explicitly asks Gemini to inspect each row and associate row-level dates with the correct item. It distinguishes document-level dates from line-item dates. Dates are normalized to `YYYY-MM-DD` only when unambiguous; otherwise the printed date text is retained. Missing values remain null rather than being invented. A line-item date is never filled by copying the invoice date.

## Features
1. Upload JPG, JPEG, PNG, WEBP or PDF (one file per request; default maximum 12 MB).
2. Send the document to Gemini for structured extraction.
3. Normalize null/missing values, numeric strings, common field aliases and evidence boxes represented as arrays or objects.
4. Validate the normalized response with Zod.
5. Run arithmetic checks only when the necessary values are present; missing optional subtotal/tax/number/date values do not automatically fail a document.
6. Save extracted fields, line-item dates, validation and evidence in MongoDB.
7. Review and edit document-level and line-item fields, then approve or reject a document.

## API
- `GET /api/health` — server and database status
- `POST /api/invoices/extract` — multipart upload; file field must be named `file`
- `GET /api/invoices` — list latest 100 records
- `GET /api/invoices/:id` — retrieve one record
- `PATCH /api/invoices/:id/review` — approve/reject with optional corrected fields

## Tests
```bash
cd backend
npm test
```
Tests cover missing values, numeric normalization, evidence boxes, different line-item dates, preservation of null dates and validation behavior.

## Accuracy and limitations
- The model is instructed to read every page and inspect row-level date associations, but extraction is probabilistic. It can still miss, misread or misassociate text in low-resolution, skewed, handwritten, dense or unusual documents. Always verify financial data before approval.
- The system cannot guarantee that every visible field will be extracted from every possible image. Clear scans, good lighting, legible text and supported page sizes improve results.
- Dates whose year or interpretation is ambiguous are preserved as printed text rather than guessed.
- Gemini-provided evidence coordinates are approximate hints, not exact OCR bounding boxes. For pixel-accurate highlighting, integrate a dedicated OCR/document AI engine that returns word-level coordinates.
- Large or multi-page PDFs may exceed model/request limits. Production deployments should split/process pages with retries, limits and per-page tracking.
- API quotas, network failures and unsupported/poor-quality files can still prevent extraction.
- This is a learning/prototype project, not a production accounting system. Before real business use, add authentication, authorization, audit logs, malware scanning, encrypted storage, retention controls, duplicate detection, robust retry/queue processing and security review.

Never commit `.env`, API keys or real customer invoices to Git.
