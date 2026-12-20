import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { formatFriendlyApiError, runGeminiStructured } from "@/lib/gemini";
import type {
  InvoiceExtraction,
  NegotiationTerms,
  NodalOfficerEmail,
  TranscriptMessage,
} from "@/types/vakeel";

export const maxDuration = 60;

const nodalEmailSchema = {
  type: Type.OBJECT,
  properties: {
    toEmail: { type: Type.STRING },
    ccEmail: { type: Type.STRING },
    subject: { type: Type.STRING },
    body: { type: Type.STRING },
    timestampIso: { type: Type.STRING },
    legalBasis: { type: Type.STRING },
    reasoningTrace: { type: Type.STRING },
  },
  required: [
    "toEmail",
    "ccEmail",
    "subject",
    "body",
    "timestampIso",
    "legalBasis",
    "reasoningTrace",
  ],
};

interface DraftEmailPayload {
  extraction: InvoiceExtraction;
  terms: NegotiationTerms;
  transcript: TranscriptMessage[];
  language?: "en" | "hi" | "mr" | "ta" | string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as DraftEmailPayload;
    const { extraction, terms, transcript } = body;
    const rawLang = String(body.language || "en").toLowerCase().trim();
    const targetLang: "en" | "hi" | "mr" | "ta" =
      rawLang === "hi" || rawLang === "mr" || rawLang === "ta" ? rawLang : "en";

    if (!extraction || !terms) {
      return NextResponse.json(
        { error: "Missing extraction or negotiation terms." },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const transcriptSummary = (transcript || [])
      .map((m) => `[${m.timestamp}] ${m.speaker}: ${m.text}`)
      .join("\n");

    const groundedEmailHint = extraction.nodalOfficerEmail
      ? `- Google Search Verified Nodal Officer Email: ${extraction.nodalOfficerEmail}`
      : "";

    const effectiveTicketId =
      terms.ticketId && terms.ticketId.trim()
        ? terms.ticketId.trim()
        : "Logged via VakeelVoice Escalation Desk";

    const langDirectiveMap: Record<"en" | "hi" | "mr" | "ta", string> = {
      en: "Write the email subject and body in crisp, formal Indian consumer legal English.",
      hi: "STRICT LOCALIZATION: Write the email subject and body in natural, formal Hindi using Devanagari script (हिन्दी). Keep statutory act names (Consumer Protection (E-Commerce) Rules, 2020; RB-IOS 2021; RBI Circular DPSS.CO.PD No.629), Order ID, UTR ID, Ticket ID, and ₹ amounts clearly legible.",
      mr: "STRICT LOCALIZATION: Write the email subject and body in natural, formal Marathi using Devanagari script (मराठी). Keep statutory act names (Consumer Protection (E-Commerce) Rules, 2020; RB-IOS 2021; RBI Circular DPSS.CO.PD No.629), Order ID, UTR ID, Ticket ID, and ₹ amounts clearly legible.",
      ta: "STRICT LOCALIZATION: Write the email subject and body in natural, formal Tamil using Tamil script (தமிழ்). Keep statutory act names (Consumer Protection (E-Commerce) Rules, 2020; RB-IOS 2021; RBI Circular DPSS.CO.PD No.629), Order ID, UTR ID, Ticket ID, and ₹ amounts clearly legible.",
    };

    const prompt = `Draft a formal, timestamped legal confirmation email to the Merchant's Grievance / Nodal Officer locking in the oral commitments made during the support call.

Verified Case Facts:
- Customer: ${extraction.customerName} (${extraction.customerEmail})
- Merchant: ${extraction.merchantName}
- Order ID: ${extraction.orderId}
- UTR / Payment Reference: ${extraction.utrId}
- Transaction Date: ${extraction.transactionDate}
- Disputed Amount: ₹${extraction.disputedAmountInr}
- Payment Method: ${extraction.paymentMethod}
- Issuing Bank: ${extraction.bankName}
${groundedEmailHint}

Negotiated Call Commitments:
- Ticket Reference: ${effectiveTicketId}
- Confirmed Refund Amount: ₹${terms.confirmedRefundAmountInr ?? extraction.disputedAmountInr}
- Promised SLA Days: ${terms.slaDays ?? 5} business days
- Support Agent Name: ${terms.agentName || "Customer Support Representative"}
- Negotiation Outcome: ${terms.negotiationStatus}
- Current UTC Timestamp: ${nowIso}

Call Transcript Evidence:
${transcriptSummary}

Requirements:
1. ${extraction.nodalOfficerEmail ? `Use the Google Search verified Nodal Officer email "${extraction.nodalOfficerEmail}" as toEmail` : `Infer an appropriate realistic Nodal/Grievance Officer email for ${extraction.merchantName} (e.g., nodalofficer@<merchantdomain>.com / grievance@<merchantdomain>.com)`} and CC the customer and bank dispute desk placeholder.
2. ${langDirectiveMap[targetLang]}
3. Subject line MUST embed the Ticket Reference (${effectiveTicketId}), Order ID (${extraction.orderId}), and statutory notice reference under Consumer Protection (E-Commerce) Rules, 2020.
4. Format the email body into 4–5 clean, structured paragraphs separated by real double line breaks ("\\n\\n") — NEVER write one dense wall of text:
   - Greeting & Purpose
   - Transaction & Call Record (Call Timestamp, Ticket Reference, Order ID, UTR, Refund Amount in ₹, Promised SLA)
   - Statutory Mandate (Rule 4(4) of Consumer Protection (E-Commerce) Rules, 2020 — 48-hour acknowledgement & RBI Circular DPSS.CO.PD No.629 ₹100/day delayed-reversal compensation)
   - Escalation Notice (Bank Chargeback & RB-IOS 2021 Ombudsman filing if unpaid within SLA)
   - Formal Sign-off with Complainant Name.
5. Set timestampIso to "${nowIso}".`;

    const { data, log } = await runGeminiStructured<NodalOfficerEmail>({
      callNumber: 3,
      stage: "Stage 2B: Nodal Officer Confirmation Email",
      endpoint: "/api/draft-nodal-email",
      systemInstruction:
        "You are VakeelVoice Legal Counsel drafting binding statutory grievance confirmation notices under Indian consumer and RBI law.",
      contents: prompt,
      responseSchema: nodalEmailSchema,
      temperature: 0.1,
      maxOutputTokens: 1500,
      thinkingBudget: 128,
      decisionSummaryBuilder: (parsed) => {
        const p = parsed as NodalOfficerEmail;
        return `Drafted statutory notice to ${p.toEmail} | Subject: ${p.subject.slice(0, 75)}`;
      },
      reasoningTraceExtractor: (parsed) =>
        (parsed as NodalOfficerEmail).reasoningTrace,
    });

    return NextResponse.json({
      email: data,
      log,
    });
  } catch (error) {
    const err = error as Error & { log?: unknown; geminiLog?: unknown };
    return NextResponse.json(
      {
        error: formatFriendlyApiError(
          error,
          "Unable to draft the Nodal Officer notice right now. Please try again."
        ),
        log: err.log ?? err.geminiLog ?? null,
      },
      { status: 500 }
    );
  }
}
