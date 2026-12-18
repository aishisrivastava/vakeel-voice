import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { runGeminiStructured } from "@/lib/gemini";
import type {
  GeneratedLegalSuite,
  InvoiceExtraction,
  NegotiationTerms,
  NodalOfficerEmail,
  StatementReconciliation,
  TranscriptMessage,
} from "@/types/vakeel";

export const maxDuration = 60;

const legalDocSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    referenceNumber: { type: Type.STRING },
    date: { type: Type.STRING },
    recipientBlock: { type: Type.STRING },
    senderBlock: { type: Type.STRING },
    subject: { type: Type.STRING },
    sections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          heading: { type: Type.STRING },
          body: { type: Type.STRING },
        },
        required: ["heading", "body"],
      },
    },
    factsTable: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          field: { type: Type.STRING },
          value: { type: Type.STRING },
        },
        required: ["field", "value"],
      },
    },
    annexures: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    prayerRelief: { type: Type.STRING },
    signatureBlock: { type: Type.STRING },
  },
  required: [
    "title",
    "referenceNumber",
    "date",
    "recipientBlock",
    "senderBlock",
    "subject",
    "sections",
    "factsTable",
    "annexures",
    "prayerRelief",
    "signatureBlock",
  ],
};

const legalSuiteSchema = {
  type: Type.OBJECT,
  properties: {
    chargebackApplication: legalDocSchema,
    ombudsmanNotice: legalDocSchema,
    reasoningTrace: { type: Type.STRING },
  },
  required: [
    "chargebackApplication",
    "ombudsmanNotice",
    "reasoningTrace",
  ],
};

interface LegalDocsPayload {
  extraction: InvoiceExtraction;
  terms: NegotiationTerms;
  transcript: TranscriptMessage[];
  nodalEmail: NodalOfficerEmail | null;
  reconciliation: StatementReconciliation;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LegalDocsPayload;
    const { extraction, terms, transcript, nodalEmail, reconciliation } = body;

    if (!extraction || !reconciliation) {
      return NextResponse.json(
        { error: "Missing extraction or reconciliation evidence." },
        { status: 400 }
      );
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const transcriptEvidence = (transcript || [])
      .map((m) => `[${m.timestamp}] ${m.speaker}: ${m.text}`)
      .join("\n");

    const prompt = `Generate TWO complete, filing-ready Indian banking & regulatory legal documents based on the verified breach of refund SLA.

Verified Evidence Packet:
- Date of Filing: ${todayStr}
- Complainant / Cardholder / UPI Account Holder: ${extraction.customerName} (${extraction.customerEmail})
- Issuing Bank: ${extraction.bankName}
- Merchant: ${extraction.merchantName}
- Order / Invoice ID: ${extraction.orderId}
- UTR / Payment Reference ID: ${extraction.utrId}
- Transaction Date: ${extraction.transactionDate}
- Payment Method: ${extraction.paymentMethod}
- Disputed Amount: â‚¹${extraction.disputedAmountInr}
- Support Call Ticket ID: ${terms?.ticketId || "UNISSUED / REFUSED"}
- Confirmed Refund Amount: â‚¹${terms?.confirmedRefundAmountInr ?? extraction.disputedAmountInr}
- Promised SLA Days: ${terms?.slaDays ?? 5} business days (Deadline: ${reconciliation.sla_deadline_date})
- Support Agent Name: ${terms?.agentName || "Customer Support Representative"}
- Statement Period Audited: ${reconciliation.statement_period} (${reconciliation.scanned_transaction_count} transactions scanned)
- Original Debit Verified in Bank Statement: ${reconciliation.original_debit_verified}
- Refund Found in Statement: ${reconciliation.refund_found}
- Bank Statement Discrepancy Summary: ${reconciliation.discrepancy_summary}
- Penalty Eligible Days Beyond TAT: ${reconciliation.penalty_eligible_days}
- Statutory RBI Delay Compensation (â‚¹100/day): â‚¹${reconciliation.estimated_rbi_compensation_inr}

Nodal Officer Email Proof:
- Sent To: ${nodalEmail?.toEmail || "Merchant Nodal Officer"}
- Email Timestamp: ${nodalEmail?.timestampIso || todayStr}
- Email Subject: ${nodalEmail?.subject || "Statutory Refund Confirmation Notice"}

Call Transcript Evidence:
${transcriptEvidence || "No live call transcript attached."}

Document 1: "chargebackApplication" â€” Formal Bank Chargeback / NPCI UPI Dispute Application
- Addressed to the Dispute & Chargeback Resolution Cell of ${extraction.bankName}.
- Must cite the exact payment rail mechanism (e.g., NPCI UPI Dispute Redressal / Card Network Reason Code for Credit Not Processed / Cancelled Service), embed Order ID, UTR ID, Ticket ID, call transcript excerpts, Nodal Officer email timestamp, and bank statement non-receipt audit findings.
- Include structured factsTable (key-value pairs), numbered legal & factual sections (Facts of Transaction, Merchant Commitment & Call Evidence, Nodal Notice Proof, Statement Audit & Breach of SLA, Applicable Regulatory Mandate), annexures list, and formal prayer requesting immediate provisional/final chargeback credit of â‚¹${extraction.disputedAmountInr}.

Document 2: "ombudsmanNotice" â€” RBI Integrated Ombudsman / NPCI Dispute Escalation Notice
- Addressed to the Reserve Bank â€“ Integrated Ombudsman (Centralised Receipt and Processing Centre, RBI Chandigarh) & NPCI Dispute Cell (with copy to Bank Principal Nodal Officer).
- Must explicitly invoke the Reserve Bank â€“ Integrated Ombudsman Scheme, 2021 (RB-IOS) and RBI Circular DPSS.CO.PD No.629/02.01.014/2019-20 dated 20 September 2019 on Harmonisation of Turn Around Time (TAT) and Customer Compensation for Failed Transactions, explicitly demanding:
  (a) Principal reversal of â‚¹${extraction.disputedAmountInr}, AND
  (b) Mandatory â‚¹100 per day delayed-reversal compensation (currently â‚¹${reconciliation.estimated_rbi_compensation_inr} for ${reconciliation.penalty_eligible_days} days beyond TAT, accruing daily until credit).
- Include clear factsTable, chronological timeline, statutory citations, annexures, and prayer for relief.`;

    const { data, log } = await runGeminiStructured<GeneratedLegalSuite>({
      callNumber: 5,
      stage: "Stage 4: Chargeback & RBI Ombudsman Legal Generator",
      endpoint: "/api/generate-legal-docs",
      systemInstruction:
        "You are VakeelVoice Senior Banking & Regulatory Counsel in India. Draft authoritative, submission-grade legal applications using only verified evidence from the case packet.",
      contents: prompt,
      responseSchema: legalSuiteSchema,
      temperature: 0.2,
      thinkingBudget: 2048,
      decisionSummaryBuilder: (parsed) => {
        const p = parsed as GeneratedLegalSuite;
        return `Generated "${p.chargebackApplication.title}" (${p.chargebackApplication.referenceNumber}) & "${p.ombudsmanNotice.title}" (${p.ombudsmanNotice.referenceNumber})`;
      },
      reasoningTraceExtractor: (parsed) =>
        (parsed as GeneratedLegalSuite).reasoningTrace,
    });

    return NextResponse.json({
      legalSuite: data,
      log,
    });
  } catch (error) {
    const err = error as Error & { log?: unknown };
    return NextResponse.json(
      {
        error: err.message || "Failed to generate legal escalation documents.",
        log: err.log ?? null,
      },
      { status: 500 }
    );
  }
}

