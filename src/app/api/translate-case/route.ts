import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { formatFriendlyApiError, runGeminiStructured } from "@/lib/gemini";

export const maxDuration = 30;

const translateCaseSchema = {
  type: Type.OBJECT,
  properties: {
    disputeSummary: { type: Type.STRING },
    applicableGuidelines: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          code: { type: Type.STRING },
          title: { type: Type.STRING },
          authority: { type: Type.STRING },
          relevance: { type: Type.STRING },
        },
        required: ["code", "title", "authority", "relevance"],
      },
    },
  },
  required: ["disputeSummary", "applicableGuidelines"],
};

interface TranslateCasePayload {
  language?: "en" | "hi" | "mr" | "ta" | string;
  disputeSummary?: string;
  applicableGuidelines?: Array<{
    code: string;
    title: string;
    authority: string;
    relevance: string;
  }>;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TranslateCasePayload;
    const rawLang = String(body.language || "en").toLowerCase().trim();
    const targetLang: "en" | "hi" | "mr" | "ta" =
      rawLang === "hi" || rawLang === "mr" || rawLang === "ta" ? rawLang : "en";

    if (!body.disputeSummary && !body.applicableGuidelines?.length) {
      return NextResponse.json(
        { error: "Nothing to translate." },
        { status: 400 }
      );
    }

    const langDirective: Record<"en" | "hi" | "mr" | "ta", string> = {
      en: "Translate into clear, formal Indian consumer legal English.",
      hi: "Translate strictly into natural Hindi in Devanagari script (हिन्दी). Keep statutory codes (e.g., RBI/2019-20/67), numbers, ₹ amounts, UTR IDs, and dates intact.",
      mr: "Translate strictly into natural Marathi in Devanagari script (मराठी). Keep statutory codes (e.g., RBI/2019-20/67), numbers, ₹ amounts, UTR IDs, and dates intact.",
      ta: "Translate strictly into natural Tamil in Tamil script (தமிழ்). Keep statutory codes (e.g., RBI/2019-20/67), numbers, ₹ amounts, UTR IDs, and dates intact.",
    };

    const { data } = await runGeminiStructured<{
      disputeSummary: string;
      applicableGuidelines: Array<{
        code: string;
        title: string;
        authority: string;
        relevance: string;
      }>;
    }>({
      callNumber: 1,
      stage: `Real-Time Case Localization (${targetLang.toUpperCase()})`,
      endpoint: "/api/translate-case",
      modelTier: "fast",
      systemInstruction: `You are an expert Indian legal-fintech translator. ${langDirective[targetLang]} Keep every guideline's "code" field exact and unchanged.`,
      contents: JSON.stringify({
        disputeSummary: body.disputeSummary || "",
        applicableGuidelines: body.applicableGuidelines || [],
      }),
      responseSchema: translateCaseSchema,
      temperature: 0.1,
      maxOutputTokens: 1500,
      thinkingBudget: 0,
      decisionSummaryBuilder: () =>
        `Re-localized active case summary & rules to ${targetLang.toUpperCase()}`,
      reasoningTraceExtractor: () => `Real-time localization to ${targetLang}.`,
    });

    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      {
        error: formatFriendlyApiError(
          error,
          "Unable to translate active case summary right now."
        ),
      },
      { status: 500 }
    );
  }
}
