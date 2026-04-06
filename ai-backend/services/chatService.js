/**
 * Chat Service — Gemini-first with Groq (Llama 3.3 70B) fallback
 *
 * Exports:
 *   generateChat(prompt, conversationHistory?) → { reply, provider }
 *
 * Consistent response shape so the React frontend never breaks.
 */

const { GoogleGenAI } = require("@google/genai");
const Groq = require("groq-sdk");

// ── Clients ──────────────────────────────────────────────────────────────────
const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ── Gemini chat ──────────────────────────────────────────────────────────────
async function chatWithGemini(prompt, conversationHistory = []) {
  const contents = conversationHistory.map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.content }],
  }));

  // Append the latest user message
  contents.push({ role: "user", parts: [{ text: prompt }] });

  const response = await gemini.models.generateContent({
    model: "gemini-2.5-flash-preview-04-17",
    contents,
  });

  return response.text;
}

// ── Groq chat (Llama fallback) ───────────────────────────────────────────────
async function chatWithGroq(prompt, conversationHistory = []) {
  const messages = conversationHistory.map((msg) => ({
    role: msg.role, // "user" | "assistant"
    content: msg.content,
  }));

  messages.push({ role: "user", content: prompt });

  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages,
    temperature: 0.7,
    max_completion_tokens: 2048,
  });

  return completion.choices[0]?.message?.content ?? "";
}

// ── Public helper ────────────────────────────────────────────────────────────
/**
 * Try Gemini first. On 429 (rate-limit) fall back to Groq.
 *
 * @param {string}   prompt              – The user's message
 * @param {Array}    conversationHistory – [{ role, content }, …]
 * @returns {Promise<{ reply: string, provider: string }>}
 */
async function generateChat(prompt, conversationHistory = []) {
  try {
    const reply = await chatWithGemini(prompt, conversationHistory);
    return { reply, provider: "gemini" };
  } catch (err) {
    const status = err?.status ?? err?.httpStatusCode ?? err?.code;

    if (status === 429 || String(status) === "429" || err.message?.includes("429")) {
      console.warn("[Chat] Gemini 429 — falling back to Groq Llama");
      const reply = await chatWithGroq(prompt, conversationHistory);
      return { reply, provider: "groq-llama" };
    }

    // Re-throw anything that isn't a rate-limit error
    throw err;
  }
}

module.exports = { generateChat };
