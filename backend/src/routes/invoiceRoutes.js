import { Router } from "express";
import multer from "multer";
import { extractInvoice, listInvoices, getInvoice, reviewInvoice } from "../controllers/invoiceController.js";

const router = Router();
const maxBytes = Number(process.env.MAX_FILE_SIZE_MB || 12) * 1024 * 1024;
const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!allowed.includes(file.mimetype)) return cb(new Error("Only JPG, PNG, WEBP and PDF files are supported."));
    cb(null, true);
  }
});

router.post("/extract", upload.single("file"), extractInvoice);
router.get("/", listInvoices);
router.get("/:id", getInvoice);
router.patch("/:id/review", reviewInvoice);
export default router;
