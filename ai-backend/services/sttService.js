/**
 * Speech-to-Text Service — Gemini multimodal first, Groq Whisper fallback
 *
 * Exports:
 *   transcribeAudio(filePath, mimeType?) → { transcript, provider }
 *
 * Consistent response shape so the React frontend never breaks.
 */

const fs = require("fs");
const path = require("path");
const { GoogleGenAI } = require("@google/genai");
const Groq = require("groq-sdk");

// ── Clients ──────────────────────────────────────────────────────────────────
const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ── Mime-type helper ─────────────────────────────────────────────────────────
function guessMime(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const map = {
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".webm": "audio/webm",
    ".m4a": "audio/mp4",
    ".flac": "audio/flac",
  };
  return map[ext] || "audio/wav";
}

// ── Gemini multimodal STT ────────────────────────────────────────────────────
async function sttWithGemini(filePath, mimeType) {
  const audioBuffer = fs.readFileSync(filePath);
  const base64Audio = audioBuffer.toString("base64");
  const mime = mimeType || guessMime(filePath);

  const response = await gemini.models.generateContent({
    model: "gemini-2.5-flash-preview-04-17",
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType: mime,
              data: base64Audio,
            },
          },
          {
            text: "Transcribe this audio accurately. Return ONLY the transcript text, nothing else. If the audio is in a language other than English, still transcribe it in its original language.",
          },
        ],
      },
    ],
  });

  return response.text.trim();
}

// ── Groq Whisper STT (fallback) ──────────────────────────────────────────────
async function sttWithGroq(filePath) {
  const transcription = await groq.audio.transcriptions.create({
    file: fs.createReadStream(filePath),
    model: "whisper-large-v3",
    response_format: "json",
  });

  return transcription.text.trim();
}

// ── Public helper ────────────────────────────────────────────────────────────
/**
 * Try Gemini multimodal STT first. On 429 (rate-limit) fall back to Groq Whisper.
 *
 * @param {string} filePath – Absolute path to the audio file on disk
 * @param {string} [mimeType] – Optional MIME type; auto-detected from extension if omitted
 * @returns {Promise<{ transcript: string, provider: string }>}
 */
async function transcribeAudio(filePath, mimeType) {
  try {
    const transcript = await sttWithGemini(filePath, mimeType);
    return { transcript, provider: "gemini" };
  } catch (err) {
    const status = err?.status ?? err?.httpStatusCode ?? err?.code;

    if (status === 429 || String(status) === "429" || err.message?.includes("429")) {
      console.warn("[STT] Gemini 429 — falling back to Groq Whisper");
      const transcript = await sttWithGroq(filePath);
      return { transcript, provider: "groq-whisper" };
    }

    // Re-throw anything that isn't a rate-limit error
    throw err;
  }
}

module.exports = { transcribeAudio };
