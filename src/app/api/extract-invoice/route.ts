import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  formatFriendlyApiError,
  runGeminiGroundedMerchantLookup,
  runGeminiStructured,
} from "@/lib/gemini";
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

function resolveSupportedMimeType(file: File): string | null {
  const rawType = (file.type || "").toLowerCase().trim();
  if (rawType === "application/pdf") return "application/pdf";
  if (rawType === "image/png") return "image/png";
  if (rawType === "image/jpeg" || rawType === "image/jpg") return "image/jpeg";
  if (rawType === "image/webp") return "image/webp";

  const lowerName = (file.name || "").toLowerCase();
  if (lowerName.endsWith(".pdf")) return "application/pdf";
  if (lowerName.endsWith(".png")) return "image/png";
  if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) return "image/jpeg";
  if (lowerName.endsWith(".webp")) return "image/webp";

  return null;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const userNote = String(
      formData.get("disputeReason") || formData.get("userNote") || ""
    ).trim();
    const rawLang = String(formData.get("language") || "en").toLowerCase().trim();
    const targetLang: "en" | "hi" | "mr" | "ta" =
      rawLang === "hi" || rawLang === "mr" || rawLang === "ta" ? rawLang : "en";

    const langDirectiveMap: Record<"en" | "hi" | "mr" | "ta", string> = {
      en: "Write disputeSummary and each applicableGuidelines item's title, authority, and relevance in clear formal Indian legal English.",
      hi: "STRICT LOCALIZATION: Write disputeSummary and each applicableGuidelines item's title, authority, and relevance strictly in natural Hindi using Devanagari script (हिन्दी). Keep merchantName, orderId, utrId, transactionDate, disputedAmountInr, and citation code (e.g. RBI/2019-20/67) exact.",
      mr: "STRICT LOCALIZATION: Write disputeSummary and each applicableGuidelines item's title, authority, and relevance strictly in natural Marathi using Devanagari script (मराठी). Keep merchantName, orderId, utrId, transactionDate, disputedAmountInr, and citation code (e.g. RBI/2019-20/67) exact.",
      ta: "STRICT LOCALIZATION: Write disputeSummary and each applicableGuidelines item's title, authority, and relevance strictly in natural Tamil using Tamil script (தமிழ்). Keep merchantName, orderId, utrId, transactionDate, disputedAmountInr, and citation code (e.g. RBI/2019-20/67) exact.",
    };

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload an invoice/receipt image or PDF." },
        { status: 400 }
      );
    }

    const mimeType = resolveSupportedMimeType(file);
    if (!mimeType) {
      return NextResponse.json(
        {
          error: `Unsupported file type: ${file.type || file.name}. Upload PDF, PNG, JPG, or WEBP.`,
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");

    const buildPrompt = (langCode: "en" | "hi" | "mr" | "ta") =>
      `You are VakeelVoice, a precision Indian FinTech receipt & payment verification engine.
Analyze the attached invoice/receipt/payment screenshot and extract ONLY objective, factual transaction data visible on the document.

STRICT ZERO-HALLUCINATION RECEIPT VAULT RULES:
1. Extract ONLY facts explicitly visible in the uploaded document/screenshot. Do NOT assume a dispute, cancellation, non-delivery, or failure unless explicitly printed on the receipt.
2. Distinguish clearly between a Merchant UPI ID/VPA (e.g., "dominospizza...@...") and an actual Order/Transaction ID (e.g., "01a279c8-..."). Put the actual Order/Invoice/Transaction ID in "orderId", and the 12-digit UPI UTR / RRN / Bank Reference number in "utrId". Do NOT put a UPI VPA handle into "orderId" if a separate Transaction/Order ID is visible.
3. Accurately read Merchant Name, Merchant Category, Transaction Date (YYYY-MM-DD if clear, otherwise exact date string visible), Disputed Amount in INR (numeric), Payment Method (UPI, Credit Card, Debit Card, NetBanking, Wallet), Customer Name, Customer Email, and Issuing Bank Name if visible (if not visible on the document, mark "[Not shown on receipt]" rather than guessing).
4. In "disputeSummary": Write a strictly neutral, factual 1-sentence receipt verification summary of the verified transaction (for example: "Verified payment of ₹348.60 to Dominos on 15 Dec 2026 via FamX Wallet (UTR 634959349895)."). Do NOT invent any cancellation, refusal, or dispute narrative.
5. Identify 2-3 relevant baseline Indian consumer/RBI payment protection guidelines applicable to this payment mode & merchant category (for reference if the user later reports an issue):
   - RBI Circular DPSS.CO.PD No.629/02.01.014/2019-20 (Sept 20, 2019) on Harmonisation of Turn Around Time (TAT) & ₹100/day delayed reversal compensation
   - Consumer Protection (E-Commerce) Rules, 2020 (Rule 4(4) Nodal Officer grievance redressal & Rule 6(3) refund obligations)
   - Consumer Protection Act, 2019 (Section 2(11) Deficiency in Service & Section 2(47) Unfair Trade Practice)
   - Reserve Bank - Integrated Ombudsman Scheme, 2021 (RB-IOS) & NPCI UPI Dispute Redressal Framework.
6. ${langDirectiveMap[langCode]}
7. In reasoningTrace, write a concise technical audit note explaining which fields were visually/textually verified from the document.`;

    const runExtractionCall = (langCode: "en" | "hi" | "mr" | "ta") =>
      runGeminiStructured<InvoiceExtraction>({
        callNumber: 1,
        stage: "Stage 1: Multimodal Invoice & Dispute Extractor",
        endpoint: "/api/extract-invoice",
        modelTier: "fast",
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
              { text: buildPrompt(langCode) },
            ],
          },
        ],
        responseSchema: invoiceSchema,
        temperature: 0.1,
        maxOutputTokens: 2048,
        thinkingBudget: 128,
        decisionSummaryBuilder: (parsed) => {
          const p = parsed as InvoiceExtraction;
          return `Extracted ${p.merchantName} | ₹${p.disputedAmountInr.toLocaleString("en-IN")} | UTR/Ref: ${p.utrId || p.orderId} | ${p.applicableGuidelines.length} RBI/Consumer rules mapped`;
        },
        reasoningTraceExtractor: (parsed) => (parsed as InvoiceExtraction).reasoningTrace,
      });

    let extractionResult: Awaited<ReturnType<typeof runExtractionCall>>;
    try {
      extractionResult = await runExtractionCall(targetLang);
    } catch (primaryErr) {
      if (targetLang !== "en") {
        // Gracefully fall back to English extraction if non-Latin output was truncated or timed out
        extractionResult = await runExtractionCall("en");
      } else {
        throw primaryErr;
      }
    }

    const { data, log } = extractionResult;

    const grounded = data.merchantName
      ? await Promise.race([
          runGeminiGroundedMerchantLookup(data.merchantName),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 1800)),
        ])
      : null;

    const enrichedExtraction: InvoiceExtraction = {
      ...data,
      disputeRaised: false,
      userProblemStatement: "",
      ...(grounded
        ? {
            nodalOfficerEmail: grounded.nodalOfficerEmail,
            customerSupportContact: grounded.customerSupportContact,
            groundingSources: grounded.groundingSources,
          }
        : {}),
    };

    return NextResponse.json({
      extraction: enrichedExtraction,
      fileName: file.name,
      fileSizeBytes: file.size,
      mimeType,
      log,
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        error: formatFriendlyApiError(
          error,
          "Unable to extract receipt details right now. Please try again."
        ),
      },
      { status: 500 }
    );
  }
}
