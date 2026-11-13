import { registerCommand, getCommands } from "../lib/command.js";
import { downloadMediaMessage } from "@whiskeysockets/baileys";

const has = n => getCommands().some(c => c.name === n || c.aliases?.includes(n));
function reg(name, desc, fn, aliases = []) {
  if (!has(name) && !aliases.some(has)) registerCommand({ name, aliases, category: "ai", description: desc }, fn);
}
const frame = s => "╭━━〔 ♛ 𝐏𝐑𝐈𝐍𝐂𝐄 〕━━╮\n" + String(s) + "\n\n      🥀 𓉳 𝐏𝐫𝐢𝐧𝐜𝐞 🥀\n╰━━━━━━━━━━━━━━╯";
const apiKey = () => process.env.GEMINI_API_KEY;
const textModel = () => process.env.GEMINI_MODEL || "gemini-2.5-flash";
const imageModel = () => process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";

async function gemini(model, body) {
  const key = apiKey();
  if (!key) throw new Error("Gemini AI is not configured. Add GEMINI_API_KEY to Railway Variables, then redeploy Prince.");
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(key);
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120000)
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error?.message || "Gemini request failed (" + r.status + "). Check the API key, model access, and quota.");
  return data;
}
async function chat(prompt, system = "You are Prince, a helpful, accurate WhatsApp assistant. Be clear, friendly, concise, and use useful emojis sparingly.") {
  const data = await gemini(textModel(), {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.7 }
  });
  return data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("\n").trim() || "I couldn't generate a response.";
}
async function send(sock, message, title, body) {
  return sock.sendMessage(message.key.remoteJid, { text: frame(title + "\n\n" + body) }, { quoted: message });
}
function need(t, usage) {
  if (!String(t || "").trim()) throw new Error("Usage: " + usage);
  return String(t).trim();
}

reg("ask", "Ask Prince AI anything using Google Gemini", async ({ sock, message, text }) =>
  send(sock, message, "🧠 PRINCE AI · GEMINI", await chat(need(text, ".ask your question"))), ["ai", "gpt", "chatbot"]);
reg("codeai", "Gemini coding assistant", async ({ sock, message, text }) =>
  send(sock, message, "💻 CODE INTELLIGENCE", await chat(need(text, ".codeai describe your coding task"), "You are a senior software engineer. Give correct, secure, runnable code with a brief explanation. Ask for missing requirements only when essential.")), ["codegen"]);
reg("summarize", "Summarize text with Gemini", async ({ sock, message, text }) =>
  send(sock, message, "📚 SMART SUMMARY", await chat("Summarize the following accurately. Give key points and action items if useful:\n" + need(text, ".summarize paste text"))), ["summary", "tldr"]);
reg("rewrite", "Rewrite and polish text with Gemini", async ({ sock, message, text }) =>
  send(sock, message, "✍️ REFINED WRITING", await chat("Rewrite this clearly and naturally while preserving its meaning:\n" + need(text, ".rewrite paste text"))));
reg("explain", "Explain a topic simply with Gemini", async ({ sock, message, text }) =>
  send(sock, message, "💡 SIMPLE EXPLANATION", await chat("Explain this in simple language with an example:\n" + need(text, ".explain topic"))));

reg("imagine", "Generate an image with Google Gemini", async ({ sock, message, text }) => {
  const prompt = need(text, ".imagine describe the image");
  const data = await gemini(imageModel(), {
    contents: [{ role: "user", parts: [{ text: "Generate an image based on this description. Return the generated image. Prompt: " + prompt }] }],
    generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
  });
  const parts = data.candidates?.[0]?.content?.parts || [];
  const imagePart = parts.find(p => p.inlineData?.data || p.inline_data?.data);
  const imageData = imagePart?.inlineData || imagePart?.inline_data;
  if (!imageData?.data) {
    const note = parts.map(p => p.text || "").filter(Boolean).join("\n");
    throw new Error(note || "Gemini returned no image. Check that the selected image model is available to your API key.");
  }
  const buffer = Buffer.from(imageData.data, "base64");
  const mime = imageData.mimeType || imageData.mime_type || "image/png";
  return sock.sendMessage(message.key.remoteJid, {
    image: buffer,
    mimetype: mime,
    caption: frame("🎨 GEMINI IMAGE GENERATED\n" + prompt.slice(0, 500))
  }, { quoted: message });
}, ["imagine-ai", "imagine2", "sdimage", "aiimage", "aiimage2", "aigenimage", "flux", "fluxxmd", "pollinations", "genimage", "nanobananapro", "gen", "generate"]);

reg("gemini-vision", "Understand an attached or replied image using Gemini", async ({ sock, message, text }) => {
  let target = message;
  if (!message.message?.imageMessage) {
    const context = message.message?.extendedTextMessage?.contextInfo;
    const quoted = context?.quotedMessage;
    if (!quoted?.imageMessage) throw new Error("Attach an image or reply to an image, then use .gemini-vision your question");
    target = {
      key: { remoteJid: message.key.remoteJid, id: context.stanzaId, participant: context.participant, fromMe: false },
      message: quoted
    };
  }
  const buffer = await downloadMediaMessage(target, "buffer", {}, {});
  if (buffer.length > 12 * 1024 * 1024) throw new Error("Image must be under 12 MB.");
  const mime = target.message.imageMessage.mimetype || "image/jpeg";
  const prompt = String(text || "Describe this image accurately.");
  const data = await gemini(textModel(), {
    contents: [{
      role: "user",
      parts: [
        { text: prompt },
        { inlineData: { mimeType: mime, data: buffer.toString("base64") } }
      ]
    }]
  });
  const answer = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("\n").trim();
  return send(sock, message, "👁️ GEMINI VISION", answer || "No analysis was returned.");
});
