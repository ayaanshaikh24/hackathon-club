/**
 * Speech-to-Text Routes
 *
 * POST /api/transcribe — Upload an audio file and get the transcript
 *
 * Request: multipart/form-data with field "audio"
 *
 * Response:
 *   { success: true, transcript: string, provider: string }
 */

const express = require("express");
const fs = require("fs");
const router = express.Router();
const upload = require("../middleware/upload");
const { transcribeAudio } = require("../services/sttService");

router.post("/", upload.single("audio"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "An audio file is required (field name: 'audio').",
      });
    }

    const { transcript, provider } = await transcribeAudio(
      req.file.path,
      req.file.mimetype
    );

    // Clean up the temp file after transcription
    fs.unlink(req.file.path, () => {});

    return res.json({
      success: true,
      transcript,
      provider, // "gemini" or "groq-whisper"
    });
  } catch (err) {
    // Clean up even on error
    if (req.file?.path) fs.unlink(req.file.path, () => {});

    console.error("[POST /api/transcribe] Error:", err.message);
    return res.status(500).json({
      success: false,
      error: "Both AI services failed to transcribe. Please try again later.",
    });
  }
});

module.exports = router;
