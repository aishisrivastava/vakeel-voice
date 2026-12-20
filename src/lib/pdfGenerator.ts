import { jsPDF } from "jspdf";
import type { LegalDocumentData } from "@/types/vakeel";

function sanitizeForPdf(text: string): string {
  return text
    .replaceAll("₹", "INR ")
    .replaceAll("–", "-")
    .replaceAll("—", "--")
    .replaceAll("’", "'")
    .replaceAll("‘", "'")
    .replaceAll("“", '"')
    .replaceAll("”", '"');
}

export function generateSampleInvoicePdfFile(): File {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 86, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("SKYYATRA AVIATION & HOLIDAYS PVT. LTD.", 40, 38);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    "CIN: U63040DL2021PTC381920 | GSTIN: 07AABCS9142K1Z8 | Regd. Office: Aerocity, New Delhi - 110037",
    40,
    58
  );
  doc.text("Tax Invoice & Cancellation / Refund Memo (Original for Recipient)", 40, 73);

  // Status pill
  doc.setFillColor(220, 38, 38);
  doc.roundedRect(pageWidth - 210, 102, 170, 24, 4, 4, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("CANCELLED - REFUND PENDING", pageWidth - 196, 118);

  // Invoice Metadata
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("TRANSACTION & BOOKING DETAILS", 40, 120);

  doc.setDrawColor(203, 213, 225);
  doc.line(40, 128, pageWidth - 40, 128);

  const metaRows: Array<[string, string]> = [
    ["Merchant Legal Name:", "SkyYatra Aviation & Holidays Pvt. Ltd."],
    ["Invoice / Order ID:", "SY-ORD-884920"],
    ["Transaction Date:", "2026-11-18 (14:22:09 IST)"],
    ["Payment Mode:", "UPI AutoPay / Instant Pay (HDFC Bank)"],
    ["UPI UTR Reference No:", "432891044712"],
    ["Customer Name:", "Aarav Sharma"],
    ["Customer Email:", "aarav.sharma@example.in"],
    ["Issuing Bank:", "HDFC Bank Ltd."],
    ["Itinerary / Service:", "DEL -> BOM Round-Trip Air Ticket (PNR: SY84K2)"],
  ];

  let y = 148;
  doc.setFontSize(10);
  for (const [label, value] of metaRows) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text(label, 40, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(value, 200, y);
    y += 20;
  }

  // Line item box
  y += 12;
  doc.setFillColor(241, 245, 249);
  doc.rect(40, y, pageWidth - 80, 26, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text("Description", 50, y + 17);
  doc.text("SAC Code", 320, y + 17);
  doc.text("Amount (INR)", pageWidth - 130, y + 17);

  y += 44;
  doc.setFont("helvetica", "normal");
  doc.text("Domestic Air Fare (DEL-BOM) - Cancelled by Operator", 50, y);
  doc.text("996425", 320, y);
  doc.text("INR 13,500.00", pageWidth - 130, y);

  y += 22;
  doc.text("CGST (5%) + SGST (5%) & Convenience Fee", 50, y);
  doc.text("996425", 320, y);
  doc.text("INR 1,350.00", pageWidth - 130, y);

  y += 14;
  doc.line(40, y, pageWidth - 40, y);
  y += 22;
  doc.setFillColor(236, 253, 245);
  doc.rect(40, y - 14, pageWidth - 80, 28, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(6, 95, 70);
  doc.text("TOTAL DISPUTED / REFUNDABLE AMOUNT:", 50, y + 4);
  doc.text("INR 14,850.00", pageWidth - 135, y + 4);

  y += 46;
  doc.setDrawColor(234, 179, 8);
  doc.setFillColor(254, 252, 232);
  doc.roundedRect(40, y, pageWidth - 80, 74, 6, 6, "FD");
  doc.setTextColor(133, 77, 14);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("CANCELLATION & REFUND STATUS NOTE:", 52, y + 20);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const noteLines = doc.splitTextToSize(
    "Flight SG-412 was cancelled involuntarily by operator on 2026-11-18. Full refund of INR 14,850.00 via original UPI UTR 432891044712 is eligible without cancellation deduction. Refund credit has not yet been received in customer's HDFC Bank account.",
    pageWidth - 104
  );
  doc.text(noteLines, 52, y + 36);

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "System-generated sample invoice for VakeelVoice live multimodal Gemini 2.5 Flash extraction testing.",
    40,
    790
  );

  const blob = doc.output("blob");
  return new File([blob], "SkyYatra_Invoice_SY-ORD-884920.pdf", {
    type: "application/pdf",
  });
}

export function generateSampleBankStatementFile(options?: {
  includeRefund?: boolean;
  merchantName?: string;
  utrId?: string;
  amountInr?: number;
  transactionDate?: string;
  customerName?: string;
  bankName?: string;
}): File {
  const includeRefund = options?.includeRefund ?? false;
  const merchantName = sanitizeForPdf(options?.merchantName || "SKYYATRA AVIATION");
  const utrId = sanitizeForPdf(options?.utrId || "432891044712");
  const amountInr = options?.amountInr ?? 14850;
  const txDate = sanitizeForPdf(options?.transactionDate || "2026-11-18").slice(0, 10);
  const customerName = sanitizeForPdf(options?.customerName || "AARAV SHARMA");
  const bankName = sanitizeForPdf(options?.bankName || "HDFC BANK LTD.");

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Bank Header
  doc.setFillColor(12, 36, 97);
  doc.rect(0, 0, pageWidth, 74, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text(`${bankName.toUpperCase()} - ACCOUNT STATEMENT`, 36, 34);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(219, 234, 254);
  doc.text(
    "Branch: Cyber Hub, Gurugram | IFSC: HDFC0001204 | Statement Period: 2026-11-15 to 2026-12-06",
    36,
    54
  );

  // Account Holder Info
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "bold");
  doc.text(`Account Holder: ${customerName}`, 36, 96);
  doc.setFont("helvetica", "normal");
  doc.text("Account No: XXXX-XXXX-4921 (Savings - UPI Linked)", 36, 112);
  doc.text("Currency: INR (Indian Rupee)", pageWidth - 190, 96);
  doc.text("Generated: 2026-12-07 09:15 IST", pageWidth - 190, 112);

  // Table Header
  let y = 134;
  doc.setFillColor(241, 245, 249);
  doc.rect(36, y, pageWidth - 72, 24, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text("Date", 42, y + 15);
  doc.text("Narration / Particulars", 108, y + 15);
  doc.text("Chq / Ref No.", 295, y + 15);
  doc.text("Debit (INR)", 395, y + 15);
  doc.text("Credit (INR)", 465, y + 15);
  doc.text("Balance", 525, y + 15);

  const fmt = (n: number) =>
    n > 0 ? n.toLocaleString("en-IN", { minimumFractionDigits: 2 }) : "-";

  const rows: Array<{
    date: string;
    desc: string;
    ref: string;
    debit: number;
    credit: number;
    bal: number;
  }> = [
    {
      date: "2026-11-15",
      desc: "NEFT CR - TECHCORP INDIA SAL",
      ref: "NEFT9920182",
      debit: 0,
      credit: 118500,
      bal: 142310.5,
    },
    {
      date: "2026-11-16",
      desc: "UPI/SWIGGY INSTAMART/BLR",
      ref: "UPI/4326100921",
      debit: 1245,
      credit: 0,
      bal: 141065.5,
    },
    {
      date: txDate,
      desc: `UPI/${merchantName.slice(0, 20)}/BOOKING`,
      ref: `UPI/${utrId}`,
      debit: amountInr,
      credit: 0,
      bal: 141065.5 - amountInr,
    },
    {
      date: "2026-11-20",
      desc: "UPI/AIRTEL FIBER BILLPAY",
      ref: "UPI/4330188421",
      debit: 1179,
      credit: 0,
      bal: 141065.5 - amountInr - 1179,
    },
    {
      date: "2026-11-22",
      desc: "ACH DR/ZERODHA BROKING SIP",
      ref: "ACH88210044",
      debit: 15000,
      credit: 0,
      bal: 141065.5 - amountInr - 16179,
    },
    {
      date: "2026-11-24",
      desc: "UPI/ROHAN VERMA/DINNER SPLIT",
      ref: "UPI/4334120984",
      debit: 0,
      credit: 1850,
      bal: 141065.5 - amountInr - 14329,
    },
    {
      date: "2026-11-26",
      desc: "UPI/BBPS BESCOM ELECTRICITY",
      ref: "UPI/4336881203",
      debit: 2640,
      credit: 0,
      bal: 141065.5 - amountInr - 16969,
    },
    {
      date: "2026-11-28",
      desc: "POS/BLUE TOKAI COFFEE ROASTERS",
      ref: "POS44109821",
      debit: 540,
      credit: 0,
      bal: 141065.5 - amountInr - 17509,
    },
    {
      date: "2026-12-01",
      desc: "UPI/AMAZON PAY RETAIL INDIA",
      ref: "UPI/4341009211",
      debit: 3299,
      credit: 0,
      bal: 141065.5 - amountInr - 20808,
    },
    {
      date: "2026-12-03",
      desc: "UPI/CASHBACK REWARD CREDIT",
      ref: "UPI/CBK992104",
      debit: 0,
      credit: 75,
      bal: 141065.5 - amountInr - 20733,
    },
    {
      date: "2026-12-05",
      desc: "UPI/UBER INDIA SYSTEMS",
      ref: "UPI/4345198201",
      debit: 485,
      credit: 0,
      bal: 141065.5 - amountInr - 21218,
    },
  ];

  if (includeRefund) {
    const prevBal = rows[5].bal;
    rows.splice(6, 0, {
      date: "2026-11-25",
      desc: `UPI REV/${merchantName.slice(0, 16)} REFUND`,
      ref: `REV/${utrId}`,
      debit: 0,
      credit: amountInr,
      bal: prevBal + amountInr,
    });
  }

  y += 38;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.3);

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(36, y - 11, pageWidth - 72, 20, "F");
    }
    doc.setTextColor(15, 23, 42);
    doc.text(row.date, 42, y);
    doc.text(row.desc.slice(0, 32), 108, y);
    doc.text(row.ref.slice(0, 18), 295, y);
    doc.setTextColor(row.debit > 0 ? 185 : 100, row.debit > 0 ? 28 : 116, row.debit > 0 ? 28 : 139);
    doc.text(fmt(row.debit), 395, y);
    doc.setTextColor(row.credit > 0 ? 4 : 100, row.credit > 0 ? 120 : 116, row.credit > 0 ? 87 : 139);
    doc.text(fmt(row.credit), 465, y);
    doc.setTextColor(15, 23, 42);
    doc.text(fmt(row.bal), 520, y);
    y += 22;
  }

  y += 18;
  doc.setDrawColor(203, 213, 225);
  doc.line(36, y, pageWidth - 36, y);
  y += 20;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(
    `Total Transactions Listed: ${rows.length} | Closing Balance as on 2026-12-06: INR ${fmt(rows[rows.length - 1].bal)}`,
    36,
    y
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "This is an electronically generated bank statement fixture for live VakeelVoice reconciliation via Gemini 2.5 Flash.",
    36,
    790
  );

  const blob = doc.output("blob");
  const filename = includeRefund
    ? "HDFC_Statement_NovDec2026_REFUND_CREDITED.pdf"
    : "HDFC_Statement_NovDec2026_REFUND_MISSING.pdf";

  return new File([blob], filename, { type: "application/pdf" });
}

export function downloadLegalDocumentPdf(
  docData: LegalDocumentData,
  filename: string,
  docKind: "chargeback" | "ombudsman"
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 50;
  const maxTextWidth = Math.min(495, pageWidth - margin * 2);
  const bottomMargin = 80;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - bottomMargin) {
      doc.addPage();
      y = 52;
    }
  };

  // Top legal banner
  const bannerColor: [number, number, number] =
    docKind === "chargeback" ? [15, 23, 42] : [127, 29, 29];
  doc.setFillColor(...bannerColor);
  doc.rect(0, 0, pageWidth, 68, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(sanitizeForPdf(docData.title).toUpperCase(), margin, 32);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(226, 232, 240);
  doc.text(
    `Ref: ${sanitizeForPdf(docData.referenceNumber)}   |   Date: ${sanitizeForPdf(docData.date)}`,
    margin,
    50
  );

  y = 92;

  // Sender & Recipient
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("TO:", margin, y);
  y += 14;
  doc.setFont("helvetica", "normal");
  const recipLines = doc.splitTextToSize(
    sanitizeForPdf(docData.recipientBlock),
    maxTextWidth
  );
  doc.text(recipLines, margin, y);
  y += recipLines.length * 13 + 10;

  doc.setFont("helvetica", "bold");
  doc.text("FROM (COMPLAINANT / ACCOUNT HOLDER):", margin, y);
  y += 14;
  doc.setFont("helvetica", "normal");
  const senderLines = doc.splitTextToSize(
    sanitizeForPdf(docData.senderBlock),
    maxTextWidth
  );
  doc.text(senderLines, margin, y);
  y += senderLines.length * 13 + 12;

  // Subject Box
  const subjectLines = doc.splitTextToSize(
    `SUBJECT: ${sanitizeForPdf(docData.subject)}`,
    maxTextWidth - 16
  );
  const subjectHeight = subjectLines.length * 14 + 16;
  ensureSpace(subjectHeight + 12);
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(148, 163, 184);
  doc.roundedRect(margin, y, maxTextWidth, subjectHeight, 4, 4, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(subjectLines, margin + 8, y + 18);
  y += subjectHeight + 18;

  // Facts Table
  if (docData.factsTable?.length) {
    ensureSpace(44);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.text("KEY DISPUTE & TRANSACTION PARTICULARS", margin, y);
    y += 12;

    for (let i = 0; i < docData.factsTable.length; i++) {
      const row = docData.factsTable[i];
      const valLines = doc.splitTextToSize(
        sanitizeForPdf(row.value),
        maxTextWidth - 185
      );
      const rowHeight = Math.max(20, valLines.length * 12 + 8);
      ensureSpace(rowHeight + 4);

      if (i % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, maxTextWidth, rowHeight, "F");
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, maxTextWidth, rowHeight, "S");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.8);
      doc.setTextColor(51, 65, 85);
      doc.text(sanitizeForPdf(row.field), margin + 6, y + 13);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(15, 23, 42);
      doc.text(valLines, margin + 175, y + 13);
      y += rowHeight;
    }
    y += 16;
  }

  // Legal Sections (line-by-line page-break safe wrapping)
  for (const section of docData.sections || []) {
    const bodyLines: string[] = doc.splitTextToSize(
      sanitizeForPdf(section.body),
      maxTextWidth
    );
    ensureSpace(36);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizeForPdf(section.heading), margin, y);
    y += 15;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    for (const line of bodyLines) {
      ensureSpace(14);
      doc.text(line, margin, y);
      y += 13;
    }
    y += 10;
  }

  // Prayer / Relief
  if (docData.prayerRelief) {
    const prayerLines = doc.splitTextToSize(
      sanitizeForPdf(docData.prayerRelief),
      maxTextWidth - 16
    );
    const boxH = prayerLines.length * 13 + 28;
    ensureSpace(boxH + 12);

    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(220, 38, 38);
    doc.roundedRect(margin, y, maxTextWidth, boxH, 4, 4, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(153, 27, 27);
    doc.text("RELIEF & COMPENSATION SOUGHT:", margin + 8, y + 16);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(30, 41, 59);
    doc.text(prayerLines, margin + 8, y + 31);
    y += boxH + 16;
  }

  // Annexures
  if (docData.annexures?.length) {
    ensureSpace(40 + docData.annexures.length * 14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text("ENCLOSED ANNEXURES:", margin, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    for (const item of docData.annexures) {
      const lines = doc.splitTextToSize(`- ${sanitizeForPdf(item)}`, maxTextWidth);
      ensureSpace(lines.length * 12 + 4);
      doc.text(lines, margin + 6, y);
      y += lines.length * 12 + 3;
    }
    y += 14;
  }

  // Signature
  const sigLines = doc.splitTextToSize(
    sanitizeForPdf(docData.signatureBlock),
    maxTextWidth
  );
  ensureSpace(sigLines.length * 13 + 20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(sigLines, margin, y);

  // Page footer on all pages
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `VakeelVoice Statutory Filing Engine | Page ${p} of ${pageCount}`,
      margin,
      pageHeight - 28
    );
  }

  doc.save(filename);
}
