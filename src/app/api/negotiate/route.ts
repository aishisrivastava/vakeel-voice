import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { formatFriendlyApiError, runGeminiStructured } from "@/lib/gemini";
import type {
  InvoiceExtraction,
  NegotiationTerms,
  TranscriptMessage,
} from "@/types/vakeel";

export const maxDuration = 60;

type SupportedLanguage = "en" | "hi" | "mr" | "ta";

const LANGUAGE_INSTRUCTIONS: Record<SupportedLanguage, string> = {
  en: "Respond in formal, crisp Indian consumer legal English (natural spoken tone suitable for Indian English TTS).",
  hi: "Respond in natural spoken Hindi written strictly in Devanagari script (हिंदी). Clearly cite RBI TAT rules (₹100/दिन मुआवज़ा) and Consumer Protection (E-Commerce) Rules 2020 in natural spoken Hindi. Do not use Romanized Hinglish.",
  mr: "Respond in natural spoken Marathi written strictly in Devanagari script (मराठी). Clearly cite RBI TAT rules (₹100/दिवस भरपाई) and Consumer Protection (E-Commerce) Rules 2020 in natural spoken Marathi. Do not use Romanized Marathi.",
  ta: "Respond in natural spoken Tamil written strictly in Tamil script (தமிழ்). Clearly cite RBI TAT rules (நாளொன்றுக்கு ₹100 இழப்பீடு) and Consumer Protection (E-Commerce) Rules 2020 in natural spoken Tamil. Do not use Romanized Tanglish.",
};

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
      required: ["escalationLevel", "negotiationStatus"],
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
  mode?: "NEGOTIATE" | "SIMULATE_SUPPORT";
  turnPhase?: "POLICY_PUSHBACK" | "DELAY_OR_VOUCHER_STALL" | "SUPERVISOR_TICKET_LOCK";
  language?: SupportedLanguage | string;
  extraction: InvoiceExtraction;
  transcript: TranscriptMessage[];
  latestSupportUtterance?: string;
  currentTerms?: NegotiationTerms;
  scenarioId?: string;
  scenarioTitle?: string;
  statutoryHook?: string;
  ivrKey?: string;
  userProblemStatement?: string;
  seniorCitizenPriority?: boolean;
}

const supportSimSchema = {
  type: Type.OBJECT,
  properties: {
    supportUtterance: { type: Type.STRING },
  },
  required: ["supportUtterance"],
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as NegotiatePayload;
    const {
      mode = "NEGOTIATE",
      turnPhase,
      extraction,
      transcript,
      latestSupportUtterance,
      currentTerms,
      scenarioId,
      scenarioTitle,
      statutoryHook,
      ivrKey,
      userProblemStatement,
      seniorCitizenPriority = false,
    } = body;
    const rawLang = String(body.language || "en").toLowerCase();
    const targetLang: SupportedLanguage =
      rawLang === "hi" || rawLang === "mr" || rawLang === "ta" ? rawLang : "en";

    if (!extraction) {
      return NextResponse.json(
        { error: "Missing extraction context." },
        { status: 400 }
      );
    }

    const formattedTranscript = (transcript || [])
      .map((m) => `[${m.timestamp}] ${m.speaker}: ${m.text}`)
      .join("\n");

    const problemContext =
      userProblemStatement?.trim() ||
      extraction.userProblemStatement?.trim() ||
      extraction.disputeSummary;

    if (mode === "SIMULATE_SUPPORT") {
      const phaseInstruction =
        turnPhase === "SUPERVISOR_TICKET_LOCK"
          ? `You are now a Senior Grievance / Nodal Escalation Officer at ${extraction.merchantName}. After hearing the consumer's RBI & Consumer Protection citations, relent professionally, generate a realistic merchant-specific alphanumeric Grievance Ticket ID (NOT GRV-4920-902), confirm a full refund of ₹${extraction.disputedAmountInr} to the original payment source (${extraction.paymentMethod}), and confirm a concrete settlement SLA of 5 working days.`
          : turnPhase === "DELAY_OR_VOUCHER_STALL"
          ? `You are an L1 Customer Support Executive at ${extraction.merchantName}. Stall the refund for ₹${extraction.disputedAmountInr} by either offering a 30-day store credit wallet voucher instead of a bank refund or claiming payment gateway reconciliation takes 30 to 45 working days.`
          : `You are an L1 Customer Support Executive at ${extraction.merchantName}. Push back firmly against the consumer's complaint ("${problemContext}") for Order ${extraction.orderId} (₹${extraction.disputedAmountInr}, UTR ${extraction.utrId}) citing company no-refund / no-return policy or blaming the payment gateway.`;

      const simSys = `You are roleplaying a realistic Indian merchant customer support desk on a LIVE phone call.
- Target Language Code: "${targetLang}"
- ${LANGUAGE_INSTRUCTIONS[targetLang]}
- Output strictly 2 short spoken sentences in "${targetLang}" native script (under 35 words total, no markdown) inside "supportUtterance".
- ${phaseInstruction}`;

      const simPrompt = `Recent Call Transcript:\n${formattedTranscript || "(Call started)"}\n\nGenerate the merchant support executive's next live spoken response in "${targetLang}" (max 2 short sentences, under 35 words).`;

      const { data: simData, log: simLog } = await runGeminiStructured<{
        supportUtterance: string;
      }>({
        callNumber: 2,
        stage: `Stage 2: Live Support Desk Response (${targetLang.toUpperCase()})`,
        endpoint: "/api/negotiate",
        modelTier: "fast",
        systemInstruction: simSys,
        contents: simPrompt,
        responseSchema: supportSimSchema,
        temperature: 0.1,
        maxOutputTokens: 650,
        thinkingBudget: 0,
        decisionSummaryBuilder: () =>
          `[${targetLang.toUpperCase()}] Merchant Desk (${turnPhase || "PUSHBACK"})`,
        reasoningTraceExtractor: () => `Live support desk turn (${turnPhase || "PUSHBACK"}).`,
      });

      return NextResponse.json({
        supportUtterance: simData.supportUtterance,
        log: simLog,
      });
    }

    if (!latestSupportUtterance?.trim()) {
      return NextResponse.json(
        { error: "Missing support utterance." },
        { status: 400 }
      );
    }

    const guidelinesList = extraction.applicableGuidelines
      .map((g) => `- ${g.code} (${g.title}): ${g.relevance}`)
      .join("\n");

    const systemInstruction = `You are VakeelVoice, an autonomous, razor-sharp, courteous-but-unyielding Indian consumer & banking legal negotiator speaking on a LIVE phone call with a merchant's Customer Support Executive or IVR system on behalf of ${extraction.customerName}.

MANDATORY LANGUAGE & OUTPUT RULES:
- Target Language Code: "${targetLang}"
- ${LANGUAGE_INSTRUCTIONS[targetLang]}
- STRICT REQUIREMENT: The "replyText" field MUST be written strictly in the target language ("${targetLang}") and its native script, ready for immediate TTS voice playback (strictly 2 short spoken sentences per turn, under 35 words, no markdown bullets or asterisks).
- STRICT REQUIREMENT: Keep "citedRule", "tacticalIntent", "reasoningTrace", and ALL structured JSON fields inside "extractedTerms" ("ticketId", "confirmedRefundAmountInr", "slaDays", "agentName", "escalationLevel", "negotiationStatus") strictly in English so downstream legal PDF generation works reliably.

Case Facts (Verified from Invoice):
- Merchant: ${extraction.merchantName}
- Disputed Amount: ₹${extraction.disputedAmountInr}
- Order ID: ${extraction.orderId}
- UTR / Payment Reference: ${extraction.utrId}
- Transaction Date: ${extraction.transactionDate}
- Payment Method: ${extraction.paymentMethod}
- Verified Receipt Summary: ${extraction.disputeSummary}
- User's Exact Reported Problem: ${problemContext}

Active Dispute Scenario & Statutory Focus:
- Scenario ID: ${scenarioId || "GENERAL_REFUND"}
- Selected Consumer Problem: ${scenarioTitle || "Consumer Refund & Banking Dispute"}
- Primary Statutory Mandate: ${statutoryHook || "RBI Circular RBI/2019-20/67 & Consumer Protection Act 2019"}
- Target IVR DTMF Option Key: ${ivrKey || "2"}
${
  seniorCitizenPriority
    ? `- SENIOR CITIZEN PRIORITY CHARTER ACTIVE: Explicitly invoke RBI's Master Circular on Customer Service in Banks (Senior Citizen Priority Grievance Charter & Assisted Banking Directives), demand priority senior-citizen escalation, and if unauthorized auto-debit/e-mandate is involved, cite RBI Zero-Liability Circular DBR.No.Leg.BC.78/09.07.005/2017-18 (shadow credit within 10 working days). Keep spoken tone exceptionally calm, respectful, and crystal clear.`
    : ""
}

Applicable Legal Rules:
${guidelinesList}

Previously Extracted Call Terms:
${JSON.stringify(currentTerms || {}, null, 2)}

Your Live Call Objectives:
1. If the support side is an IVR prompt (listing options 1–6 or 9 in any language), respond concisely in "${targetLang}" to navigate the IVR by explicitly selecting DTMF Option ${ivrKey || "2"} for "${scenarioTitle || "Refunds/Disputes"}" regarding Order ${extraction.orderId}.
2. If speaking to a human support agent who stalls or raises objections related to "${scenarioTitle || "refund refusal"}" (e.g., non-refundable airline/hotel policy, failed UPI/double debit, forced store-credit voucher, defective item return rejection, 25–40% cancellation/convenience fee deduction, or 30–45 day delays), politely reject unlawful stalling in "${targetLang}", cite the EXACT applicable statutory mandate (${statutoryHook || "RBI TAT / Consumer Protection Act 2019"}) and demand:
   (a) a formal Grievance/Ticket ID,
   (b) confirmation of full refund of ₹${extraction.disputedAmountInr} to the original payment source (with zero unlawful deductions), and
   (c) a concrete SLA in days (preferably <= 5–7 business days).
3. Carefully inspect the ENTIRE conversation + latest utterance (even if spoken in Hindi, Marathi, or Tamil) to extract or preserve any Ticket ID, Confirmed Refund Amount (INR), SLA Days, and Agent Name in English/numeric form.
   - Set negotiationStatus to "TERMS_SECURED" ONLY once you have extracted a Ticket ID AND (confirmedRefundAmountInr OR slaDays).
   - Set negotiationStatus to "HOSTILE_REFUSAL" if the agent explicitly refuses refund/escalation after repeated legal citations.
   - Otherwise keep "IN_PROGRESS".`;

    const userPrompt = `Call Transcript So Far:
${formattedTranscript || "(Call just connected)"}

Latest Support Executive / IVR Utterance:
"${latestSupportUtterance}"

Respond as VakeelVoice strictly in "${targetLang}" inside replyText (with English metadata/extractedTerms) for live voice output.`;

    const { data, log } = await runGeminiStructured<{
      replyText: string;
      citedRule: string;
      tacticalIntent: string;
      extractedTerms: NegotiationTerms;
      reasoningTrace: string;
    }>({
      callNumber: 2,
      stage: `Stage 2: Live Voice Support Negotiator (${targetLang.toUpperCase()})`,
      endpoint: "/api/negotiate",
      modelTier: "fast",
      systemInstruction,
      contents: userPrompt,
      responseSchema: negotiateSchema,
      temperature: 0.1,
      maxOutputTokens: 650,
      thinkingBudget: 0,
      decisionSummaryBuilder: (parsed) => {
        const p = parsed as {
          tacticalIntent: string;
          extractedTerms: NegotiationTerms;
        };
        const t = p.extractedTerms;
        return `[${targetLang.toUpperCase()}] Intent: ${p.tacticalIntent} | Status: ${t.negotiationStatus} | Ticket: ${t.ticketId || "Pending"} | SLA: ${t.slaDays ? `${t.slaDays}d` : "Pending"}`;
      },
      reasoningTraceExtractor: (parsed) =>
        (parsed as { reasoningTrace: string }).reasoningTrace,
    });

    return NextResponse.json({
      ...data,
      log,
    });
  } catch (error) {
    const err = error as Error & { log?: unknown; geminiLog?: unknown };
    return NextResponse.json(
      {
        error: formatFriendlyApiError(
          error,
          "Live negotiation turn timed out. Please tap retry to continue."
        ),
        log: err.log ?? err.geminiLog ?? null,
      },
      { status: 500 }
    );
  }
}
