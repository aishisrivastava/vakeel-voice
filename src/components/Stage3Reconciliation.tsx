"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  SearchCheck,
  UploadCloud,
} from "lucide-react";
import { jsPDF } from "jspdf";
import { t, type SupportedLang } from "@/lib/i18n";
import type {
  GeminiReasoningLog,
  InvoiceExtraction,
  NegotiationTerms,
  StatementReconciliation,
} from "@/types/vakeel";

interface Stage3ReconciliationProps {
  extraction: InvoiceExtraction;
  terms: NegotiationTerms;
  language?: SupportedLang;
  screenMode?: "mobile" | "tablet" | "desktop";
  reconciliation: StatementReconciliation | null;
  onReconciled: (
    data: StatementReconciliation,
    log: GeminiReasoningLog
  ) => void;
  onErrorLog: (log: GeminiReasoningLog) => void;
  onProceedStage4: () => void;
  setGlobalBusy: (busy: boolean) => void;
}

interface SampleStatementSpec {
  id: string;
  fileName: string;
  title: string;
  bankName: string;
  merchantName: string;
  utrId: string;
  amountInr: number;
  txDate: string;
  badgeText: string;
  duplicateDebit?: boolean;
}

function sanitizePdfText(str: string): string {
  return String(str || "")
    .replaceAll("₹", "INR ")
    .replace(/[^\x20-\x7E]/g, " ")
    .trim();
}

function buildSampleStatementPdf(spec: SampleStatementSpec): File {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const todayIso = new Date().toISOString().split("T")[0];

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, w, 72, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(`${sanitizePdfText(spec.bankName).toUpperCase()} - ACCOUNT STATEMENT`, 38, 32);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `Statement Period: ${sanitizePdfText(spec.txDate)} to ${todayIso} | Currency: INR`,
    38,
    52
  );

  let y = 104;
  doc.setFillColor(241, 245, 249);
  doc.rect(38, y - 14, w - 76, 22, "F");
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Date", 44, y);
  doc.text("Description / Reference", 118, y);
  doc.text("Debit (INR)", 380, y);
  doc.text("Credit (INR)", 465, y);

  const txRows: Array<{ date: string; desc: string; debit: number; credit: number }> = [
    {
      date: spec.txDate,
      desc: `UPI/${spec.utrId}/${sanitizePdfText(spec.merchantName)}`,
      debit: spec.amountInr,
      credit: 0,
    },
    ...(spec.duplicateDebit
      ? [
          {
            date: spec.txDate,
            desc: `UPI/${spec.utrId}-DUP/${sanitizePdfText(spec.merchantName)} (Duplicate Debit)`,
            debit: spec.amountInr,
            credit: 0,
          },
        ]
      : []),
    {
      date: todayIso,
      desc: "UPI/901288341102/ZOMATO MEDIA PVT LTD",
      debit: 420,
      credit: 0,
    },
    {
      date: todayIso,
      desc: "NEFT/SALARY CREDIT/EMPLOYER PAYROLL",
      debit: 0,
      credit: 85000,
    },
    {
      date: todayIso,
      desc: "UPI/882310944511/ELECTRICITY BILL AUTOPAY",
      debit: 1840,
      credit: 0,
    },
  ];

  y += 24;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  for (const r of txRows) {
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(r.date).slice(0, 10), 44, y);
    doc.text(sanitizePdfText(r.desc).slice(0, 48), 118, y);
    doc.setTextColor(185, 28, 28);
    doc.text(r.debit > 0 ? r.debit.toLocaleString("en-IN") : "-", 380, y);
    doc.setTextColor(4, 120, 87);
    doc.text(r.credit > 0 ? r.credit.toLocaleString("en-IN") : "-", 465, y);
    y += 22;
  }

  y += 14;
  doc.setDrawColor(203, 213, 225);
  doc.line(38, y, w - 38, y);
  y += 18;
  doc.setTextColor(71, 85, 105);
  doc.setFont("helvetica", "bold");
  doc.text(
    `Total Rows: ${txRows.length} | Refund Reversal Credit for UTR ${sanitizePdfText(spec.utrId)}: NOT RECEIVED`,
    38,
    y
  );

  const blob = doc.output("blob");
  return new File([blob], spec.fileName, { type: "application/pdf" });
}

export function Stage3Reconciliation({
  extraction,
  terms,
  language = "en",
  screenMode = "desktop",
  reconciliation,
  onReconciled,
  onErrorLog,
  onProceedStage4,
  setGlobalBusy,
}: Stage3ReconciliationProps) {
  const isMobile = screenMode === "mobile";
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeUtr =
    (extraction as unknown as Record<string, string>).utrOrTransactionRef ||
    extraction.utrId ||
    "432891044712";
  const activeAmount =
    terms.confirmedRefundAmountInr ?? extraction.disputedAmountInr;

  const sampleStatements: SampleStatementSpec[] = [
    {
      id: "active-case-matched",
      fileName: "HDFC_Matched_Statement.pdf",
      title: "Active Case Ledger (HDFC)",
      bankName: extraction.bankName && !extraction.bankName.toLowerCase().includes("not shown")
        ? extraction.bankName
        : "HDFC Bank Ltd.",
      merchantName: extraction.merchantName,
      utrId: activeUtr,
      amountInr: activeAmount,
      txDate: extraction.transactionDate || "2026-12-01",
      badgeText: `UTR ${activeUtr.slice(-6)}`,
    },
    {
      id: "icici-double-debit",
      fileName: "ICICI_UPI_DoubleDebit_Ledger.pdf",
      title: "ICICI UPI Double-Debit",
      bankName: "ICICI Bank Ltd.",
      merchantName: "QuickBite Merchant UPI",
      utrId: "434019882315",
      amountInr: 4250,
      txDate: "2026-12-05",
      badgeText: "2x Debit • ₹4,250",
      duplicateDebit: true,
    },
    {
      id: "sbi-airline-norefund",
      fileName: "SBI_Airline_NoRefund_Ledger.pdf",
      title: "SBI Airline No-Refund",
      bankName: "State Bank of India",
      merchantName: "SkyYatra Aviation Pvt. Ltd.",
      utrId: "432891044712",
      amountInr: 14850,
      txDate: "2026-11-18",
      badgeText: "No Credit • ₹14,850",
    },
  ];

  const submitStatementToGemini = async (file: File) => {
    setIsLoading(true);
    setGlobalBusy(true);
    setErrorMsg(null);
    setSelectedFileName(file.name);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("extraction", JSON.stringify(extraction));
      formData.append("terms", JSON.stringify(terms));

      const res = await fetch("/api/reconcile-statement", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.log) onErrorLog(json.log);
        throw new Error(json.error || "Bank statement audit failed.");
      }

      onReconciled(json.reconciliation, json.log);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to reconcile bank statement."
      );
    } finally {
      setIsLoading(false);
      setGlobalBusy(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isLoading) return;

    const sampleId = e.dataTransfer.getData("text/vakeel-statement-id");
    if (sampleId) {
      const matched = sampleStatements.find((s) => s.id === sampleId);
      if (matched) {
        void submitStatementToGemini(buildSampleStatementPdf(matched));
        return;
      }
    }

    const file = e.dataTransfer.files?.[0];
    if (file) {
      void submitStatementToGemini(file);
    }
  };

  return (
    <div className="vv-workstation-split stage-3-split">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
              <SearchCheck className="h-3.5 w-3.5" />
              {t(language, "s3Badge")}
            </span>
            <h2 className="mt-2.5 text-xl font-bold text-slate-900">
              {t(language, "s3Heading")}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {t(language, "s3Subtitle")}
            </p>
          </div>
        </div>

        {/* Target Reconciliation Parameters (Before Statement Upload) */}
        {!reconciliation ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
              {t(language, "s3TargetParamsTitle")}
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="min-w-0 rounded-lg border border-amber-200/80 bg-white px-3 py-2">
                <span className="block text-[10px] font-bold uppercase text-slate-500">
                  Merchant
                </span>
                <span className="mt-0.5 block truncate text-xs font-bold text-slate-950">
                  {extraction.merchantName}
                </span>
              </div>
              <div className="min-w-0 rounded-lg border border-amber-200/80 bg-white px-3 py-2">
                <span className="block text-[10px] font-bold uppercase text-slate-500">
                  Disputed Amount (₹)
                </span>
                <span className="mt-0.5 block font-mono text-xs font-extrabold text-emerald-700 tabular-nums">
                  ₹{(terms.confirmedRefundAmountInr ?? extraction.disputedAmountInr).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="min-w-0 rounded-lg border border-amber-200/80 bg-white px-3 py-2">
                <span className="block text-[10px] font-bold uppercase text-slate-500">
                  NPCI UTR Reference
                </span>
                <span className="mt-0.5 block truncate font-mono text-xs font-bold text-slate-900">
                  {extraction.utrId}
                </span>
              </div>
            </div>
          </div>
        ) : null}

        <div className="mt-4 grid gap-4 grid-cols-1">
          {/* Real Bank/UPI Statement Upload Dropzone */}
          <div
            onClick={() => !isLoading && fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!isLoading && !isDragging) setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
              isLoading
                ? "cursor-wait border-slate-300 bg-slate-50"
                : isDragging
                ? "border-amber-500 bg-amber-50 ring-2 ring-amber-400/50"
                : "border-slate-300 bg-slate-50/60 hover:border-amber-400 hover:bg-amber-50/40"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp,.pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void submitStatementToGemini(file);
              }}
              className="hidden"
            />
            {isLoading ? (
              <>
                <Loader2 className="mb-2.5 h-8 w-8 animate-spin text-amber-600" />
                <p className="text-sm font-bold text-amber-900">
                  {t(language, "s3AuditingLedger")}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Matching NPCI UTR {extraction.utrId}
                </p>
              </>
            ) : (
              <>
                <UploadCloud className="mb-2.5 h-8 w-8 text-slate-400 transition group-hover:text-amber-600" />
                <p className="text-sm font-semibold text-slate-900">
                  {t(language, "s3DropTitle")}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {t(language, "s3DropSub")}
                </p>
                {selectedFileName ? (
                  <span className="mt-2 inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[11px] text-amber-900">
                    <FileSpreadsheet className="h-3 w-3" /> {selectedFileName}
                  </span>
                ) : null}
              </>
            )}
          </div>

          {/* Judge Quick-Test Sample Bank Statements Tray (Click or Drag Above) */}
          <div
            id="sample-statements-tray"
            className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
                {t(language, "s3SampleTrayTitle")}
              </span>
              <span className="font-mono text-[10px] font-bold text-slate-500">
                LIVE PDF AUDIT
              </span>
            </div>
            <div
              className={
                isMobile
                  ? "grid grid-cols-1 gap-2.5"
                  : "grid grid-cols-1 gap-2.5 sm:grid-cols-3"
              }
            >
              {sampleStatements.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  draggable
                  disabled={isLoading}
                  onDragStart={(ev) => {
                    ev.dataTransfer.setData("text/vakeel-statement-id", sample.id);
                  }}
                  onClick={() =>
                    void submitStatementToGemini(buildSampleStatementPdf(sample))
                  }
                  className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-left transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-slate-900">
                      {sample.title}
                    </div>
                    <div className="truncate font-mono text-[10px] text-slate-500">
                      {sample.fileName}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-extrabold text-amber-950">
                    {sample.badgeText}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {errorMsg ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                fileInputRef.current?.click();
              }}
              className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-100"
            >
              Retry Upload
            </button>
          </div>
        ) : null}
      </div>

      {/* Reconciliation Output */}
      {reconciliation ? (
        <div
          className={`space-y-5 rounded-2xl border p-4 shadow-xs ${
            reconciliation.refund_found
              ? "border-emerald-200 bg-white"
              : "border-rose-200 bg-white"
          }`}
        >
          {/* Status Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-3">
              {reconciliation.refund_found ? (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                  <AlertTriangle className="h-6 w-6" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                      reconciliation.refund_found
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-rose-50 text-rose-800"
                    }`}
                  >
                    {reconciliation.refund_found ? "REFUND VERIFIED" : "SLA BREACH CONFIRMED"}
                  </span>
                  <span className="text-xs text-slate-500">
                    Period: {reconciliation.statement_period}
                  </span>
                </div>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  {reconciliation.refund_found
                    ? t(language, "s3RefundVerified")
                    : t(language, "s3BreachConfirmed")}
                </h3>
              </div>
            </div>

            {!reconciliation.refund_found ? (
              <button
                type="button"
                onClick={onProceedStage4}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-900/30 transition hover:bg-rose-500"
              >
                {t(language, "s3ProceedStage4")}
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          {/* Metrics Grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                {t(language, "s3TxScanned")}
              </span>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {reconciliation.scanned_transaction_count}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                {t(language, "s3DebitVerified")}
              </span>
              <div className="mt-1 font-mono text-sm font-bold text-emerald-700">
                {reconciliation.original_debit_verified ? "YES (Matched)" : "Not Found"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                {t(language, "s3SlaDeadline")}
              </span>
              <div className="mt-1 font-mono text-sm font-bold text-amber-800">
                {reconciliation.sla_deadline_date}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                {t(language, "s3PenaltyEst")}
              </span>
              <div className="mt-1 font-mono text-lg font-bold text-rose-700 tabular-nums">
                ₹{reconciliation.estimated_rbi_compensation_inr.toLocaleString("en-IN")}{" "}
                <span className="text-xs font-normal text-slate-500">
                  ({reconciliation.penalty_eligible_days}d)
                </span>
              </div>
            </div>
          </div>

          {/* Discrepancy Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {t(language, "s3Discrepancy")}
            </span>
            <p className="mt-1 text-sm leading-relaxed text-slate-800">
              {reconciliation.discrepancy_summary}
            </p>
          </div>

          {/* Matching / Relevant Transactions Table */}
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t(language, "s3RelevantTx")}
            </h4>
            {reconciliation.matching_transactions.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                {t(language, "s3NoMatchingTx")}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-3.5 py-2.5">{t(language, "s3ColDate")}</th>
                      <th className="px-3.5 py-2.5">{t(language, "s3ColDesc")}</th>
                      <th className="px-3.5 py-2.5">{t(language, "s3ColRef")}</th>
                      <th className="px-3.5 py-2.5 text-right">{t(language, "s3ColDebit")}</th>
                      <th className="px-3.5 py-2.5 text-right">{t(language, "s3ColCredit")}</th>
                      <th className="px-3.5 py-2.5">{t(language, "s3ColMatch")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {reconciliation.matching_transactions.map((tx, i) => (
                      <tr key={`${tx.referenceId}-${i}`}>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-slate-800">
                          {tx.date}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-800">
                          {tx.description}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-slate-900">
                          {tx.referenceId}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-mono text-rose-700 tabular-nums">
                          {tx.debitInr > 0
                            ? `₹${tx.debitInr.toLocaleString("en-IN")}`
                            : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-mono text-emerald-700 tabular-nums">
                          {tx.creditInr > 0
                            ? `₹${tx.creditInr.toLocaleString("en-IN")}`
                            : "—"}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">
                          {tx.matchReason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
