import { NextResponse } from "next/server";
import { GEMINI_MODEL, getGeminiApiKey } from "@/lib/gemini";

export async function GET() {
  let apiKeyConfigured = false;
  try {
    getGeminiApiKey();
    apiKeyConfigured = true;
  } catch {
    apiKeyConfigured = false;
  }

  return NextResponse.json({
    status: "ok",
    service: "VakeelVoice",
    model: GEMINI_MODEL,
    apiKeyConfigured,
    timestamp: new Date().toISOString(),
  });
}

