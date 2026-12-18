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
  Plus,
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
  ["01", "Invoice Forensics"],
  ["02", "Voice Arena"],
  ["03", "Ledger Audit"],
  ["04", "Ombudsman Filing"],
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
      label: "Invoice Forensics",
      sub: "Evidence extraction",
      icon: FileSearch,
      unlocked: true,
      completed: Boolean(extraction),
    },
    {
      num: 2 as const,
      label: "Voice Arena",
      sub: "Support negotiation",
      icon: PhoneCall,
      unlocked: Boolean(extraction),
      completed: Boolean(nodalEmail || terms.ticketId),
    },
    {
      num: 3 as const,
      label: "Ledger Audit",
      sub: "Bank reconciliation",
      icon: SearchCheck,
      unlocked: Boolean(extraction),
      completed: Boolean(reconciliation),
    },
    {
      num: 4 as const,
      label: "Ombudsman Filing",
      sub: "Legal escalation",
      icon: Gavel,
      unlocked: Boolean(extraction && reconciliation),
      completed: Boolean(legalSuite),
    },
  ];

  if (!showWorkspace) {
    return (
      <main className="vv-cover-page">
        <nav className="vv-cover-nav" aria-label="VakeelVoice">
          <button
            type="button"
            className="vv-logo"
            onClick={() => setShowWorkspace(false)}
            aria-label="VakeelVoice cover"
          >
            <span className="vv-logo-mark"><Scale /></span>
            <span>VakeelVoice</span>
          </button>

          <div className="vv-cover-pills" aria-label="Statutory frameworks">
            <span><ShieldCheck /> RBI TAT Mandate</span>
            <span><Landmark /> RB-IOS 2021</span>
            <span>Consumer Rules 2020</span>
          </div>

          <button
            type="button"
            className="vv-obsidian-button"
            onClick={() => setShowWorkspace(true)}
          >
            Launch Workstation
          </button>
        </nav>

        <section className="vv-cover-hero">
          <div className="vv-cover-copy">
            <p className="vv-editorial-kicker">Consumer enforcement / India</p>
            <h1>Autonomous consumer refund enforcement &amp; RBI Ombudsman filing.</h1>
            <p className="vv-cover-lede">
              Evidence-led dispute negotiation for RBI TAT, nodal escalation,
              bank reconciliation, and statutory chargeback filing.
            </p>
            <button
              type="button"
              className="vv-obsidian-button vv-cover-cta"
              onClick={() => setShowWorkspace(true)}
            >
              Start Live Dispute <ArrowRight />
            </button>
          </div>

          <div className="vv-finance-stage" aria-label="Statutory finance timeline preview">
            <div className="vv-isometric-stack">
              <article className="vv-chart-card">
                <div className="vv-card-heading">
                  <div>
                    <span className="vv-card-eyebrow">RBI TAT</span>
                    <h2>T+5 settlement deadline</h2>
                  </div>
                  <span className="vv-status-key"><i /> ₹100/day</span>
                </div>
                <svg
                  className="vv-tat-chart"
                  viewBox="0 0 520 210"
                  role="img"
                  aria-label="Statutory timeline from Day 0 through T+5, Day 15 nodal escalation, and Day 30 RBI Ombudsman"
                >
                  <g stroke="#E5E7EB" strokeWidth="1" strokeDasharray="4 5">
                    <line x1="42" y1="32" x2="496" y2="32" />
                    <line x1="42" y1="78" x2="496" y2="78" />
                    <line x1="42" y1="124" x2="496" y2="124" />
                    <line x1="42" y1="170" x2="496" y2="170" />
                  </g>
                  <path d="M42 170 L156 170 L156 124 L282 124 L282 78 L496 78 L496 170 Z" fill="#2563EB" fillOpacity="0.06" />
                  <polyline points="42,170 156,170 156,124 282,124 282,78 496,78" fill="none" stroke="#2563EB" strokeWidth="3" strokeLinejoin="round" />
                  <polyline points="42,170 156,170 282,124 496,78" fill="none" stroke="#D97706" strokeWidth="2" strokeDasharray="7 6" />
                  {[["42","170","Day 0"],["156","170","T+5"],["282","124","Day 15"],["496","78","Day 30"]].map(([cx,cy,label]) => (
                    <g key={label}>
                      <circle cx={cx} cy={cy} r="5" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2" />
                      <text x={cx} y="194" textAnchor="middle" className="vv-chart-axis">{label}</text>
                    </g>
                  ))}
                </svg>
              </article>

              <article className="vv-ledger-card">
                <div className="vv-ledger-head">
                  <span>UTR REF</span>
                  <span>DEBIT (₹)</span>
                  <span>TAT STATUS</span>
                  <span>PENALTY</span>
                </div>
                <div className="vv-ledger-row">
                  <span>T+5 Failed Auto-Reversal</span>
                  <span>—</span>
                  <span className="vv-ledger-alert">BREACH</span>
                  <span>₹100/Day Active</span>
                </div>
              </article>

              <div className="vv-pipeline-strip" aria-label="Four-stage pipeline">
                {PIPELINE.map(([num, label]) => (
                  <div key={num}>
                    <span>{num}</span>
                    <strong>{label}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <div className="vv-app-canvas">
      <div className="vv-desktop-window">
        <header className="vv-workstation-header">
          <button
            type="button"
            className="vv-logo"
            onClick={() => setShowWorkspace(false)}
            aria-label="Return to VakeelVoice cover"
          >
            <span className="vv-logo-mark"><Scale /></span>
            <span>VakeelVoice</span>
          </button>

          <div className="vv-header-actions">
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
              className="vv-obsidian-button vv-new-dispute"
            >
              <Plus />
              New Dispute
            </button>
          </div>
        </header>

        <main className="vv-workstation-main">
          <nav className="vv-stage-rail" aria-label="Dispute stages">
            {stages.map((st) => {
              const Icon = st.icon;
              const isActive = activeStage === st.num;
              return (
                <button
                  key={st.num}
                  type="button"
                  disabled={!st.unlocked}
                  onClick={() => st.unlocked && setActiveStage(st.num)}
                  className={isActive ? "active" : ""}
                >
                  <span className={st.completed ? "stage-icon complete" : "stage-icon"}>
                    {st.completed ? <Check /> : <Icon />}
                  </span>
                  <span className="stage-text">
                    <strong>{st.num}. {st.label}</strong>
                    <small>
                      {st.completed
                        ? "Completed"
                        : isActive
                          ? "Active"
                          : st.unlocked
                            ? "Ready"
                            : "Locked"}
                    </small>
                  </span>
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
