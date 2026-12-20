import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type, type Tool } from "@google/genai";
import { formatFriendlyApiError, getGeminiApiKey } from "@/lib/gemini";

const legalActionTools: Tool[] = [
  {
    functionDeclarations: [
      {
        name: "draft_legal_action",
        description:
          "Generates a formal Indian legal notice, police complaint (BNSS), consumer complaint, or RTI draft dynamically from the live camera evidence and spoken facts.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            document_title: { type: Type.STRING },
            recipient: { type: Type.STRING },
            applicable_sections: {
              type: Type.STRING,
              description: "Exact BNS, BNSS, BSA, Consumer Protection Act, or RBI sections applicable to the live evidence",
            },
            risk_flags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Specific illegal, unfair, or predatory clauses detected in the live camera frame",
            },
            formal_draft: { type: Type.STRING },
          },
          required: ["document_title", "applicable_sections", "formal_draft"],
        },
      },
      {
        name: "locate_legal_aid",
        description:
          "Finds the nearest District Legal Services Authority (DLSA), Consumer Commission, or Police Station based on user location or spoken city.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            city_or_area: { type: Type.STRING },
            authority_type: { type: Type.STRING },
          },
          required: ["city_or_area", "authority_type"],
        },
      },
    ],
  },
];

export async function POST(req: NextRequest) {
  try {
    const { transcript, imageBase64, history, userCoords, caseContext, language = "en" } =
      await req.json();

    const langCode = String(language || "en").toLowerCase();
    const langInstruction =
      langCode === "hi"
        ? "Reply strictly in natural spoken Hindi (Devanagari script, हिन्दी) suitable for Indian voice playback."
        : langCode === "mr"
        ? "Reply strictly in natural spoken Marathi (Devanagari script, मराठी) suitable for Indian voice playback."
        : langCode === "ta"
        ? "Reply strictly in natural spoken Tamil (Tamil script, தமிழ்) suitable for Indian voice playback."
        : "Reply in crisp, formal Indian consumer legal English suitable for voice playback.";

    const conversationHistory = Array.isArray(history) ? history.slice(-6) : [];
    const parts: any[] = [
      {
        text: [
          "You are VakeelVoice Real-Time Multimodal Legal Agent for India.",
          langInstruction,
          "Respond concisely in 2-3 spoken sentences so the user can have a fast, real-time voice conversation.",
          "Analyze the live camera frame if provided, read any visible text/clauses/amounts/dates directly from the image, and cite exact current Indian laws (BNS, BNSS, BSA, Consumer Protection Act 2019, RBI guidelines).",
          userCoords ? `User GPS Coordinates: ${userCoords.lat}, ${userCoords.lng}` : "",
          caseContext ? `Active Case Data: ${JSON.stringify(caseContext)}` : "",
          conversationHistory.length > 0
            ? `Recent Conversation:\n${conversationHistory.map((m: any) => `${m.role}: ${m.text}`).join("\n")}`
            : "",
          `Live User Voice Input: "${transcript}"`,
          "If the user asks to draft a notice/complaint/reply or locate legal aid/police/court, call the appropriate tool immediately.",
        ]
          .filter(Boolean)
          .join("\n"),
      },
    ];

    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: imageBase64,
        },
      });
    }

    const ai = new GoogleGenAI({ apiKey: getGeminiApiKey() });
    const models = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3-flash-preview"];
    const deadline = Date.now() + 7800;
    let response: any;
    let lastErr: any;

    for (const m of models) {
      const remaining = deadline - Date.now();
      if (remaining <= 300) {
        lastErr = new Error("Request timed out");
        break;
      }
      const attemptMs = Math.min(6000, remaining);

      const runWithConfig = (includeThinking: boolean) =>
        Promise.race([
          ai.models.generateContent({
            model: m,
            contents: [{ role: "user", parts }],
            config: {
              tools: legalActionTools,
              temperature: 0.1,
              maxOutputTokens: 1500,
              ...(includeThinking ? { thinkingConfig: { thinkingBudget: 128 } } : {}),
            },
          }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("TIMEOUT_503")), attemptMs)
          ),
        ]);

      try {
        response = await runWithConfig(true);
        break;
      } catch (err: any) {
        const msg = String(err?.message || err || "");
        if (msg.includes("400") || msg.toLowerCase().includes("thinking")) {
          try {
            response = await runWithConfig(false);
            break;
          } catch (retryErr: any) {
            lastErr = retryErr;
            continue;
          }
        }
        lastErr = err;
      }
    }
    if (!response) throw lastErr;

    const functionCall = response.functionCalls?.[0] || null;

    return NextResponse.json({
      reply:
        response.text ||
        (functionCall
          ? "I have generated the legal action on your screen based on your live evidence."
          : "Could you hold the document slightly closer and repeat that?"),
      toolCall: functionCall
        ? { name: functionCall.name, args: functionCall.args }
        : null,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        error: formatFriendlyApiError(
          error,
          "Live Vision Agent took too long to respond. Please try again."
        ),
      },
      { status: 500 }
    );
  }
}
