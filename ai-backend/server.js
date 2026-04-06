/**
 * AI Backend — Express Server
 *
 * Endpoints:
 *   POST /api/chat       — Chat with AI (Gemini → Groq Llama fallback)
 *   POST /api/transcribe — Speech-to-text (Gemini → Groq Whisper fallback)
 *   GET  /api/health     — Health check
 */

require("dotenv").config();
const express = require("express");
const cors = require("cors");

const chatRoutes = require("./routes/chatRoutes");
const sttRoutes = require("./routes/sttRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ── Routes ───────────────────────────────────────────────────────────────────
app.use("/api/chat", chatRoutes);
app.use("/api/transcribe", sttRoutes);

// Health-check
app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    status: "ok",
    services: {
      gemini: !!process.env.GEMINI_API_KEY,
      groq: !!process.env.GROQ_API_KEY,
    },
  });
});

// ── Global error handler ─────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error("[Global Error]", err.message);

  // Multer file-size / format errors
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      success: false,
      error: "File too large. Maximum size is 25 MB.",
    });
  }

  return res.status(500).json({
    success: false,
    error: err.message || "Internal server error",
  });
});

// ── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀  AI Backend running on http://localhost:${PORT}`);
  console.log(`   ├─ POST /api/chat        (Gemini → Groq Llama)`);
  console.log(`   ├─ POST /api/transcribe   (Gemini → Groq Whisper)`);
  console.log(`   └─ GET  /api/health\n`);

  if (!process.env.GEMINI_API_KEY) console.warn("⚠️  GEMINI_API_KEY is not set");
  if (!process.env.GROQ_API_KEY) console.warn("⚠️  GROQ_API_KEY is not set");
});
