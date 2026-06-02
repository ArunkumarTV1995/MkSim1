import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { buildVendorSystemPrompt, buildBoothDataMessage } from "./prompts.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const PORT = process.env.PORT || 3000;
const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "llama3.2";

const app = express();
app.use(express.json());
app.use(express.static(path.join(root, "ui")));
app.use("/scripts", express.static(path.join(root, "scripts")));
app.use("/data", express.static(path.join(root, "data")));

app.post("/api/vendor/chat", async (req, res) => {
  const { vendor, player, messages = [], greeting = false } = req.body;

  if (!vendor || !player) {
    return res.status(400).json({ error: "Missing vendor or player context" });
  }

  const systemPrompt = buildVendorSystemPrompt(vendor);
  const chatMessages = [{ role: "system", content: systemPrompt }];

  const conversation = messages.filter(
    m =>
      (m.role === "user" || m.role === "assistant") &&
      !m.content.startsWith("[Shop record") &&
      !m.content.startsWith("[BOOTH DATA")
  );
  chatMessages.push(...conversation);

  // Fresh stock/prices every call — not saved in the player's chat log
  chatMessages.push({ role: "user", content: buildBoothDataMessage(vendor, player) });

  if (greeting) {
    chatMessages.push({
      role: "user",
      content: "A customer walks up to your stall. Greet them briefly."
    });
  }

  try {
    const ollamaRes = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        messages: chatMessages
      })
    });

    if (!ollamaRes.ok) {
      const errText = await ollamaRes.text();
      return res.status(502).json({
        error: `Ollama error: ${ollamaRes.status}. Is Ollama running?`
      });
    }

    const data = await ollamaRes.json();
    const reply = data.message?.content?.trim() || "(no response)";

    res.json({ reply });
  } catch (err) {
    res.status(502).json({
      error: "Cannot reach Ollama. Open Ollama from the Start menu and try again."
    });
  }
});

app.get("/api/health", async (_req, res) => {
  try {
    const r = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(3000) });
    if (!r.ok) return res.json({ ollama: false });
    const data = await r.json();
    res.json({ ollama: true, models: data.models?.map(m => m.name) || [] });
  } catch {
    res.json({ ollama: false });
  }
});

app.listen(PORT, () => {
  console.log(`Market sim running at http://localhost:${PORT}`);
  console.log(`Ollama model: ${OLLAMA_MODEL}`);
});
