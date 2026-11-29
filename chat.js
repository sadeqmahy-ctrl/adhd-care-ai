export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { messages } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Invalid messages" });
    }

    const conversation = messages
      .slice(-16)
      .filter(
        (m) =>
          m &&
          ["user", "assistant"].includes(m.role) &&
          typeof m.content === "string",
      )
      .map((m) => ({
        role: m.role,
        content: m.content.slice(0, 3000),
      }));

    if (!process.env.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY is not configured");
    }

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
          messages: [
            {
              role: "system",
              content:
                "You are ADHD Care AI. Be supportive, explain ADHD simply, and help with routines, studying, and organization. Do not diagnose or prescribe medication. You are not a doctor. Encourage qualified professionals for medical questions. Respond in the user's language.",
            },
            ...conversation,
          ],
          temperature: 0.7,
          max_tokens: 1000,
        }),
      },
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq error:", data.error?.message);
      return res.status(502).json({
        error: "The AI service is temporarily unavailable.",
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      return res.status(502).json({ error: "Empty AI response" });
    }

    return res.status(200).json({ reply });
  } catch (error) {
    console.error("Chat error:", error.message);
    return res.status(500).json({
      error: "AI temporarily unavailable.",
    });
  }
}
