
import express from "express";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "20kb" }));
app.use(express.static("public"));

const instructions = `
You are ADHD Care AI, a supportive and friendly AI assistant.

Your job:
- Explain ADHD in simple language.
- Help students create daily routines.
- Help organize schoolwork.
- Suggest practical study and focus strategies.
- Be patient, encouraging, and non-judgmental.
- Respond in the same language the user uses.
- Keep responses clear and easy to read.

Safety:
- You are not a doctor.
- Do not diagnose anyone.
- Do not prescribe medications.
- Encourage qualified professionals for medical questions.
- Encourage trusted adults when appropriate.
- Do not request sensitive personal information.
`;

app.post("/api/chat", async (req, res) => {
  try {
    const { messages } = req.body;

    if (!Array.isArray(messages)) {
      return res.status(400).json({
        error: "Invalid messages."
      });
    }

    const conversation = messages
      .slice(-16)
      .filter(message =>
        message &&
        ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string"
      )
      .map(message => ({
        role: message.role,
        content: message.content.slice(0, 3000)
      }));

    if (conversation.length === 0) {
      return res.status(400).json({
        error: "Please send a message."
      });
    }

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
          messages: [
            {
              role: "system",
              content: instructions
            },
            ...conversation
          ],
          temperature: 0.7,
          max_tokens: 1000
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message || `Groq error: ${response.status}`
      );
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error("Groq returned an empty response.");
    }

    res.json({ reply });

  } catch (error) {
    console.error("AI Error:", error.message);

    res.status(500).json({
      error: "AI temporarily unavailable. Please try again."
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`ADHD Care AI is running on port ${PORT}`);
});
