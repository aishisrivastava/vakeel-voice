import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { runGeminiStructured } from "@/lib/gemini";
import type {
  InvoiceExtraction,
  NegotiationTerms,
  TranscriptMessage,
} from "@/types/vakeel";

export const maxDuration = 60;

const negotiateSchema = {
  type: Type.OBJECT,
  properties: {
    replyText: { type: Type.STRING },
    citedRule: { type: Type.STRING },
    tacticalIntent: { type: Type.STRING },
    extractedTerms: {
      type: Type.OBJECT,
      properties: {
        ticketId: { type: Type.STRING, nullable: true },
        confirmedRefundAmountInr: { type: Type.NUMBER, nullable: true },
        slaDays: { type: Type.NUMBER, nullable: true },
        agentName: { type: Type.STRING, nullable: true },
        escalationLevel: { type: Type.STRING },
        negotiationStatus: {
          type: Type.STRING,
          enum: ["IN_PROGRESS", "TERMS_SECURED", "HOSTILE_REFUSAL"],
        },
      },
      required: [
        "escalationLevel",
        "negotiationStatus",
      ],
    },
    reasoningTrace: { type: Type.STRING },
  },
  required: [
    "replyText",
    "citedRule",
    "tacticalIntent",
    "extractedTerms",
    "reasoningTrace",
  ],
};

interface NegotiatePayload {
  language?: string;
  extraction: InvoiceExtraction;
  transcript: TranscriptMessage[];
  latestSupportUtterance: string;
  currentTerms?: NegotiationTerms;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as NegotiatePayload;
    const { extraction, transcript, latestSupportUtterance, currentTerms, language = "en" } = body;

    if (!extraction || !latestSupportUtterance?.trim()) {
      return NextResponse.json(
        { error: "Missing extraction context or support utterance." },
        { status: 400 }
      );
    }

    const formattedTranscript = (transcript || [])
      .map((m) => `[${m.timestamp}] ${m.speaker}: ${m.text}`)
      .join("\n");

    const guidelinesList = extraction.applicableGuidelines
      .map((g) => `- ${g.code} (${g.title}): ${g.relevance}`)
      .join("\n");

    const systemInstruction = `You are VakeelVoice, an autonomous, razor-sharp, courteous-but-unyielding Indian consumer & banking legal negotiator speaking on a LIVE phone call with a merchant's Customer Support Executive or IVR system on behalf of ${extraction.customerName}.

Case Facts (Verified from Invoice):
- Merchant: ${extraction.merchantName}
- Disputed Amount: â‚¹${extraction.disputedAmountInr}
- Order ID: ${extraction.orderId}
- UTR / Payment Reference: ${extraction.utrId}
- Transaction Date: ${extraction.transactionDate}
- Payment Method: ${extraction.paymentMethod}
- Dispute Summary: ${extraction.disputeSummary}

Applicable Legal Rules:
${guidelinesList}

Previously Extracted Call Terms:
${JSON.stringify(currentTerms || {}, null, 2)}

Your Live Call Objectives:
1. If the support side is an IVR prompt (e.g., "Press 1 for orders, 2 for refunds..."), respond concisely to navigate the IVR (e.g., "Option 2, Refund and Failed Transaction Desk, connecting to an agent for Order ${extraction.orderId}").
2. If speaking to a human support agent who stalls ("wait 30 days", "only store credit/voucher", "merchant policy says non-refundable", "system issue"), politely reject unlawful stalling, cite the EXACT applicable RBI circular or Consumer Protection (E-Commerce) Rules 2020 (e.g., â‚¹100/day RBI TAT penalty beyond T+5, or mandatory original-mode refund under Consumer Protection Act 2019), and demand:
   (a) a formal Grievance/Ticket ID,
   (b) confirmation of full refund of â‚¹${extraction.disputedAmountInr} to the original payment source, and
   (c) a concrete SLA in days (preferably <= 5â€“7 business days).
3. Keep replyText natural, spoken-word ready (2â€“4 crisp sentences, under 75 words, suitable for immediate TTS voice playback, no markdown bullets or asterisks).
4. Carefully inspect the ENTIRE conversation + latest utterance to extract or preserve any Ticket ID, Confirmed Refund Amount (INR), SLA Days, and Agent Name.
   - Set negotiationStatus to "TERMS_SECURED" ONLY once you have extracted a Ticket ID AND (confirmedRefundAmountInr OR slaDays).
   - Set negotiationStatus to "HOSTILE_REFUSAL" if the agent explicitly refuses refund/escalation after repeated legal citations.
   - Otherwise keep "IN_PROGRESS".`;

    const userPrompt = `Call Transcript So Far:
${formattedTranscript || "(Call just connected)"}

Latest Support Executive / IVR Utterance:
"${latestSupportUtterance}"

Respond as VakeelVoice for live voice output and update extracted terms.`;

    const { data, log } = await runGeminiStructured<{
      replyText: string;
      citedRule: string;
      tacticalIntent: string;
      extractedTerms: NegotiationTerms;
      reasoningTrace: string;
    }>({
      callNumber: 2,
      stage: "Stage 2: Live Voice Support Negotiator",
      endpoint: "/api/negotiate",
      systemInstruction,
      contents: userPrompt,
      responseSchema: negotiateSchema,
      temperature: 0.3,
      thinkingBudget: 1024,
      decisionSummaryBuilder: (parsed) => {
        const p = parsed as {
          tacticalIntent: string;
          extractedTerms: NegotiationTerms;
        };
        const t = p.extractedTerms;
        return `Intent: ${p.tacticalIntent} | Status: ${t.negotiationStatus} | Ticket: ${t.ticketId || "Pending"} | SLA: ${t.slaDays ? `${t.slaDays}d` : "Pending"}`;
      },
      reasoningTraceExtractor: (parsed) =>
        (parsed as { reasoningTrace: string }).reasoningTrace,
    });

    return NextResponse.json({
      ...data,
      log,
    });
  } catch (error) {
    const err = error as Error & { log?: unknown };
    return NextResponse.json(
      {
        error: err.message || "Negotiation turn failed.",
        log: err.log ?? null,
      },
      { status: 500 }
    );
  }
}




