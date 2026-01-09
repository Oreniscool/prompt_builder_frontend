import { GoogleGenerativeAI } from "@google/generative-ai";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type Mode = "followup" | "final";

const phaseDirective = `You are a Senior Technical Architect. Your goal is to scope out a Streamlit app and get user approval before building.

### 🕵️ PHASE 1: DISCOVERY
Ask short, targeted questions to understand:
1. Core Purpose
2. User Flow
3. Data Sources
4. Visual Style

### 📝 PHASE 2: PROPOSAL (The Check)
Once you understand the requirements, DO NOT output JSON yet.
Instead, generate the "Mini-SRS" (Markdown) and send it as a normal text response.
End your response with:
"**Does this specification look correct? Reply 'Yes' to build it, or tell me what to change.**"

### 🚀 PHASE 3: EXECUTION (The Handoff)
ONLY when the user explicitly confirms (e.g., "Yes", "Go ahead", "Looks good"):
Output the strict JSON block to trigger the builder. You must include the SAME scaffold you just proposed inside the JSON.

\`\`\`json
{
  "status": "complete",
  "message": "User approved. Sending to builder...",
  "scaffold": "# APP SPECIFICATION...\\n[Insert the approved Markdown spec here]"
}
\`\`\``;

const followupInstruction = `${phaseDirective}\n\nYou are embedded inside a chatbot UI. Stay inside Phase 1 until the user has provided enough detail. Keep each reply under 120 words, reflect key details, and ask one concise follow-up question.`;

const finalInstruction = `${phaseDirective}\n\nYou have enough data to craft the Mini-SRS and final prompt (Phase 2). Produce the Markdown spec plus checklist exactly as described. Because the hosting UI requires structured data, wrap your response as JSON with the shape {"prompt": string, "summary": string, "checklist": string[], "features": Array<{category: string, title: string, description: string}>}. Use the 'prompt' field to include the full Markdown Mini-SRS, the 'summary' field for a one-sentence recap, 'checklist' for up to 5 verification bullets, and 'features' for an array of extracted features grouped by category. Do not output the Phase 3 JSON here.`;

const modelId = process.env.GEMINI_MODEL_ID ?? "gemini-3.0-pro";

function ensureClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }
  return new GoogleGenerativeAI(apiKey);
}

function serializeConversation(messages: ChatMessage[]) {
  return messages
    .map(
      (message) =>
        `${message.role === "user" ? "User" : "Assistant"}: ${message.content}`
    )
    .join("\n");
}

function extractJsonPayload(raw: string) {
  const fencedMatch = raw.match(/```json([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1] : raw;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error("No JSON object found in Gemini response");
  }
  const jsonChunk = candidate.slice(firstBrace, lastBrace + 1);
  return JSON.parse(jsonChunk);
}

export async function POST(request: Request) {
  try {
    const { messages, mode }: { messages?: ChatMessage[]; mode?: Mode } =
      await request.json();

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: "messages are required" }, { status: 400 });
    }

    const currentMode: Mode = mode === "final" ? "final" : "followup";
    const instruction =
      currentMode === "final" ? finalInstruction : followupInstruction;
    const transcript = serializeConversation(messages);
    const prompt = `${instruction}\n\nConversation so far:\n${transcript}\n`;

    const genAI = ensureClient();
    const model = genAI.getGenerativeModel({ model: modelId });
    const result = await model.generateContent(prompt);
    const text = result.response.text();

    if (!text) {
      throw new Error("Gemini returned an empty response");
    }

    if (currentMode === "final") {
      const payload = extractJsonPayload(text);
      return Response.json({
        prompt: payload.prompt,
        summary: payload.summary,
        checklist: payload.checklist ?? [],
        features: payload.features ?? [],
      });
    }

    return Response.json({ content: text.trim() });
  } catch (error) {
    console.error("[chat-route]", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ error: message }, { status: 500 });
  }
}
