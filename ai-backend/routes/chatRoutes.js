/**
 * Chat Routes
 *
 * POST /api/chat — Send a message and get an AI reply
 *
 * Request body:
 *   { prompt: string, history?: [{ role, content }] }
 *
 * Response:
 *   { success: true, reply: string, provider: string }
 */

const express = require("express");
const router = express.Router();
const { generateChat } = require("../services/chatService");

router.post("/", async (req, res) => {
  try {
    const { prompt, history } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        success: false,
        error: "A non-empty 'prompt' string is required.",
      });
    }

    const { reply, provider } = await generateChat(prompt.trim(), history);

    return res.json({
      success: true,
      reply,
      provider, // "gemini" or "groq-llama" — useful for debugging
    });
  } catch (err) {
    console.error("[POST /api/chat] Error:", err.message);
    return res.status(500).json({
      success: false,
      error: "Both AI services failed. Please try again later.",
    });
  }
});

module.exports = router;
