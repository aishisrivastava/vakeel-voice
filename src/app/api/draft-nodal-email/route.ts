import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { runGeminiStructured } from "@/lib/gemini";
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
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as DraftEmailPayload;
    const { extraction, terms, transcript } = body;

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

    const prompt = `Draft a formal, timestamped legal confirmation email to the Merchant's Grievance / Nodal Officer locking in the oral commitments made during the support call.

Verified Case Facts:
- Customer: ${extraction.customerName} (${extraction.customerEmail})
- Merchant: ${extraction.merchantName}
- Order ID: ${extraction.orderId}
- UTR / Payment Reference: ${extraction.utrId}
- Transaction Date: ${extraction.transactionDate}
- Disputed Amount: â‚¹${extraction.disputedAmountInr}
- Payment Method: ${extraction.paymentMethod}
- Issuing Bank: ${extraction.bankName}

Negotiated Call Commitments:
- Ticket ID: ${terms.ticketId || "PENDING-ESCALATION"}
- Confirmed Refund Amount: â‚¹${terms.confirmedRefundAmountInr ?? extraction.disputedAmountInr}
- Promised SLA Days: ${terms.slaDays ?? 5} business days
- Support Agent Name: ${terms.agentName || "Customer Support Representative"}
- Negotiation Outcome: ${terms.negotiationStatus}
- Current UTC Timestamp: ${nowIso}

Call Transcript Evidence:
${transcriptSummary}

Requirements:
1. Infer an appropriate realistic Nodal/Grievance Officer email for ${extraction.merchantName} (e.g., nodalofficer@<merchantdomain>.com / grievance@<merchantdomain>.com) and CC the customer and bank dispute desk placeholder.
2. Subject line MUST embed the Ticket ID, Order ID, and "Statutory Notice under Consumer Protection (E-Commerce) Rules, 2020".
3. Body must formally record the call timestamp, Ticket ID, UTR ID, exact refund amount in INR, promised SLA window, cite Rule 4(4) of Consumer Protection (E-Commerce) Rules 2020 (48-hour acknowledgement), and state unequivocally that failure to credit the refund within the SLA will trigger an immediate Bank Chargeback and RBI Integrated Ombudsman / NPCI complaint claiming â‚¹100/day statutory delay compensation.
4. Set timestampIso to "${nowIso}".`;

    const { data, log } = await runGeminiStructured<NodalOfficerEmail>({
      callNumber: 3,
      stage: "Stage 2B: Nodal Officer Confirmation Email",
      endpoint: "/api/draft-nodal-email",
      systemInstruction:
        "You are VakeelVoice Legal Counsel drafting binding statutory grievance confirmation notices under Indian consumer and RBI law.",
      contents: prompt,
      responseSchema: nodalEmailSchema,
      temperature: 0.2,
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
    const err = error as Error & { log?: unknown };
    return NextResponse.json(
      {
        error: err.message || "Failed to draft Nodal Officer email.",
        log: err.log ?? null,
      },
      { status: 500 }
    );
  }
}

