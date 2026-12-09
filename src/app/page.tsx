"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Check,
  FileSearch,
  Gavel,
  Globe,
  Landmark,
  PhoneCall,
  RotateCcw,
  Scale,
  SearchCheck,
  ShieldCheck,
} from "lucide-react";
import { Stage1Invoice } from "@/components/Stage1Invoice";
import { Stage2Negotiator } from "@/components/Stage2Negotiator";
import { Stage3Reconciliation } from "@/components/Stage3Reconciliation";
import { Stage4LegalDocs } from "@/components/Stage4LegalDocs";
import type {
  GeminiReasoningLog,
  GeneratedLegalSuite,
  InvoiceExtraction,
  NegotiationTerms,
  NodalOfficerEmail,
  StatementReconciliation,
  TranscriptMessage,
} from "@/types/vakeel";

export type SupportedLang = "en" | "hi" | "mr" | "ta";

const LANG_OPTIONS: Array<{ code: SupportedLang; native: string }> = [
  { code: "en", native: "EN" },
  { code: "hi", native: "हिन्दी" },
  { code: "mr", native: "मराठी" },
  { code: "ta", native: "தமிழ்" },
];

const INITIAL_TERMS: NegotiationTerms = {
  ticketId: null,
  confirmedRefundAmountInr: null,
  slaDays: null,
  agentName: null,
  escalationLevel: "L1 Support",
  negotiationStatus: "IN_PROGRESS",
};

const PIPELINE = [
  {
    num: "01",
    title: "Multimodal Invoice Forensics",
    detail: "Gemini extracts UTR, order IDs, disputed INR amounts, and regulatory applicability.",
  },
  {
    num: "02",
    title: "Autonomous Support Call Arena",
    detail: "Live negotiation, IVR navigation, ticket capture, and nodal escalation.",
  },
  {
    num: "03",
    title: "Forensic Bank Statement Audit",
    detail: "UTR and statement-line reconciliation with RBI compensation assessment.",
  },
  {
    num: "04",
    title: "RBI Ombudsman & Chargeback Filing",
    detail: "Evidence-ready bank chargeback and RBI Ombudsman document suite.",
  },
] as const;

export default function VakeelVoiceDashboard() {
  const [showWorkspace, setShowWorkspace] = useState(false);
  const [language, setLanguage] = useState<SupportedLang>("en");
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4>(1);
  const [isBusy, setIsBusy] = useState(false);

  const [extraction, setExtraction] = useState<InvoiceExtraction | null>(null);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [terms, setTerms] = useState<NegotiationTerms>(INITIAL_TERMS);
  const [nodalEmail, setNodalEmail] = useState<NodalOfficerEmail | null>(null);
  const [reconciliation, setReconciliation] =
    useState<StatementReconciliation | null>(null);
  const [legalSuite, setLegalSuite] = useState<GeneratedLegalSuite | null>(null);
  const [logs, setLogs] = useState<GeminiReasoningLog[]>([]);

  const appendLog = (log: GeminiReasoningLog) => {
    setLogs((prev) => [log, ...prev]);
  };

  const resetCase = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setActiveStage(1);
    setExtraction(null);
    setTranscript([]);
    setTerms(INITIAL_TERMS);
    setNodalEmail(null);
    setReconciliation(null);
    setLegalSuite(null);
    setLogs([]);
  };

  const stages = [
    {
      num: 1 as const,
      label: "Invoice Extractor",
      sub: "Multimodal Forensics",
      icon: FileSearch,
      unlocked: true,
      completed: Boolean(extraction),
    },
    {
      num: 2 as const,
      label: "Support Call Arena",
      sub: "Live Negotiation",
      icon: PhoneCall,
      unlocked: Boolean(extraction),
      completed: Boolean(nodalEmail || terms.ticketId),
    },
    {
      num: 3 as const,
      label: "Statement Audit",
      sub: "Refund Reconciliation",
      icon: SearchCheck,
      unlocked: Boolean(extraction),
      completed: Boolean(reconciliation),
    },
    {
      num: 4 as const,
      label: "Chargeback & RBI",
      sub: "Legal Escalation",
      icon: Gavel,
      unlocked: Boolean(extraction && reconciliation),
      completed: Boolean(legalSuite),
    },
  ];

  if (!showWorkspace) {
    return (
      <main className="vv-cover">
        <nav className="vv-cover-nav" aria-label="VakeelVoice">
          <button
            type="button"
            className="vv-brand-button"
            onClick={() => setShowWorkspace(false)}
            aria-label="VakeelVoice cover"
          >
            <span className="vv-brand-mark"><Scale /></span>
            <span className="vv-brand-name">Vakeel<span>Voice</span></span>
          </button>
          <div className="vv-compliance-pills">
            <span><ShieldCheck /> RBI TAT & ₹100/Day Mandate</span>
            <span><Landmark /> NPCI & RB-IOS 2021</span>
          </div>
        </nav>

        <section className="vv-cover-hero">
          <div className="vv-cover-kicker">
            <span>INDIA</span>
            <span>Consumer Refund & RBI Escalation Engine</span>
          </div>
          <h1>India&apos;s Autonomous Consumer Refund &amp; RBI Ombudsman Escalation Engine</h1>
          <p className="vv-cover-lede">
            Evidence-led dispute negotiation across invoice forensics, support calls,
            bank statement audits, chargeback filing, and RBI escalation.
          </p>
          <div className="vv-framework-row" aria-label="Applicable statutory frameworks">
            <span>RBI TAT &amp; ₹100/Day Compensation Mandate</span>
            <span>Consumer Protection (E-Commerce) Rules, 2020</span>
            <span>NPCI &amp; RB-IOS 2021</span>
          </div>
          <button
            type="button"
            className="vv-primary-cta"
            onClick={() => setShowWorkspace(true)}
          >
            Start Live Dispute Case
            <ArrowRight />
          </button>
        </section>

        <section className="vv-pipeline-preview" aria-label="VakeelVoice four-stage pipeline">
          {PIPELINE.map((item) => (
            <article key={item.num} className="vv-pipeline-card">
              <span className="vv-pipeline-number">{item.num}</span>
              <h2>{item.title}</h2>
              <p>{item.detail}</p>
            </article>
          ))}
        </section>
      </main>
    );
  }

  return (
    <div className="vv-app-canvas">
      <div className="vv-desktop-window">
        <header className="vv-window-titlebar">
          <button
            type="button"
            className="vv-brand-button"
            onClick={() => setShowWorkspace(false)}
            aria-label="Return to VakeelVoice cover"
          >
            <span className="vv-brand-mark"><Scale /></span>
            <span className="vv-brand-name">Vakeel<span>Voice</span></span>
          </button>

          <div className="vv-titlebar-actions">
            <div className="vv-compliance-pills">
              <span><ShieldCheck /> RBI TAT & ₹100/Day Mandate</span>
              <span><Landmark /> NPCI & RB-IOS 2021</span>
            </div>

            <div className="vv-language-switcher" aria-label="Language">
              <Globe />
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={language === opt.code ? "active" : ""}
                >
                  {opt.native}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                resetCase();
                setShowWorkspace(true);
              }}
              className="vv-new-dispute"
            >
              <RotateCcw />
              New Dispute
            </button>
          </div>
        </header>

        <main className="vv-window-body">
          <nav className="vv-stepper-fluid" aria-label="Dispute stages">
            {stages.map((st) => {
              const Icon = st.icon;
              const isActive = activeStage === st.num;
              return (
                <button
                  key={st.num}
                  type="button"
                  disabled={!st.unlocked}
                  onClick={() => st.unlocked && setActiveStage(st.num)}
                  className={
                    isActive
                      ? "vv-stage-active"
                      : st.unlocked
                        ? "vv-stage-card"
                        : "vv-stage-card vv-stage-locked"
                  }
                >
                  <span className={st.completed ? "vv-stage-icon completed" : "vv-stage-icon"}>
                    {st.completed ? <Check /> : <Icon />}
                  </span>
                  <span className="vv-stage-copy">
                    <span className="vv-stage-label">{st.num}. {st.label}</span>
                    <span className="vv-stage-status">
                      {st.completed
                        ? "Completed"
                        : isActive
                          ? "Active"
                          : st.unlocked
                            ? "Ready"
                            : "Locked"}
                    </span>
                  </span>
                  <span className="vv-stage-sub">{st.sub}</span>
                </button>
              );
            })}
          </nav>

          <section className="vv-stage-host">
            {activeStage === 1 ? (
              <Stage1Invoice
                extraction={extraction}
                onExtracted={(data, log) => {
                  setExtraction(data);
                  appendLog(log);
                }}
                onUpdateExtraction={setExtraction}
                onErrorLog={appendLog}
                onProceedStage2={() => setActiveStage(2)}
                setGlobalBusy={setIsBusy}
              />
            ) : null}
            {activeStage === 2 && extraction ? (
              <Stage2Negotiator
                extraction={extraction}
                language={language}
                transcript={transcript}
                setTranscript={setTranscript}
                terms={terms}
                setTerms={setTerms}
                nodalEmail={nodalEmail}
                onNodalEmailDrafted={(email, log) => {
                  setNodalEmail(email);
                  appendLog(log);
                }}
                onLog={appendLog}
                onProceedStage3={() => setActiveStage(3)}
                setGlobalBusy={setIsBusy}
              />
            ) : null}
            {activeStage === 3 && extraction ? (
              <Stage3Reconciliation
                extraction={extraction}
                terms={terms}
                reconciliation={reconciliation}
                onReconciled={(data, log) => {
                  setReconciliation(data);
                  appendLog(log);
                }}
                onErrorLog={appendLog}
                onProceedStage4={() => setActiveStage(4)}
                setGlobalBusy={setIsBusy}
              />
            ) : null}
            {activeStage === 4 && extraction && reconciliation ? (
              <Stage4LegalDocs
                extraction={extraction}
                terms={terms}
                transcript={transcript}
                nodalEmail={nodalEmail}
                reconciliation={reconciliation}
                legalSuite={legalSuite}
                onGenerated={(suite, log) => {
                  setLegalSuite(suite);
                  appendLog(log);
                }}
                onErrorLog={appendLog}
                setGlobalBusy={setIsBusy}
              />
            ) : null}
          </section>
        </main>
      </div>
    </div>
  );
}
