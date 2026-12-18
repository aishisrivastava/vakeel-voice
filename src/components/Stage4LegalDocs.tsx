"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Download,
  FileCheck2,
  Gavel,
  Landmark,
  Loader2,
  Scale,
  Sparkles,
} from "lucide-react";
import { downloadLegalDocumentPdf } from "@/lib/pdfGenerator";
import type {
  GeminiReasoningLog,
  GeneratedLegalSuite,
  InvoiceExtraction,
  LegalDocumentData,
  NegotiationTerms,
  NodalOfficerEmail,
  StatementReconciliation,
  TranscriptMessage,
} from "@/types/vakeel";

interface Stage4LegalDocsProps {
  extraction: InvoiceExtraction;
  terms: NegotiationTerms;
  transcript: TranscriptMessage[];
  nodalEmail: NodalOfficerEmail | null;
  reconciliation: StatementReconciliation;
  legalSuite: GeneratedLegalSuite | null;
  onGenerated: (suite: GeneratedLegalSuite, log: GeminiReasoningLog) => void;
  onErrorLog: (log: GeminiReasoningLog) => void;
  setGlobalBusy: (busy: boolean) => void;
}

export function Stage4LegalDocs({
  extraction,
  terms,
  transcript,
  nodalEmail,
  reconciliation,
  legalSuite,
  onGenerated,
  onErrorLog,
  setGlobalBusy,
}: Stage4LegalDocsProps) {
  const [activeTab, setActiveTab] = useState<"chargeback" | "ombudsman">(
    "chargeback"
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const generateLegalSuite = async () => {
    setIsLoading(true);
    setGlobalBusy(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/generate-legal-docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extraction,
          terms,
          transcript,
          nodalEmail,
          reconciliation,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.log) onErrorLog(json.log);
        throw new Error(json.error || "Legal document generation failed.");
      }

      onGenerated(json.legalSuite, json.log);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to generate legal PDFs."
      );
    } finally {
      setIsLoading(false);
      setGlobalBusy(false);
    }
  };

  const activeDoc: LegalDocumentData | null = legalSuite
    ? activeTab === "chargeback"
      ? legalSuite.chargebackApplication
      : legalSuite.ombudsmanNotice
    : null;

  return (
    <div className="vv-workstation-split stage-4-split">
      {/* Escalation Trigger Card */}
      <div className="rounded-2xl border border-rose-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800">
              <Gavel className="h-3.5 w-3.5" />
              Live Gemini Call #5 — Forced Chargeback & RBI Ombudsman Suite
            </span>
            <h2 className="mt-2.5 text-xl font-bold text-slate-900">
              Stage 4: Forced Bank Chargeback & RBI Ombudsman Escalation
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {reconciliation.refund_found
                ? "Note: Refund was found in Stage 3, so escalation is optional—you may still generate draft documents for audit demonstration."
                : `Confirmed SLA breach (refund_found: false). Generate complete, filing-ready PDF applications embedding Order ${extraction.orderId}, UTR ${extraction.utrId}, Ticket ${terms.ticketId || "N/A"}, Nodal notice proof, and RBI ₹100/day penalty claim.`}
            </p>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => void generateLegalSuite()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-rose-900/30 transition hover:bg-rose-500 disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Drafting Legal Filings via Gemini...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {legalSuite
                  ? "Regenerate Legal Filings (Call #5)"
                  : "Generate Chargeback & RBI Ombudsman PDFs"}
              </>
            )}
          </button>
        </div>

        {/* Evidence Readiness Checklist */}
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="truncate text-slate-600">
              UTR: <span className="font-mono text-slate-900">{extraction.utrId}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="truncate text-slate-600">
              Ticket: <span className="font-mono text-amber-800">{terms.ticketId || "Call Logged"}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="truncate text-slate-600">
              Nodal Proof: <span className="font-mono text-slate-900">{nodalEmail ? "Locked" : "Transcript"}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-rose-600" />
            <span className="truncate text-slate-600">
              Penalty: <span className="font-mono text-rose-700">₹{reconciliation.estimated_rbi_compensation_inr}</span>
            </span>
          </div>
        </div>

        {errorMsg ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
          </div>
        ) : null}
      </div>

      {/* Document Viewer & Download Controls */}
      {legalSuite && activeDoc ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          {/* Action Bar & Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("chargeback")}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === "chargeback"
                    ? "vv-btn-primary"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-amber-50"
                }`}
              >
                <Landmark className="h-4 w-4" />
                1. Bank Chargeback Application
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("ombudsman")}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === "ombudsman"
                    ? "bg-rose-600 text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-amber-50"
                }`}
              >
                <Scale className="h-4 w-4" />
                2. RBI Ombudsman / NPCI Notice
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadLegalDocumentPdf(
                    legalSuite.chargebackApplication,
                    `Chargeback_Application_${extraction.orderId}.pdf`,
                    "chargeback"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
              >
                <Download className="h-3.5 w-3.5" />
                Download Chargeback PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadLegalDocumentPdf(
                    legalSuite.ombudsmanNotice,
                    `RBI_Ombudsman_Notice_${extraction.orderId}.pdf`,
                    "ombudsman"
                  )
                }
                className="vv-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                Download RBI Ombudsman PDF
              </button>
            </div>
          </div>

          {/* Crisp Legal Document Paper Preview */}
          <div className="mt-5 rounded-xl border border-slate-700 bg-slate-50 p-4 text-slate-900 shadow-inner sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-900 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <FileCheck2 className="h-4 w-4 text-emerald-700" />
                  VakeelVoice Automated Legal Filing
                </div>
                <h3 className="mt-1 text-lg font-extrabold tracking-tight text-slate-950">
                  {activeDoc.title}
                </h3>
              </div>
              <div className="text-right font-mono text-xs text-slate-700">
                <div>Ref: {activeDoc.referenceNumber}</div>
                <div>Date: {activeDoc.date}</div>
              </div>
            </div>

            <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-slate-100 p-3">
                <div className="font-bold uppercase text-slate-600">To:</div>
                <div className="mt-1 whitespace-pre-wrap text-slate-800">
                  {activeDoc.recipientBlock}
                </div>
              </div>
              <div className="rounded-lg bg-slate-100 p-3">
                <div className="font-bold uppercase text-slate-600">From:</div>
                <div className="mt-1 whitespace-pre-wrap text-slate-800">
                  {activeDoc.senderBlock}
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-slate-300 bg-slate-100 px-4 py-3 text-xs font-bold text-slate-900">
              SUBJECT: {activeDoc.subject}
            </div>

            {/* Facts Table */}
            <div className="mt-5 overflow-hidden rounded-lg border border-slate-300">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-slate-200">
                  {activeDoc.factsTable.map((row, idx) => (
                    <tr
                      key={`${row.field}-${idx}`}
                      className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
                    >
                      <td className="w-1/3 px-3 py-2 font-semibold text-slate-700">
                        {row.field}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-900">
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Sections */}
            <div className="mt-6 space-y-4">
              {activeDoc.sections.map((sec, i) => (
                <div key={`${sec.heading}-${i}`}>
                  <h4 className="text-sm font-bold text-slate-950">
                    {sec.heading}
                  </h4>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                    {sec.body}
                  </p>
                </div>
              ))}
            </div>

            {/* Prayer */}
            <div className="mt-5 rounded-lg border border-rose-300 bg-rose-50 p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-rose-900">
                Prayer & Relief Sought
              </h4>
              <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-rose-950">
                {activeDoc.prayerRelief}
              </p>
            </div>

            {/* Annexures */}
            <div className="mt-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Enclosed Annexures
              </h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-800">
                {activeDoc.annexures.map((ax, idx) => (
                  <li key={idx}>{ax}</li>
                ))}
              </ul>
            </div>

            <div className="mt-6 border-t border-slate-300 pt-4 whitespace-pre-wrap text-xs font-semibold text-slate-900">
              {activeDoc.signatureBlock}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}






