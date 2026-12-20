import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export async function POST(req: NextRequest) {
  try {
    const { latestMessage, fullTranscript, extraction } = await req.json();

    if (!latestMessage || String(latestMessage).trim().length < 4) {
      return NextResponse.json({ analysis: null });
    }

    const prompt = [
      "You are a real-time Indian Consumer Law Adversarial Tactic Detector monitoring a live customer support dispute call.",
      `Case Context: ${JSON.stringify(extraction || {})}`,
      `Recent Call Transcript: ${JSON.stringify((fullTranscript || []).slice(-6))}`,
      `Latest Support Agent Statement: "${latestMessage}"`,
      "Analyze if the support agent is using any deceptive, stalling, or illegal tactic under Indian consumer/RBI law. Return structured JSON.",
    ].join("\n");

    const schema = {
      type: Type.OBJECT,
      properties: {
        tactic_detected: { type: Type.BOOLEAN },
        tactic_label: {
          type: Type.STRING,
          description: "Short uppercase badge e.g. ILLEGAL WALLET COERCION, FALSE SLA STALL, POLICY OVERRIDE ATTEMPT, or STANDARD RESPONSE",
        },
        severity_score: {
          type: Type.NUMBER,
          description: "0 to 100 risk score of consumer rights violation",
        },
        violated_statute: {
          type: Type.STRING,
          description: "Exact Indian law/RBI circular violated",
        },
        counter_punch: {
          type: Type.STRING,
          description: "Concise 1-sentence rebuttal the consumer or AI advocate should deliver immediately",
        },
      },
      required: ["tactic_detected", "tactic_label", "severity_score", "violated_statute", "counter_punch"],
    };

    const models = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite"];
    let response: any;
    let lastErr: any;

    for (const m of models) {
      try {
        response = await Promise.race([
          ai.models.generateContent({
            model: m,
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            config: {
              responseMimeType: "application/json",
              responseSchema: schema,
              temperature: 0.1,
            },
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error("TIMEOUT")), 7000)),
        ]);
        break;
      } catch (err) {
        lastErr = err;
      }
    }

    if (!response) throw lastErr;
    const analysis = JSON.parse(response.text || "{}");
    return NextResponse.json({ analysis });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Tactic analysis failed" }, { status: 500 });
  }
}
