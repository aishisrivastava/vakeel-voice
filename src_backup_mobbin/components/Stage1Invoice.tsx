"use client";

import React, { useRef, useState } from "react";
import {
  ArrowRight,
  Download,
  FileText,
  Loader2,
  Scale,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { generateSampleInvoicePdfFile } from "@/lib/pdfGenerator";
import type { GeminiReasoningLog, InvoiceExtraction } from "@/types/vakeel";

interface Stage1InvoiceProps {
  extraction: InvoiceExtraction | null;
  onExtracted: (data: InvoiceExtraction, log: GeminiReasoningLog) => void;
  onUpdateExtraction: (updated: InvoiceExtraction) => void;
  onErrorLog: (log: GeminiReasoningLog) => void;
  onProceedStage2: () => void;
  setGlobalBusy: (busy: boolean) => void;
}

export function Stage1Invoice({
  extraction,
  onExtracted,
  onUpdateExtraction,
  onErrorLog,
  onProceedStage2,
  setGlobalBusy,
}: Stage1InvoiceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [userNote, setUserNote] = useState<string>(
    "Flight/Order cancelled by operator; refund not credited despite multiple follow-ups."
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const submitFileToGemini = async (file: File) => {
    setIsLoading(true);
    setGlobalBusy(true);
    setErrorMsg(null);
    setSelectedFileName(file.name);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("userNote", userNote);

      const res = await fetch("/api/extract-invoice", {
        method: "POST",
        body: formData,
      });
      let json: {
        extraction?: InvoiceExtraction;
        log?: GeminiReasoningLog;
        error?: string;
      };

      try {
        json = await res.json();
      } catch {
        throw new Error(
          `Invoice extraction failed with HTTP ${res.status}.`
        );
      }

      if (!res.ok) {
        if (json.log) onErrorLog(json.log);
        setErrorMsg(json.error || `Invoice extraction failed (HTTP ${res.status}).`);
        return;
      }

      if (!json.extraction || !json.log) {
        throw new Error("Invoice extraction returned an incomplete response.");
      }

      onExtracted(json.extraction, json.log);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to extract invoice.");
    } finally {
      setIsLoading(false);
      setGlobalBusy(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void submitFileToGemini(file);
    }
  };

  const handleLoadSamplePdf = () => {
    const sampleFile = generateSampleInvoicePdfFile();
    void submitFileToGemini(sampleFile);
  };

  const handleDownloadSamplePdf = () => {
    const sampleFile = generateSampleInvoicePdfFile();
    const url = URL.createObjectURL(sampleFile);
    const a = document.createElement("a");
    a.href = url;
    a.download = sampleFile.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="vv-workstation-split stage-1-split">
      {/* Upload & Sample Generator Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
              <Sparkles className="h-3.5 w-3.5" />
              Live Gemini Call #1 — Multimodal OCR & Regulatory Mapping
            </span>
            <h2 className="mt-2.5 text-xl font-bold tracking-tight text-slate-900">
              Stage 1: Invoice & Dispute Evidence Extractor
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Upload any Indian merchant invoice, UPI receipt, or cancellation PDF/image. Gemini 2.5 Flash extracts transaction forensics and maps exact RBI/Consumer Protection guidelines.
            </p>
          </div>
        </div>

        {/* Dispute Context Note */}
        <div className="mt-5">
          <label className="block text-xs font-medium text-slate-600">
            Optional Dispute Context (passed to Gemini)
          </label>
          <input
            type="text"
            value={userNote}
            onChange={(e) => setUserNote(e.target.value)}
            placeholder="Describe what went wrong (e.g. double debit, cancelled flight, defective product)..."
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        {/* Dropzone & Sample Actions */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div
            onClick={() => !isLoading && fileInputRef.current?.click()}
            className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
              isLoading
                ? "cursor-wait border-slate-300 bg-slate-50"
                : "border-slate-300 bg-slate-50/60 hover:border-amber-400 hover:bg-amber-50/40"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            {isLoading ? (
              <>
                <Loader2 className="mb-2.5 h-8 w-8 animate-spin text-amber-600" />
                <p className="text-sm font-semibold text-amber-900">
                  Sending {selectedFileName || "document"} to Gemini 2.5 Flash...
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Extracting UTR, INR amount & Indian regulatory clauses
                </p>
              </>
            ) : (
              <>
                <UploadCloud className="mb-2.5 h-8 w-8 text-slate-400 transition group-hover:text-amber-600" />
                <p className="text-sm font-semibold text-slate-900">
                  Upload Invoice / Receipt (PDF, PNG, JPG)
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Click to browse file — sent directly as multimodal bytes to Gemini
                </p>
                {selectedFileName ? (
                  <span className="mt-2 inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[11px] text-amber-900">
                    <FileText className="h-3 w-3" /> {selectedFileName}
                  </span>
                ) : null}
              </>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-amber-50/60 p-5">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                <FileText className="h-4 w-4" />
                Judge Quick-Test: Real Client-Generated PDF
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Generates an authentic Indian Tax Invoice & Flight Cancellation PDF (<span className="font-mono text-slate-800">SkyYatra_Invoice_SY-ORD-884920.pdf</span>, ₹14,850 via UPI) in your browser and sends the actual PDF bytes to Gemini 2.5 Flash.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={isLoading}
                onClick={handleLoadSamplePdf}
                className="vv-btn-primary inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                Generate & Extract Sample PDF
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleDownloadSamplePdf}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 transition hover:bg-amber-50 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </button>
            </div>
          </div>
        </div>

        {errorMsg ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
          </div>
        ) : null}
      </div>

      {/* Extraction Output */}
      {extraction ? (
        <div className="space-y-5 rounded-2xl border border-emerald-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-emerald-700" />
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Verified Dispute Dossier
                </h3>
                <p className="text-xs text-slate-600">
                  Extracted live by Gemini 2.5 Flash — editable if you want to customize bank/customer details
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onProceedStage2}
              className="vv-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs"
            >
              Launch Live Support Call Arena
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Core Extracted Grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Merchant Name
              </span>
              <input
                type="text"
                value={extraction.merchantName}
                onChange={(e) =>
                  onUpdateExtraction({
                    ...extraction,
                    merchantName: e.target.value,
                  })
                }
                className="mt-1 w-full bg-transparent text-sm font-semibold text-slate-900 focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Disputed Amount (INR)
              </span>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
                ₹{extraction.disputedAmountInr.toLocaleString("en-IN")}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Transaction Date
              </span>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-900">
                {extraction.transactionDate}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Order / Invoice ID
              </span>
              <div className="mt-1 font-mono text-sm font-semibold text-amber-800">
                {extraction.orderId}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                UTR / Payment Reference
              </span>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-900">
                {extraction.utrId}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Payment Mode & Bank
              </span>
              <input
                type="text"
                value={`${extraction.paymentMethod} — ${extraction.bankName}`}
                onChange={(e) => {
                  const parts = e.target.value.split("—");
                  onUpdateExtraction({
                    ...extraction,
                    paymentMethod: parts[0]?.trim() || extraction.paymentMethod,
                    bankName: parts[1]?.trim() || extraction.bankName,
                  });
                }}
                className="mt-1 w-full bg-transparent text-sm font-semibold text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Dispute Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Dispute Summary
            </span>
            <p className="mt-1 text-sm leading-relaxed text-slate-800">
              {extraction.disputeSummary}
            </p>
          </div>

          {/* Applicable RBI / Indian Consumer Guidelines */}
          <div>
            <div className="mb-2.5 flex items-center gap-2">
              <Scale className="h-4 w-4 text-amber-700" />
              <h4 className="text-sm font-semibold text-slate-900">
                Applicable Indian Consumer & RBI Regulatory Framework
              </h4>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {extraction.applicableGuidelines.map((rule, idx) => (
                <div
                  key={`${rule.code}-${idx}`}
                  className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-amber-800">
                      {rule.code}
                    </span>
                    <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600">
                      {rule.authority}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-900">
                    {rule.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {rule.relevance}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
