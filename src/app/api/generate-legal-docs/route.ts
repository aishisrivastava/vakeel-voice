import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { formatFriendlyApiError, runGeminiStructured } from "@/lib/gemini";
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
  petitioner?: {
    name?: string;
    email?: string;
    phone?: string;
    city?: string;
    bank?: string;
  };
  seniorMode?: boolean;
  guardianEmail?: string;
  language?: "en" | "hi" | "mr" | "ta" | string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LegalDocsPayload;
    const {
      extraction,
      terms,
      transcript,
      nodalEmail,
      reconciliation,
      petitioner,
      seniorMode = false,
      guardianEmail = "",
    } = body;
    const rawLang = String(body.language || "en").toLowerCase().trim();
    const targetLang: "en" | "hi" | "mr" | "ta" =
      rawLang === "hi" || rawLang === "mr" || rawLang === "ta" ? rawLang : "en";

    const langDirectiveMap: Record<"en" | "hi" | "mr" | "ta", string> = {
      en: "Draft title, subject, sections (headings and bodies), prayerRelief, and annexures in authoritative Indian banking & regulatory legal English.",
      hi: "STRICT LOCALIZATION: Draft title, subject, sections (headings and bodies), prayerRelief, and annexures in formal Hindi using Devanagari script (हिन्दी). Preserve exact statutory citations (RB-IOS 2021, DPSS.CO.PD No.629, Consumer Protection Act, 2019), Order ID, UTR ID, Ticket ID, dates, and ₹ amounts verbatim.",
      mr: "STRICT LOCALIZATION: Draft title, subject, sections (headings and bodies), prayerRelief, and annexures in formal Marathi using Devanagari script (मराठी). Preserve exact statutory citations (RB-IOS 2021, DPSS.CO.PD No.629, Consumer Protection Act, 2019), Order ID, UTR ID, Ticket ID, dates, and ₹ amounts verbatim.",
      ta: "STRICT LOCALIZATION: Draft title, subject, sections (headings and bodies), prayerRelief, and annexures in formal Tamil using Tamil script (தமிழ்). Preserve exact statutory citations (RB-IOS 2021, DPSS.CO.PD No.629, Consumer Protection Act, 2019), Order ID, UTR ID, Ticket ID, dates, and ₹ amounts verbatim.",
    };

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

    const complainantName =
      petitioner?.name?.trim() || extraction.customerName || "Petitioner";
    const complainantEmail =
      petitioner?.email?.trim() || extraction.customerEmail || "";
    const rawPhone = petitioner?.phone?.trim() || "";
    const complainantPhone = rawPhone
      ? rawPhone.startsWith("+")
        ? rawPhone
        : `+91 ${rawPhone}`
      : "";
    const complainantCity = petitioner?.city?.trim() || "Pune, Maharashtra";
    const complainantBank =
      petitioner?.bank?.trim() || extraction.bankName || "Issuing Bank";

    const prompt = `Generate TWO complete, filing-ready Indian banking & regulatory legal documents based on the verified breach of refund SLA.

Verified Evidence Packet:
- Date of Filing: ${todayStr}
- Complainant / Account Holder: ${complainantName}
- Complainant Email: ${complainantEmail || "Not provided"}
- Complainant Phone: ${complainantPhone || "Not provided"}
- City / Jurisdiction: ${complainantCity}
- Issuing Bank: ${complainantBank}
- Merchant: ${extraction.merchantName}
- Order / Invoice ID: ${extraction.orderId}
- UTR / Payment Reference ID: ${extraction.utrId}
- Transaction Date: ${extraction.transactionDate}
- Payment Method: ${extraction.paymentMethod}
- Disputed Amount: ₹${extraction.disputedAmountInr}
- Reported Issue: ${extraction.userProblemStatement || extraction.disputeSummary}
- Support Call Ticket ID: ${terms?.ticketId || "UNISSUED / REFUSED"}
- Confirmed Refund Amount: ₹${terms?.confirmedRefundAmountInr ?? extraction.disputedAmountInr}
- Promised SLA Days: ${terms?.slaDays ?? 5} business days (Deadline: ${reconciliation.sla_deadline_date})
- Support Agent Name: ${terms?.agentName || "Customer Support Representative"}
- Statement Period Audited: ${reconciliation.statement_period} (${reconciliation.scanned_transaction_count} transactions scanned)
- Original Debit Verified in Bank Statement: ${reconciliation.original_debit_verified}
- Refund Found in Statement: ${reconciliation.refund_found}
- Bank Statement Discrepancy Summary: ${reconciliation.discrepancy_summary}
- Penalty Eligible Days Beyond TAT: ${reconciliation.penalty_eligible_days}
- Statutory RBI Delay Compensation (₹100/day): ₹${reconciliation.estimated_rbi_compensation_inr}

Nodal Officer Email Proof:
- Sent To: ${nodalEmail?.toEmail || extraction.nodalOfficerEmail || "Merchant Nodal Officer"}
- Email Timestamp: ${nodalEmail?.timestampIso || todayStr}
- Email Subject: ${nodalEmail?.subject || "Statutory Refund Confirmation Notice"}

Call Transcript Evidence:
${transcriptEvidence || "No live call transcript attached."}

MANDATORY LANGUAGE & CITATION RULE:
- ${langDirectiveMap[targetLang]}

MANDATORY SIGNATURE & IDENTITY RULE:
- In BOTH documents' senderBlock and signatureBlock, use ONLY the real Complainant details above (${complainantName}, ${complainantEmail}, ${complainantPhone}, ${complainantCity}). Never invent fictional placeholder names like "Aarav Sharma".
${
  seniorMode
    ? `
MANDATORY SENIOR CITIZEN PRIORITY CHARTER & FAMILY GUARDIAN CC:
- This is a SENIOR CITIZEN PRIORITY FILING. Explicitly include a dedicated legal section in BOTH documents citing the RBI Master Circular on Customer Service in Banks (Senior Citizen Priority Grievance Charter & Assisted Banking Directives), requesting priority time-bound redressal and senior-citizen protection.${
        guardianEmail.trim()
          ? `\n- Include "CC (Trusted Family Guardian): ${guardianEmail.trim()}" clearly inside the recipientBlock of BOTH documents.`
          : ""
      }`
    : ""
}

Document 1: "chargebackApplication" — Formal Bank Chargeback / NPCI UPI Dispute Application
- Addressed to the Dispute & Chargeback Resolution Cell of ${complainantBank}.
- Cite the exact payment rail mechanism (NPCI UPI Dispute Redressal / Card Network Reason Code for Credit Not Processed), embed Order ID, UTR ID, Ticket ID, call transcript excerpts, Nodal Officer email timestamp, and bank statement non-receipt audit findings.
- Include structured factsTable (key-value pairs), numbered legal & factual sections, annexures list, and formal prayer requesting immediate chargeback credit of ₹${extraction.disputedAmountInr}.

Document 2: "ombudsmanNotice" — RBI Integrated Ombudsman / NPCI Dispute Escalation Notice
- Addressed to the Reserve Bank – Integrated Ombudsman (Centralised Receipt and Processing Centre, RBI Chandigarh) & NPCI Dispute Cell (with copy to Bank Principal Nodal Officer).
- Explicitly invoke Reserve Bank – Integrated Ombudsman Scheme, 2021 (RB-IOS) and RBI Circular DPSS.CO.PD No.629/02.01.014/2019-20 dated 20 September 2019 on Harmonisation of Turn Around Time (TAT) and Customer Compensation for Failed Transactions, explicitly demanding:
  (a) Principal reversal of ₹${extraction.disputedAmountInr}, AND
  (b) Mandatory ₹100 per day delayed-reversal compensation (currently ₹${reconciliation.estimated_rbi_compensation_inr} for ${reconciliation.penalty_eligible_days} days beyond TAT, accruing daily until credit).
- Include clear factsTable, chronological timeline, statutory citations, annexures, and prayer for relief.`;

    const { data, log } = await runGeminiStructured<GeneratedLegalSuite>({
      callNumber: 5,
      stage: "Stage 4: Chargeback & RBI Ombudsman Legal Generator",
      endpoint: "/api/generate-legal-docs",
      modelTier: "fast",
      systemInstruction:
        "You are VakeelVoice Senior Banking & Regulatory Counsel in India. Draft authoritative, submission-grade legal applications using only verified evidence from the case packet.",
      contents: prompt,
      responseSchema: legalSuiteSchema,
      temperature: 0.1,
      maxOutputTokens: targetLang === "en" ? 2500 : 3200,
      thinkingBudget: 128,
      decisionSummaryBuilder: (parsed) => {
        const p = parsed as GeneratedLegalSuite;
        return `Generated Chargeback (${p.chargebackApplication.referenceNumber}) & RBI Ombudsman Notice (${p.ombudsmanNotice.referenceNumber})`;
      },
      reasoningTraceExtractor: (parsed) =>
        (parsed as GeneratedLegalSuite).reasoningTrace,
    });

    return NextResponse.json({
      legalSuite: data,
      log,
    });
  } catch (error) {
    const err = error as Error & { log?: unknown; geminiLog?: unknown };
    return NextResponse.json(
      {
        error: formatFriendlyApiError(
          error,
          "Unable to generate legal filings right now. Please tap regenerate to try again."
        ),
        log: err.log ?? err.geminiLog ?? null,
      },
      { status: 500 }
    );
  }
}
