import express from "express";
import cors from "cors";
import multer from "multer";
import mongoose from "mongoose";
import invoiceRoutes from "./routes/invoiceRoutes.js";

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "2mb" }));
app.get("/api/health", (_req, res) => res.json({ status: "ok", database: mongoose.connection.readyState === 1 ? "connected" : "disconnected" }));
app.use("/api/invoices", invoiceRoutes);

app.use((error, _req, res, _next) => {
  const status = error instanceof multer.MulterError
    ? (error.code === "LIMIT_FILE_SIZE" ? 413 : 400)
    : (error.message?.startsWith("Only JPG") ? 400 : (error.status || 500));
  const message = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
    ? `File is too large. Maximum size is ${process.env.MAX_FILE_SIZE_MB || 12} MB.`
    : (error.message || "Server error");
  console.error(`[${new Date().toISOString()}] ${status}: ${message}`);
  res.status(status).json({ success: false, message });
});

export default app;
