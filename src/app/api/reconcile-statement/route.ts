import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { runGeminiStructured } from "@/lib/gemini";
import type {
  InvoiceExtraction,
  NegotiationTerms,
  StatementReconciliation,
} from "@/types/vakeel";

export const maxDuration = 60;

const reconciliationSchema = {
  type: Type.OBJECT,
  properties: {
    refund_found: { type: Type.BOOLEAN },
    matching_transactions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          date: { type: Type.STRING },
          description: { type: Type.STRING },
          referenceId: { type: Type.STRING },
          debitInr: { type: Type.NUMBER },
          creditInr: { type: Type.NUMBER },
          matchReason: { type: Type.STRING },
        },
        required: [
          "date",
          "description",
          "referenceId",
          "debitInr",
          "creditInr",
          "matchReason",
        ],
      },
    },
    scanned_transaction_count: { type: Type.NUMBER },
    statement_period: { type: Type.STRING },
    original_debit_verified: { type: Type.BOOLEAN },
    sla_deadline_date: { type: Type.STRING },
    penalty_eligible_days: { type: Type.NUMBER },
    estimated_rbi_compensation_inr: { type: Type.NUMBER },
    discrepancy_summary: { type: Type.STRING },
    reasoning_trace: { type: Type.STRING },
  },
  required: [
    "refund_found",
    "matching_transactions",
    "scanned_transaction_count",
    "statement_period",
    "original_debit_verified",
    "sla_deadline_date",
    "penalty_eligible_days",
    "estimated_rbi_compensation_inr",
    "discrepancy_summary",
    "reasoning_trace",
  ],
};

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const extractionRaw = String(formData.get("extraction") || "");
    const termsRaw = String(formData.get("terms") || "");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload a Bank or UPI Statement PDF/image." },
        { status: 400 }
      );
    }

    if (!extractionRaw) {
      return NextResponse.json(
        { error: "Missing Stage 1 invoice extraction context." },
        { status: 400 }
      );
    }

    const extraction = JSON.parse(extractionRaw) as InvoiceExtraction;
    const terms = termsRaw ? (JSON.parse(termsRaw) as NegotiationTerms) : null;

    const mimeType = file.type || "application/pdf";
    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");

    const expectedAmount =
      terms?.confirmedRefundAmountInr ?? extraction.disputedAmountInr;
    const slaDays = terms?.slaDays ?? 5;

    const prompt = `You are VakeelVoice Forensic Banking Auditor.
Scan EVERY SINGLE transaction row in the attached Bank/UPI Statement PDF/image and verify whether the promised refund credit arrived within the SLA window.

Expected Refund Context:
- Merchant: ${extraction.merchantName}
- Original Transaction Date: ${extraction.transactionDate}
- Order ID: ${extraction.orderId}
- Original UTR / Reference ID: ${extraction.utrId}
- Expected Refund Credit Amount: â‚¹${expectedAmount}
- Promised SLA Window: ${slaDays} business days from dispute date / transaction date
- Negotiated Ticket ID: ${terms?.ticketId || "N/A"}

Forensic Audit Rules:
1. Count all visible transactions in the statement (scanned_transaction_count) and identify the statement_period.
2. Check if the original debit of â‚¹${extraction.disputedAmountInr} (to ${extraction.merchantName} or UTR ${extraction.utrId}) appears in the statement (original_debit_verified).
3. Check EVERY CREDIT entry in the statement:
   - Set refund_found = true ONLY IF there is a genuine refund/reversal CREDIT matching the merchant (${extraction.merchantName}) or Order/UTR reference for â‚¹${expectedAmount} (or close partial reversal).
   - Small unrelated credits (salary, cashback, friend UPI transfer, interest) MUST NOT be treated as the refund, though if a partial or related transaction exists you can note it accurately.
   - Include any matching debit/credit transactions relevant to this dispute in matching_transactions with exact date, description, referenceId, debitInr, creditInr, and matchReason.
4. Calculate sla_deadline_date based on Transaction/Dispute Date + ${slaDays} days.
5. If refund_found is false and the statement period extends past T+5 / SLA deadline, estimate penalty_eligible_days beyond T+5/SLA within the statement period and compute estimated_rbi_compensation_inr = penalty_eligible_days * 100 (per RBI Circular DPSS.CO.PD No.629/02.01.014/2019-20 â‚¹100/day mandate). If refund_found is true within SLA, penalty_eligible_days = 0 and estimated_rbi_compensation_inr = 0.
6. Provide a precise, factual discrepancy_summary and detailed reasoning_trace listing what rows were checked.`;

    const { data, log } = await runGeminiStructured<StatementReconciliation>({
      callNumber: 4,
      stage: "Stage 3: Bank/UPI Statement Reconciliation",
      endpoint: "/api/reconcile-statement",
      systemInstruction:
        "You are a forensic Indian banking auditor. Never hallucinate transactions not present in the uploaded statement. Inspect every credit/debit line carefully.",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            { text: prompt },
          ],
        },
      ],
      responseSchema: reconciliationSchema,
      temperature: 0.1,
      decisionSummaryBuilder: (parsed) => {
        const p = parsed as StatementReconciliation;
        return `Scanned ${p.scanned_transaction_count} txns (${p.statement_period}) | refund_found=${p.refund_found} | RBI Delay Penalty Est: â‚¹${p.estimated_rbi_compensation_inr}`;
      },
      reasoningTraceExtractor: (parsed) =>
        (parsed as StatementReconciliation).reasoning_trace,
    });

    return NextResponse.json({
      reconciliation: data,
      fileName: file.name,
      log,
    });
  } catch (error) {
    const err = error as Error & { log?: unknown };
    return NextResponse.json(
      {
        error: err.message || "Failed to reconcile bank statement.",
        log: err.log ?? null,
      },
      { status: 500 }
    );
  }
}

