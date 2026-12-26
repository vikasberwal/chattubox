
exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: "POST requests only" })
    };
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error("Server API key is not configured");
    }

    const body = JSON.parse(event.body || "{}");
    const messages = body.messages;

    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 10) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "Send 1 to 10 messages" })
      };
    }

    const contents = [];

    for (const message of messages) {
      if (
        !message ||
        !["user", "model"].includes(message.role) ||
        typeof message.text !== "string" ||
        message.text.length > 2000
      ) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ error: "Invalid message format" })
        };
      }

      contents.push({
        role: message.role,
        parts: [{ text: message.text }]
      });
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "You are ChattuBox, a friendly fictional character chat assistant. Stay in character, be engaging and respectful. Never claim to be a real person. Never produce sexual content involving minors or non-consensual sexual content."
            }]
          },
          contents,
          generationConfig: {
            maxOutputTokens: 500
          }
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({ error: "AI service temporarily unavailable" })
      };
    }

    const reply = result.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("");

    if (!reply) {
      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({ error: "No reply received" })
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ reply })
    };

  } catch (error) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Something went wrong" })
    };
  }
};
