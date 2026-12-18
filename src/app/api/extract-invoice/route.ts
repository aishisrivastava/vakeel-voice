import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { runGeminiStructured } from "@/lib/gemini";
import type { InvoiceExtraction } from "@/types/vakeel";

export const maxDuration = 60;

const invoiceSchema = {
  type: Type.OBJECT,
  properties: {
    merchantName: { type: Type.STRING },
    merchantCategory: { type: Type.STRING },
    transactionDate: { type: Type.STRING },
    orderId: { type: Type.STRING },
    utrId: { type: Type.STRING },
    disputedAmountInr: { type: Type.NUMBER },
    paymentMethod: { type: Type.STRING },
    customerName: { type: Type.STRING },
    customerEmail: { type: Type.STRING },
    bankName: { type: Type.STRING },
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
    reasoningTrace: { type: Type.STRING },
  },
  required: [
    "merchantName",
    "merchantCategory",
    "transactionDate",
    "orderId",
    "utrId",
    "disputedAmountInr",
    "paymentMethod",
    "customerName",
    "customerEmail",
    "bankName",
    "disputeSummary",
    "applicableGuidelines",
    "reasoningTrace",
  ],
};

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const userNote = String(formData.get("userNote") || "").trim();

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload an invoice/receipt image or PDF." },
        { status: 400 }
      );
    }

    const allowedTypes = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
    ];
    const mimeType =
      file.type === "image/jpg"
        ? "image/jpeg"
        : file.type || "application/pdf";

    if (!allowedTypes.includes(file.type) && !file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json(
        { error: `Unsupported file type: ${file.type}. Upload PNG, JPG, WEBP, or PDF.` },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");

    const promptText = `You are VakeelVoice, an expert Indian FinTech & Consumer Protection Legal AI.
Analyze the attached invoice/receipt/transaction proof and extract structured dispute data.
${userNote ? `Additional user context: ${userNote}` : ""}

Instructions:
1. Accurately read Merchant Name, Merchant Category, Transaction Date (YYYY-MM-DD if clear, otherwise exact date string), Order/Booking ID, UTR / UPI / Card Reference ID, Disputed Amount in INR (numeric), Payment Method (UPI, Credit Card, Debit Card, NetBanking, Wallet), Customer Name, Customer Email, and Issuing Bank Name if visible (if not visible, provide a realistic placeholder marked "[Not shown on invoice]" for bank/customer fields).
2. Summarize the dispute clearly in 1-2 sentences.
3. Identify 2-4 EXACT applicable Indian consumer/RBI/NPCI guidelines tailored to this payment mode & merchant type (for example:
   - RBI Circular DPSS.CO.PD No.629/02.01.014/2019-20 (Sept 20, 2019) on Harmonisation of Turn Around Time (TAT) & â‚¹100/day delayed reversal compensation for failed UPI/Card/IMPS transactions
   - Consumer Protection (E-Commerce) Rules, 2020 (Rule 4(4) Nodal Officer grievance acknowledgement within 48 hours & redressal within 1 month; Rule 6(3) refund obligations)
   - Consumer Protection Act, 2019 (Section 2(11) Deficiency in Service & Section 2(47) Unfair Trade Practice)
   - Reserve Bank - Integrated Ombudsman Scheme, 2021 (RB-IOS) & NPCI UPI Dispute Redressal Framework
   - RBI Master Direction on Credit Card and Debit Card â€“ Issuance and Conduct Directions, 2022 (if card payment)).
4. In reasoningTrace, write a concise technical audit note explaining what fields were visually/textually verified from the document and why these specific RBI/Consumer rules apply.`;

    const { data, log } = await runGeminiStructured<InvoiceExtraction>({
      callNumber: 1,
      stage: "Stage 1: Multimodal Invoice & Dispute Extractor",
      endpoint: "/api/extract-invoice",
      systemInstruction:
        "You are VakeelVoice, a precision multimodal financial forensics and Indian banking law extraction engine. Never invent transaction IDs not present in the document.",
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
            { text: promptText },
          ],
        },
      ],
      responseSchema: invoiceSchema,
      temperature: 0.1,
      decisionSummaryBuilder: (parsed) => {
        const p = parsed as InvoiceExtraction;
        return `Extracted ${p.merchantName} | â‚¹${p.disputedAmountInr.toLocaleString("en-IN")} | UTR/Ref: ${p.utrId || p.orderId} | ${p.applicableGuidelines.length} RBI/Consumer rules mapped`;
      },
      reasoningTraceExtractor: (parsed) => (parsed as InvoiceExtraction).reasoningTrace,
    });

    return NextResponse.json({
      extraction: data,
      fileName: file.name,
      fileSizeBytes: file.size,
      mimeType,
      log,
    });
  } catch (error) {
    console.error(error);

    const err = error instanceof Error
      ? error
      : new Error("Failed to extract invoice details.");

    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}

