"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  SearchCheck,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { generateSampleBankStatementFile } from "@/lib/pdfGenerator";
import type {
  GeminiReasoningLog,
  InvoiceExtraction,
  NegotiationTerms,
  StatementReconciliation,
} from "@/types/vakeel";

interface Stage3ReconciliationProps {
  extraction: InvoiceExtraction;
  terms: NegotiationTerms;
  reconciliation: StatementReconciliation | null;
  onReconciled: (
    data: StatementReconciliation,
    log: GeminiReasoningLog
  ) => void;
  onErrorLog: (log: GeminiReasoningLog) => void;
  onProceedStage4: () => void;
  setGlobalBusy: (busy: boolean) => void;
}

export function Stage3Reconciliation({
  extraction,
  terms,
  reconciliation,
  onReconciled,
  onErrorLog,
  onProceedStage4,
  setGlobalBusy,
}: Stage3ReconciliationProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const buildSampleStatement = (includeRefund: boolean) =>
    generateSampleBankStatementFile({
      includeRefund,
      merchantName: extraction.merchantName,
      utrId: extraction.utrId,
      amountInr: terms.confirmedRefundAmountInr ?? extraction.disputedAmountInr,
      transactionDate: extraction.transactionDate,
      customerName: extraction.customerName,
      bankName: extraction.bankName,
    });

  const handleDownloadSampleStatement = (includeRefund: boolean) => {
    const file = buildSampleStatement(includeRefund);
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="vv-workstation-split stage-3-split">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
              <SearchCheck className="h-3.5 w-3.5" />
              Live Gemini Call #4 — Forensic Bank / UPI Statement Audit
            </span>
            <h2 className="mt-2.5 text-xl font-bold text-slate-900">
              Stage 3: Live Bank & UPI Statement Reconciliation
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Upload your Bank or UPI statement PDF. Gemini 2.5 Flash scans every debit & credit line to verify whether{" "}
              <span className="font-mono text-emerald-700">
                ₹{(terms.confirmedRefundAmountInr ?? extraction.disputedAmountInr).toLocaleString("en-IN")}
              </span>{" "}
              from <span className="text-slate-900">{extraction.merchantName}</span> arrived within the{" "}
              <span className="font-mono text-amber-800">{terms.slaDays ?? 5}-day SLA</span>.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 grid-cols-1">
          {/* Upload Dropzone */}
          <div
            onClick={() => !isLoading && fileInputRef.current?.click()}
            className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition ${
              isLoading
                ? "cursor-wait border-slate-300 bg-slate-50"
                : "border-slate-300 bg-slate-50/60 hover:border-amber-400 hover:bg-amber-50/40"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void submitStatementToGemini(file);
              }}
              className="hidden"
            />
            {isLoading ? (
              <>
                <Loader2 className="mb-2.5 h-8 w-8 animate-spin text-amber-600" />
                <p className="text-sm font-semibold text-amber-900">
                  Scanning {selectedFileName} line-by-line with Gemini...
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Verifying UTR {extraction.utrId} & SLA compliance
                </p>
              </>
            ) : (
              <>
                <UploadCloud className="mb-2.5 h-8 w-8 text-slate-400 transition group-hover:text-amber-600" />
                <p className="text-sm font-semibold text-slate-900">
                  Upload Bank / UPI Statement PDF
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Full PDF sent directly to Gemini 2.5 Flash for structured JSON audit
                </p>
                {selectedFileName ? (
                  <span className="mt-2 inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[11px] text-amber-900">
                    <FileSpreadsheet className="h-3 w-3" /> {selectedFileName}
                  </span>
                ) : null}
              </>
            )}
          </div>

          {/* Downloadable & One-Click Sample Bank Statement PDFs */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-amber-50/60 p-5">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                <FileSpreadsheet className="h-4 w-4" />
                Sample Bank Statement PDFs (For Live Judge Testing)
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Download a realistic multi-row HDFC Bank statement PDF to upload manually, or run a live Gemini audit directly on the generated PDF.
              </p>
            </div>

            <div className="mt-4 space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void submitStatementToGemini(buildSampleStatement(false))}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Audit Sample PDF (Refund Missing)
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleDownloadSampleStatement(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 hover:bg-amber-50 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void submitStatementToGemini(buildSampleStatement(true))}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
                >
                  Test Credited PDF (Refund Found)
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleDownloadSampleStatement(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-amber-50 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              </div>
            </div>
          </div>
        </div>

        {errorMsg ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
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
                    refund_found: {String(reconciliation.refund_found)}
                  </span>
                  <span className="text-xs text-slate-500">
                    Period: {reconciliation.statement_period}
                  </span>
                </div>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  {reconciliation.refund_found
                    ? "Refund Credit Verified in Bank Statement"
                    : "SLA Breach Confirmed — Refund Credit Missing!"}
                </h3>
              </div>
            </div>

            {!reconciliation.refund_found ? (
              <button
                type="button"
                onClick={onProceedStage4}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-900/30 transition hover:bg-rose-500"
              >
                Escalate to Chargeback & RBI Ombudsman
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          {/* Metrics Grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Transactions Scanned
              </span>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {reconciliation.scanned_transaction_count}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Original Debit Verified
              </span>
              <div className="mt-1 font-mono text-sm font-bold text-emerald-700">
                {reconciliation.original_debit_verified ? "YES (Matched)" : "Not Found"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                SLA Deadline
              </span>
              <div className="mt-1 font-mono text-sm font-bold text-amber-800">
                {reconciliation.sla_deadline_date}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                RBI ₹100/Day Penalty Est.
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
              Discrepancy Summary
            </span>
            <p className="mt-1 text-sm leading-relaxed text-slate-800">
              {reconciliation.discrepancy_summary}
            </p>
          </div>

          {/* Matching / Relevant Transactions Table */}
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Relevant Statement Entries Detected
            </h4>
            {reconciliation.matching_transactions.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                No matching reversal credit transactions were found in the scanned statement.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-3.5 py-2.5">Date</th>
                      <th className="px-3.5 py-2.5">Description</th>
                      <th className="px-3.5 py-2.5">Reference ID</th>
                      <th className="px-3.5 py-2.5 text-right">Debit</th>
                      <th className="px-3.5 py-2.5 text-right">Credit</th>
                      <th className="px-3.5 py-2.5">Audit Match</th>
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






