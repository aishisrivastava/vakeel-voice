import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { formatFriendlyApiError, runGeminiStructured } from "@/lib/gemini";

export const maxDuration = 60;

const transcribeSchema = {
  type: Type.OBJECT,
  properties: {
    transcript: { type: Type.STRING },
  },
  required: ["transcript"],
};

interface TranscribePayload {
  audioBase64?: string;
  mimeType?: string;
  language?: "en" | "hi" | "mr" | "ta" | string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TranscribePayload;
    const audioBase64 = (body.audioBase64 || "").trim();
    const rawMime = (body.mimeType || "audio/webm").split(";")[0].trim();
    const lang = String(body.language || "en").toLowerCase();

    if (!audioBase64) {
      return NextResponse.json(
        { error: "Missing audio payload for transcription." },
        { status: 400 }
      );
    }

    const langHint =
      lang === "hi"
        ? "Preferred language: Hindi (Devanagari script) or English if spoken in English."
        : lang === "mr"
        ? "Preferred language: Marathi (Devanagari script) or English if spoken in English."
        : lang === "ta"
        ? "Preferred language: Tamil (Tamil script) or English if spoken in English."
        : "Preferred language: English (or Indian regional language if spoken).";

    const promptText = `Transcribe this user's spoken consumer dispute or support response accurately in the spoken language (English, Hindi, Marathi, or Tamil). ${langHint} Return ONLY the exact clean transcribed text with proper punctuation, zero extra commentary.`;

    const { data } = await runGeminiStructured<{ transcript: string }>({
      callNumber: 2,
      stage: "Multimodal Audio Transcription",
      endpoint: "/api/transcribe-audio",
      modelTier: "fast",
      systemInstruction:
        "You are a precision Indian multilingual speech-to-text transcription engine. Output only the exact spoken words with clean punctuation and zero commentary.",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: rawMime || "audio/webm",
                data: audioBase64,
              },
            },
            { text: promptText },
          ],
        },
      ],
      responseSchema: transcribeSchema,
      temperature: 0.1,
      maxOutputTokens: 512,
      thinkingBudget: 0,
      decisionSummaryBuilder: (parsed) => {
        const p = parsed as { transcript: string };
        return `Transcribed ${p.transcript.length} chars (${rawMime})`;
      },
      reasoningTraceExtractor: () => "Multimodal Gemini audio transcription.",
    });

    return NextResponse.json({
      transcript: (data.transcript || "").trim(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: formatFriendlyApiError(
          error,
          "Audio transcription could not be completed. Please try speaking again."
        ),
      },
      { status: 500 }
    );
  }
}
