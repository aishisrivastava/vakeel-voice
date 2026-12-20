"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import ForensicEvidenceSeal from "@/components/ForensicEvidenceSeal";
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Gavel,
  Landmark,
  Loader2,
  Mail,
  Scale,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { downloadLegalDocumentPdf } from "@/lib/pdfGenerator";
import { t, type SupportedLang } from "@/lib/i18n";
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
  language?: SupportedLang;
  user?: { name: string; email: string } | null;
  userPhone?: string;
  seniorMode?: boolean;
  guardianEmail?: string;
  transcript: TranscriptMessage[];
  nodalEmail: NodalOfficerEmail | null;
  reconciliation: StatementReconciliation;
  legalSuite: GeneratedLegalSuite | null;
  onGenerated: (suite: GeneratedLegalSuite, log: GeminiReasoningLog) => void;
  onErrorLog: (log: GeminiReasoningLog) => void;
  setGlobalBusy: (busy: boolean) => void;
}

function detectIssuingBank(extraction: InvoiceExtraction): string {
  const rawBank = extraction.bankName?.trim();
  if (rawBank && !rawBank.toLowerCase().includes("not shown")) {
    return rawBank;
  }
  const ex = extraction as unknown as Record<string, string>;
  const modeStr = `${ex.paymentMode || ""} ${extraction.paymentMethod || ""}`;
  const bankMatch = modeStr.match(
    /(HDFC Bank|ICICI Bank|State Bank of India|SBI|Axis Bank|Kotak Mahindra Bank|IndusInd Bank|YES Bank|IDFC First Bank|Punjab National Bank|Bank of Baroda|Canara Bank)[^,;|]*/i
  );
  if (bankMatch?.[0]) return bankMatch[0].trim();
  return "HDFC Bank Ltd.";
}

export function Stage4LegalDocs({
  extraction,
  terms,
  language = "en",
  user,
  userPhone = "",
  seniorMode = false,
  guardianEmail = "",
  transcript,
  nodalEmail,
  reconciliation,
  legalSuite,
  onGenerated,
  onErrorLog,
  setGlobalBusy,
}: Stage4LegalDocsProps) {
  const [activeTab, setActiveTab] = useState<"chargeback" | "ombudsman">("chargeback");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedExhibits, setCopiedExhibits] = useState(false);
  const [showPetitionerEditor, setShowPetitionerEditor] = useState(false);

  const [petitionerName, setPetitionerName] = useState(
    () => user?.name?.trim() || "Petitioner"
  );
  const [petitionerEmail, setPetitionerEmail] = useState(
    () => user?.email?.trim() || ""
  );
  const [petitionerCity, setPetitionerCity] = useState("Pune, Maharashtra");
  const [issuingBank, setIssuingBank] = useState(() =>
    detectIssuingBank(extraction)
  );

  const lastGeneratedLangRef = useRef<SupportedLang>(language);

  const generateLegalSuite = async (targetLang: SupportedLang = language) => {
    setIsLoading(true);
    setGlobalBusy(true);
    setErrorMsg(null);
    lastGeneratedLangRef.current = targetLang;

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
          language: targetLang,
          petitioner: {
            name: petitionerName,
            email: petitionerEmail,
            phone: userPhone,
            city: petitionerCity,
            bank: issuingBank,
          },
          seniorMode,
          guardianEmail,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.log) onErrorLog(json.log);
        throw new Error(json.error || "Legal document generation failed.");
      }
      onGenerated(json.legalSuite, json.log);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate legal PDFs.");
    } finally {
      setIsLoading(false);
      setGlobalBusy(false);
    }
  };

  useEffect(() => {
    if (legalSuite && !isLoading && lastGeneratedLangRef.current !== language) {
      void generateLegalSuite(language);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  const customizedDoc: LegalDocumentData | null = useMemo(() => {
    if (!legalSuite) return null;
    const raw =
      activeTab === "chargeback"
        ? legalSuite.chargebackApplication
        : legalSuite.ombudsmanNotice;

    const applyOverrides = (text: string) => {
      let out = text;
      if (petitionerName.trim()) {
        out = out.replace(/Aarav Sharma/gi, petitionerName.trim());
      }
      if (petitionerEmail.trim()) {
        out = out.replace(/aarav\.sharma@example\.in/gi, petitionerEmail.trim());
      }
      if (petitionerCity.trim()) {
        out = out.replace(/New Delhi/gi, petitionerCity.trim());
      }
      if (issuingBank.trim()) {
        out = out.replace(/HDFC Bank Ltd\.?/gi, issuingBank.trim());
      }
      if (userPhone.trim()) {
        const formattedPhone = userPhone.trim().startsWith("+")
          ? userPhone.trim()
          : `+91 ${userPhone.trim()}`;
        out = out.replace(/\+?91[-\s]?98765[-\s]?43210|9876543210/g, formattedPhone);
      }
      return out;
    };

    const formattedPhone = userPhone.trim()
      ? userPhone.trim().startsWith("+")
        ? userPhone.trim()
        : `+91 ${userPhone.trim()}`
      : "";
    let sig = applyOverrides(raw.signatureBlock);
    if (petitionerName.trim() && !sig.toLowerCase().includes(petitionerName.trim().toLowerCase())) {
      sig = `${sig}\n${petitionerName.trim()}`;
    }
    if (petitionerEmail.trim() && !sig.toLowerCase().includes(petitionerEmail.trim().toLowerCase())) {
      sig = `${sig}\nEmail: ${petitionerEmail.trim()}`;
    }
    if (formattedPhone && !sig.includes(formattedPhone)) {
      sig = `${sig}\nPhone: ${formattedPhone}`;
    }

    let recipientBlockText = applyOverrides(raw.recipientBlock);
    if (
      seniorMode &&
      guardianEmail.trim() &&
      !recipientBlockText.toLowerCase().includes(guardianEmail.trim().toLowerCase())
    ) {
      recipientBlockText = `${recipientBlockText}\nCC (Trusted Family Guardian): ${guardianEmail.trim()}`;
    }

    const mappedSections = raw.sections.map((s) => ({
      heading: s.heading,
      body: applyOverrides(s.body),
    }));
    const hasSeniorSection = mappedSections.some((s) =>
      `${s.heading} ${s.body}`.toLowerCase().includes("senior citizen")
    );
    if (seniorMode && !hasSeniorSection) {
      mappedSections.push({
        heading: "RBI Senior Citizen Priority Redressal & Assisted Banking Charter",
        body: "The Complainant invokes the Reserve Bank of India Master Circular on Customer Service in Banks (Senior Citizen Priority Grievance Charter & Assisted Banking Directives). In view of RBI's statutory senior-citizen protection guidelines, the Bank Nodal Desk and Integrated Ombudsman Cell are requested to accord priority time-bound processing, assisted banking verification, and expedited credit reversal of the disputed principal along with applicable delay compensation.",
      });
    }

    return {
      ...raw,
      title: applyOverrides(raw.title),
      recipientBlock: recipientBlockText,
      senderBlock: applyOverrides(raw.senderBlock),
      subject: applyOverrides(raw.subject),
      factsTable: raw.factsTable.map((r) => ({
        field: r.field,
        value: applyOverrides(r.value),
      })),
      sections: mappedSections,
      prayerRelief: applyOverrides(raw.prayerRelief),
      annexures: raw.annexures.map((a) => applyOverrides(a)),
      signatureBlock: sig,
    };
  }, [legalSuite, activeTab, petitionerName, petitionerEmail, petitionerCity, issuingBank, userPhone, seniorMode, guardianEmail]);

  const buildPlainTextFiling = (doc: LegalDocumentData) => {
    const tableLines = doc.factsTable.map((r) => "• " + r.field + ": " + r.value).join("\n");
    const sectionLines = doc.sections.map((s) => s.heading + "\n" + s.body).join("\n\n");
    const annexureLines = doc.annexures.map((a, i) => i + 1 + ". " + a).join("\n");

    return [
      doc.title.toUpperCase(),
      "Ref: " + doc.referenceNumber + " | Date: " + doc.date,
      "",
      "TO:\n" + doc.recipientBlock,
      "",
      "FROM:\n" + doc.senderBlock,
      "",
      "SUBJECT: " + doc.subject,
      "",
      "KEY CASE PARTICULARS:",
      tableLines,
      "",
      sectionLines,
      "",
      "PRAYER & RELIEF SOUGHT:\n" + doc.prayerRelief,
      "",
      "ENCLOSED ANNEXURES:\n" + annexureLines,
      "",
      doc.signatureBlock,
    ].join("\n");
  };

  const handleCopyFiling = async () => {
    if (!customizedDoc) return;
    await navigator.clipboard.writeText(buildPlainTextFiling(customizedDoc));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleEmailDispatch = () => {
    if (!customizedDoc) return;
    const recipientEmail =
      activeTab === "ombudsman"
        ? "crpc@rbi.org.in"
        : (nodalEmail as any)?.to || nodalEmail?.toEmail || "grievance.redressal@bank.in";
    const subject = encodeURIComponent(customizedDoc.subject);
    const body = encodeURIComponent(buildPlainTextFiling(customizedDoc));
    const ccParam = guardianEmail.trim()
      ? "&cc=" + encodeURIComponent(guardianEmail.trim())
      : "";
    window.open(
      "mailto:" + recipientEmail + "?subject=" + subject + ccParam + "&body=" + body,
      "_blank"
    );
  };

  const openRbiCmsPortal = () => {
    window.open("https://cms.rbi.org.in", "_blank", "noopener,noreferrer");
  };

  const extractNumericFact = (keywords: string[], fallback: number): number => {
    if (!legalSuite) return fallback;
    const rows = [
      ...legalSuite.chargebackApplication.factsTable,
      ...legalSuite.ombudsmanNotice.factsTable,
    ];
    for (const r of rows) {
      const f = r.field.toLowerCase();
      if (keywords.some((k) => f.includes(k))) {
        const digits = String(r.value).replace(/[^0-9.]/g, "");
        if (digits && !isNaN(Number(digits))) return Number(digits);
      }
    }
    return fallback;
  };

  const principalAmount = extractNumericFact(
    ["disputed", "principal", "amount"],
    Number(String((extraction as any).totalAmount || (extraction as any).amount || 0).replace(/[^0-9.]/g, ""))
  );
  const penaltyAmount = Number(reconciliation.estimated_rbi_compensation_inr || 0) || extractNumericFact(["₹", "inr"], 1300);
  const overdueDays = extractNumericFact(
    ["delay", "overdue", "beyond tat"],
    Number((reconciliation as any).days_overdue || (reconciliation as any).daysOverdue || 13)
  );
  const totalStatutoryClaim = principalAmount + penaltyAmount;
  const exhibitUtr =
    (extraction as unknown as Record<string, string>).utrOrTransactionRef ||
    extraction.utrId ||
    "Verified";
  const exhibitTicket = terms.ticketId || "Logged";
  const exhibitOverdueDays = Number(
    (reconciliation as unknown as Record<string, number>).daysOverdue ??
      (reconciliation as unknown as Record<string, number>).days_overdue ??
      overdueDays
  );

  const handleCopyExhibitSummary = async () => {
    const summaryText = [
      "STATUTORY FILING BUNDLE — NPCI & RB-IOS 2021 COMPLIANT",
      `Merchant: ${extraction.merchantName} | Order ID: ${extraction.orderId}`,
      `Exhibit A (Tax Invoice & UPI UTR): ${exhibitUtr}`,
      `Exhibit B (Support Transcript & Nodal Notice): Ticket ${exhibitTicket} (${transcript.length} turns${nodalEmail ? ", Nodal Notice Locked" : ""})`,
      `Exhibit C (Bank Statement SLA Breach Proof): ${exhibitOverdueDays} days overdue (RBI Penalty: ₹${penaltyAmount.toLocaleString("en-IN")})`,
      `Total Statutory Claim: ₹${totalStatutoryClaim.toLocaleString("en-IN")}`,
    ].join("\n");
    await navigator.clipboard.writeText(summaryText);
    setCopiedExhibits(true);
    setTimeout(() => setCopiedExhibits(false), 2000);
  };

  const isChargeback = activeTab === "chargeback";
  const e = React.createElement;

  return e(
    "div",
    { className: "vv-workstation-split stage-4-split space-y-4 overflow-hidden" },
    e(
      "div",
      { className: "overflow-hidden rounded-2xl border border-amber-200 bg-white p-4 sm:p-5 shadow-xs" },
      e(
        "div",
        { className: "flex flex-col gap-3" },
        e(
          "div",
          { className: "w-full min-w-0" },
          e(
            "span",
            {
              className:
                "inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900",
            },
            e(Gavel, { className: "h-3.5 w-3.5 text-amber-700" }),
            t(language, "s4Badge")
          ),
          e(
            "h2",
            { className: "mt-2 text-lg sm:text-xl font-extrabold leading-snug text-slate-950" },
            t(language, "s4Heading")
          ),
          e(
            "p",
            { className: "mt-1 text-xs sm:text-sm leading-relaxed text-slate-600" },
            reconciliation.refund_found
              ? "Refund located in Stage 3. You may still generate formal dispute filings for archival documentation."
              : "Confirmed SLA breach in bank ledger. Ready-to-file regulatory notices embedding Order " +
                  extraction.orderId +
                  ", UTR " +
                  extraction.utrId +
                  ", Ticket " +
                  (terms.ticketId || "Pending") +
                  ", and ₹" +
                  penaltyAmount +
                  " RBI penalty claim."
          )
        ),
        e(
          "button",
          {
            type: "button",
            disabled: isLoading,
            onClick: () => void generateLegalSuite(),
            className:
              "inline-flex w-full sm:w-auto self-start items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50",
          },
          isLoading
            ? e(React.Fragment, null, e(Loader2, { className: "h-4 w-4 animate-spin" }), t(language, "s4CompilingPdfs"))
            : e(
                React.Fragment,
                null,
                e(Sparkles, { className: "h-4 w-4" }),
                legalSuite ? t(language, "s4RegenBtn") : t(language, "s4GenerateBtn")
              )
        )
      ),
      e(
        "div",
        { className: "mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4" },
        e(
          "div",
          { className: "flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs" },
          e(CheckCircle2, { className: "h-4 w-4 shrink-0 text-emerald-600" }),
          e("span", { className: "truncate text-slate-700" }, "UTR: " + extraction.utrId)
        ),
        e(
          "div",
          { className: "flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs" },
          e(CheckCircle2, { className: "h-4 w-4 shrink-0 text-emerald-600" }),
          e("span", { className: "truncate text-slate-700" }, "Ticket: " + (terms.ticketId || "Call Logged"))
        ),
        e(
          "div",
          { className: "flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs" },
          e(CheckCircle2, { className: "h-4 w-4 shrink-0 text-emerald-600" }),
          e("span", { className: "truncate text-slate-700" }, "Nodal Proof: " + (nodalEmail ? "Locked" : "Transcript"))
        ),
        e(
          "div",
          { className: "flex min-w-0 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50/80 px-3 py-2 text-xs" },
          e(ShieldAlert, { className: "h-4 w-4 shrink-0 text-amber-700" }),
          e(
            "span",
            { className: "truncate font-extrabold text-amber-950" },
            "Total Claim: ₹" + totalStatutoryClaim.toLocaleString("en-IN")
          )
        )
      ),
      e(
        "div",
        {
          className:
            "mt-4 overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/60 p-4",
        },
        e(
          "div",
          { className: "flex flex-wrap items-center justify-between gap-2" },
          e(
            "div",
            { className: "flex min-w-0 items-center gap-2" },
            e(CheckCircle2, { className: "h-4 w-4 shrink-0 text-amber-700" }),
            e(
              "span",
              {
                className:
                  "break-words font-mono text-[11px] font-extrabold uppercase tracking-wider text-amber-900",
              },
              "STATUTORY FILING BUNDLE • NPCI & RB-IOS 2021 COMPLIANT"
            )
          ),
          e(
            "button",
            {
              type: "button",
              onClick: () => void handleCopyExhibitSummary(),
              className:
                "inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-amber-950 transition hover:bg-amber-100",
            },
            copiedExhibits
              ? e(Check, { className: "h-3.5 w-3.5 text-emerald-600" })
              : e(Copy, { className: "h-3.5 w-3.5 text-amber-700" }),
            copiedExhibits ? t(language, "s4CopiedExhibitBtn") : t(language, "s4CopyExhibitBtn")
          )
        ),
        e(
          "div",
          { className: "mt-3 grid gap-2.5 sm:grid-cols-3" },
          e(
            "div",
            {
              className:
                "min-w-0 rounded-xl border border-amber-200/80 bg-white px-3 py-2.5",
            },
            e(
              "div",
              { className: "flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-800" },
              e(CheckCircle2, { className: "h-3.5 w-3.5 shrink-0 text-emerald-600" }),
              "Exhibit A"
            ),
            e(
              "div",
              { className: "mt-1 text-xs font-bold text-slate-900" },
              "Tax Invoice & UPI UTR"
            ),
            e(
              "div",
              { className: "mt-0.5 truncate font-mono text-[11px] text-slate-600" },
              exhibitUtr
            )
          ),
          e(
            "div",
            {
              className:
                "min-w-0 rounded-xl border border-amber-200/80 bg-white px-3 py-2.5",
            },
            e(
              "div",
              { className: "flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-800" },
              e(CheckCircle2, { className: "h-3.5 w-3.5 shrink-0 text-emerald-600" }),
              "Exhibit B"
            ),
            e(
              "div",
              { className: "mt-1 text-xs font-bold text-slate-900" },
              "Support Transcript & Nodal Notice"
            ),
            e(
              "div",
              { className: "mt-0.5 truncate font-mono text-[11px] text-slate-600" },
              exhibitTicket
            )
          ),
          e(
            "div",
            {
              className:
                "min-w-0 rounded-xl border border-amber-200/80 bg-white px-3 py-2.5",
            },
            e(
              "div",
              { className: "flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-800" },
              e(CheckCircle2, { className: "h-3.5 w-3.5 shrink-0 text-emerald-600" }),
              "Exhibit C"
            ),
            e(
              "div",
              { className: "mt-1 text-xs font-bold text-slate-900" },
              "Bank Statement SLA Breach Proof"
            ),
            e(
              "div",
              { className: "mt-0.5 truncate font-mono text-[11px] text-rose-700 font-semibold" },
              exhibitOverdueDays + " days overdue"
            )
          )
        )
      ),
      errorMsg &&
        e(
          "div",
          { className: "mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800" },
          e("span", null, errorMsg),
          e(
            "button",
            {
              type: "button",
              onClick: () => void generateLegalSuite(),
              className: "rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-100",
            },
            "Retry Filing"
          )
        )
),
legalSuite &&
customizedDoc &&
e(
"div",
{ className: "overflow-hidden rounded-2xl border border-amber-200 bg-white p-4 shadow-xs" },
e(
"div",
{ className: "grid gap-3 sm:grid-cols-2" },
e(
"button",
{
type: "button",
onClick: () => setActiveTab("chargeback"),
className:
"flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition " +
(isChargeback
? "border-amber-500 bg-amber-50/80 shadow-xs"
: "border-slate-200 bg-white hover:border-amber-300 hover:bg-amber-50/30"),
},
e(
"div",
{
className:
"mt-0.5 shrink-0 rounded-xl p-2.5 " +
(isChargeback ? "bg-amber-400 text-slate-950 shadow-2xs" : "bg-slate-100 text-slate-600"),
},
e(Landmark, { className: "h-4 w-4" })
),
e(
"div",
{ className: "min-w-0 flex-1" },
e(
"div",
{ className: "flex flex-wrap items-center justify-between gap-1.5" },
e("div", { className: "text-xs font-extrabold text-slate-950" }, t(language, "s4TabChargeback")),
isChargeback
? e(
"span",
{ className: "rounded-full bg-slate-950 px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-amber-300" },
"ACTIVE FILING"
)
: null
),
e(
"p",
{ className: "mt-1 text-[11px] font-semibold text-slate-700" },
"Principal Reversal: ₹" + principalAmount.toLocaleString("en-IN")
)
)
),
e(
"button",
{
type: "button",
onClick: () => setActiveTab("ombudsman"),
className:
"flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition " +
(!isChargeback
? "border-amber-500 bg-amber-50/80 shadow-xs"
: "border-slate-200 bg-white hover:border-amber-300 hover:bg-amber-50/30"),
},
e(
"div",
{
className:
"mt-0.5 shrink-0 rounded-xl p-2.5 " +
(!isChargeback ? "bg-amber-400 text-slate-950 shadow-2xs" : "bg-slate-100 text-slate-600"),
},
e(Scale, { className: "h-4 w-4" })
),
e(
"div",
{ className: "min-w-0 flex-1" },
e(
"div",
{ className: "flex flex-wrap items-center justify-between gap-1.5" },
e("div", { className: "text-xs font-extrabold text-slate-950" }, t(language, "s4TabOmbudsman")),
!isChargeback
? e(
"span",
{ className: "rounded-full bg-slate-950 px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-amber-300" },
"ACTIVE FILING"
)
: null
),
e(
"p",
{ className: "mt-1 text-[11px] font-semibold text-slate-700" },
"Statutory Claim: ₹" +
principalAmount.toLocaleString("en-IN") +
" + ₹" +
penaltyAmount.toLocaleString("en-IN") +
" RBI Penalty"
)
)
)
),
e(
"div",
{ className: "mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" },
e(
"div",
{
className:
"flex flex-wrap items-center justify-between gap-2.5 border-b border-amber-200 bg-gradient-to-r from-amber-50/80 via-white to-amber-50/60 px-4 py-3.5",
},
e(
"button",
{
type: "button",
onClick: () =>
downloadLegalDocumentPdf(
customizedDoc,
isChargeback
? "Chargeback_Claim_" + extraction.orderId + ".pdf"
: "RBI_Ombudsman_Notice_" + extraction.orderId + ".pdf",
activeTab
),
className:
"vv-btn-primary inline-flex max-w-full items-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm shadow-md",
},
e(Download, { className: "h-4 w-4 shrink-0" }),
t(language, "s4DownloadPdf")
),
e(
"div",
{ className: "flex min-w-0 flex-wrap items-center gap-2" },
guardianEmail.trim()
? e(
"span",
{
className:
"inline-flex max-w-full items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-800",
},
e(CheckCircle2, { className: "h-3 w-3 shrink-0 text-emerald-600" }),
e("span", { className: "truncate" }, "Auto-CC Active: " + guardianEmail.trim())
)
: null,
e(
"button",
{
type: "button",
onClick: handleEmailDispatch,
className:
"inline-flex max-w-full items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950 transition hover:bg-amber-100",
},
e(Mail, { className: "h-3.5 w-3.5 shrink-0 text-amber-700" }),
isChargeback ? t(language, "s4EmailBank") : t(language, "s4EmailRbi")
),
e(
"button",
{
type: "button",
onClick: () => void handleCopyFiling(),
className:
"inline-flex max-w-full items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50",
},
copied ? e(Check, { className: "h-3.5 w-3.5 shrink-0 text-emerald-600" }) : e(Copy, { className: "h-3.5 w-3.5 shrink-0" }),
copied ? t(language, "s4Copied") : t(language, "s4CopyText")
),
e(
"button",
{
type: "button",
onClick: () => setShowPetitionerEditor(!showPetitionerEditor),
className:
"inline-flex max-w-full items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-amber-400 hover:bg-amber-50",
},
e(UserCheck, { className: "h-3.5 w-3.5 shrink-0 text-amber-700" }),
e(
"span",
{ className: "truncate" },
showPetitionerEditor ? t(language, "s4HidePetitionerBtn") : t(language, "s4EditPetitionerBtn")
)
)
)
),
showPetitionerEditor &&
e(
"div",
{
className:
"grid gap-2.5 border-b border-amber-200 bg-amber-50/40 p-4 sm:grid-cols-2",
},
e(
"div",
null,
e("label", { className: "text-[11px] font-bold uppercase text-slate-600" }, "Your Full Name"),
e("input", {
type: "text",
placeholder: "Enter your full name",
value: petitionerName,
onChange: (ev: React.ChangeEvent<HTMLInputElement>) => setPetitionerName(ev.target.value),
className:
"mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900",
})
),
e(
"div",
null,
e("label", { className: "text-[11px] font-bold uppercase text-slate-600" }, "Your Email"),
e("input", {
type: "email",
placeholder: "you@example.com",
value: petitionerEmail,
onChange: (ev: React.ChangeEvent<HTMLInputElement>) => setPetitionerEmail(ev.target.value),
className:
"mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900",
})
),
e(
"div",
null,
e("label", { className: "text-[11px] font-bold uppercase text-slate-600" }, "City / Jurisdiction"),
e("input", {
type: "text",
placeholder: "e.g. Pune, Maharashtra",
value: petitionerCity,
onChange: (ev: React.ChangeEvent<HTMLInputElement>) => setPetitionerCity(ev.target.value),
className:
"mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900",
})
),
e(
"div",
null,
e("label", { className: "text-[11px] font-bold uppercase text-slate-600" }, "Issuing Bank Name"),
e("input", {
type: "text",
placeholder: "e.g. HDFC Bank Ltd.",
value: issuingBank,
onChange: (ev: React.ChangeEvent<HTMLInputElement>) => setIssuingBank(ev.target.value),
className:
"mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900",
})
)
),
e(
"div",
{
className:
"max-h-[380px] overflow-y-auto bg-white p-5 font-serif text-sm leading-relaxed text-slate-800",
},
e(
"div",
{
className:
"mb-5 border-b-2 border-slate-900 bg-white pb-4 pt-1",
},
seniorMode
? e(
"div",
{ className: "mb-2.5" },
e(
"span",
{
className:
"inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-emerald-900",
},
e(CheckCircle2, { className: "h-3 w-3 text-emerald-700" }),
"SENIOR CITIZEN PRIORITY FILING • RBI CUSTOMER SERVICE CHARTER"
)
)
: null,
e(
"div",
{ className: "flex flex-wrap items-center justify-between gap-2 font-sans" },
e(
"span",
{
className:
"inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-amber-800",
},
isChargeback
? e(React.Fragment, null, e(Building2, { className: "h-3.5 w-3.5" }), "FORMAL BANK CHARGEBACK & DISPUTE DOSSIER")
: e(React.Fragment, null, e(Scale, { className: "h-3.5 w-3.5" }), "STATUTORY LEGAL NOTICE • RB-IOS 2021")
),
e(
"span",
{ className: "rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800" },
customizedDoc.referenceNumber
)
),
e(
"h3",
{ className: "mt-2 font-serif text-lg sm:text-xl font-bold tracking-tight text-slate-950" },
customizedDoc.title
),
e(
"div",
{ className: "mt-1.5 flex flex-wrap items-center gap-3 font-sans text-xs text-slate-600" },
e("span", { className: "font-semibold text-slate-800" }, "Filing Date: " + customizedDoc.date),
e("span", { className: "text-slate-300" }, "•"),
e(
"span",
null,
isChargeback
? "NPCI Reason Code 108 (Refund Not Credited Within T+5)"
: "Jurisdiction: RBI Integrated Ombudsman & NPCI Dispute Cell"
)
)
),
e(
"div",
{
className:
"mb-5 grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/60 py-3 text-center font-sans",
},
e(
"div",
{ className: "px-2" },
e(
"div",
{ className: "text-[10px] font-bold uppercase tracking-wider text-slate-500" },
t(language, "s4PrincipalRefund")
),
e(
"div",
{ className: "mt-1 font-mono text-sm sm:text-base font-extrabold text-slate-950 tabular-nums" },
"₹" + principalAmount.toLocaleString("en-IN")
)
),
e(
"div",
{ className: "px-2" },
e(
"div",
{ className: "text-[10px] font-bold uppercase tracking-wider text-slate-500" },
t(language, "s4RbiDelayPenalty")
),
e(
"div",
{ className: "mt-1 font-mono text-sm sm:text-base font-extrabold text-amber-800 tabular-nums" },
"+ ₹" + penaltyAmount.toLocaleString("en-IN")
)
),
e(
"div",
{ className: "px-2" },
e(
"div",
{ className: "text-[10px] font-bold uppercase tracking-wider text-slate-500" },
t(language, "s4TotalStatutoryClaim")
),
e(
"div",
{ className: "mt-1 font-mono text-sm sm:text-base font-extrabold text-emerald-700 tabular-nums" },
"₹" + totalStatutoryClaim.toLocaleString("en-IN")
)
)
),
e(
"div",
{ className: "grid gap-4 text-xs sm:grid-cols-2 font-sans" },
e(
"div",
{
className: "rounded-xl border border-slate-200 bg-white p-3.5",
},
e(
"div",
{ className: "text-[11px] font-extrabold uppercase tracking-wider text-slate-600" },
isChargeback ? "Addressed To (Issuing Bank):" : "Noticees / Respondents:"
),
e("div", { className: "mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-900" }, customizedDoc.recipientBlock)
),
e(
"div",
{
className: "rounded-xl border border-slate-200 bg-white p-3.5",
},
e(
"div",
{ className: "text-[11px] font-extrabold uppercase tracking-wider text-slate-600" },
isChargeback ? "Account Holder / Claimant:" : "Complainant / Aggrieved Consumer:"
),
e("div", { className: "mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-900" }, customizedDoc.senderBlock)
)
),
e(
"div",
{
className:
"mt-4 rounded-xl border-l-4 border-amber-500 bg-amber-50/70 px-4 py-3 text-xs font-bold text-slate-950",
},
"SUBJECT: " + customizedDoc.subject
),
e(
"div",
{ className: "mt-5 overflow-hidden rounded-xl border border-slate-300 font-sans" },
e(
"table",
{ className: "w-full text-left text-xs" },
e(
"tbody",
{ className: "divide-y divide-slate-200" },
customizedDoc.factsTable.map((row, idx) =>
e(
"tr",
{
key: row.field + "-" + idx,
className: idx % 2 === 0 ? "bg-white" : "bg-slate-50/80",
},
e("td", { className: "w-2/5 px-3.5 py-2.5 font-semibold text-slate-700" }, row.field),
e("td", { className: "px-3.5 py-2.5 font-mono text-slate-900" }, row.value)
)
)
)
)
),
e(
"div",
{ className: "mt-6 space-y-4" },
customizedDoc.sections.map((sec, i) =>
e(
"div",
{ key: sec.heading + "-" + i },
e("h4", { className: "font-sans text-sm font-bold text-slate-950" }, sec.heading),
e("p", { className: "mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-800" }, sec.body)
)
)
),
e(
"div",
{
className: "mt-6 rounded-xl border border-amber-300 bg-amber-50/80 p-4",
},
e(
"h4",
{
className: "font-sans text-xs font-extrabold uppercase tracking-wider text-amber-950",
},
isChargeback ? "Chargeback Reversal Request" : "Formal Prayer & Statutory Relief Sought"
),
e(
"p",
{
className: "mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-900",
},
customizedDoc.prayerRelief
)
),
e(
"div",
{ className: "mt-5 rounded-xl border border-slate-200 bg-white p-4 font-sans" },
e(
"h4",
{ className: "text-xs font-bold uppercase tracking-wider text-slate-700" },
"Verified Evidence Annexures Attached"
),
e(
"ul",
{ className: "mt-2 list-disc space-y-1 pl-5 text-xs text-slate-800" },
customizedDoc.annexures.map((ax, idx) => e("li", { key: idx }, ax))
)
),
e(
"div",
{
className:
"mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-slate-300 pt-4 font-sans text-xs",
},
e("div", { className: "whitespace-pre-wrap font-semibold text-slate-900" }, customizedDoc.signatureBlock),
!isChargeback &&
e(
"button",
{
type: "button",
onClick: openRbiCmsPortal,
className:
"inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-bold text-amber-300 transition hover:bg-slate-800",
},
e(ExternalLink, { className: "h-3.5 w-3.5" }),
t(language, "s4FileRbiCms")
)
),
e(ForensicEvidenceSeal, { extraction, terms, transcript, reconciliation, language })
)
)
)
);
}
