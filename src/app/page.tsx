"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CreditCard,
  FileSearch,
  Gavel,
  Globe,
  Lock,
  LogOut,
  PhoneCall,
  Plane,
  Plus,
  Scale,
  SearchCheck,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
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

interface GoogleUserProfile {
  name: string;
  email: string;
  initials: string;
}

export default function VakeelVoiceDashboard() {
  const [user, setUser] = useState<GoogleUserProfile | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [language, setLanguage] = useState<SupportedLang>("en");
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4>(1);
  const [, setIsBusy] = useState(false);

  const [extraction, setExtraction] = useState<InvoiceExtraction | null>(null);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [terms, setTerms] = useState<NegotiationTerms>(INITIAL_TERMS);
  const [nodalEmail, setNodalEmail] = useState<NodalOfficerEmail | null>(null);
  const [reconciliation, setReconciliation] =
    useState<StatementReconciliation | null>(null);
  const [legalSuite, setLegalSuite] = useState<GeneratedLegalSuite | null>(null);
  const [, setLogs] = useState<GeminiReasoningLog[]>([]);

    useEffect(() => {
    try {
      const saved = localStorage.getItem("vakeel_case_v1");
      if (saved) {
        const d = JSON.parse(saved);
        if (d.extraction) setExtraction(d.extraction);
        if (d.transcript) setTranscript(d.transcript);
        if (d.terms) setTerms(d.terms);
        if (d.nodalEmail) setNodalEmail(d.nodalEmail);
        if (d.reconciliation) setReconciliation(d.reconciliation);
        if (d.legalSuite) setLegalSuite(d.legalSuite);
        if (d.activeStage) setActiveStage(d.activeStage);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "vakeel_case_v1",
        JSON.stringify({
          activeStage,
          extraction,
          transcript,
          terms,
          nodalEmail,
          reconciliation,
          legalSuite,
        })
      );
    } catch {}
  }, [activeStage, extraction, transcript, terms, nodalEmail, reconciliation, legalSuite]);

  const appendLog = (log: GeminiReasoningLog) => {
    setLogs((prev) => [log, ...prev]);
  };

    useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId || typeof window === "undefined") return;
    const script = document.createElement("script");
    script.src = "https://google.com";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const g = (window as unknown as { google?: { accounts?: { id?: { initialize: (cfg: unknown) => void; prompt: () => void } } } }).google;
      g?.accounts?.id?.initialize({
        client_id: clientId,
        callback: (response: { credential?: string }) => {
          if (!response.credential) return;
          try {
            const payload = JSON.parse(atob(response.credential.split(".")[1]));
            const fullName = payload.name || "Verified User";
            const parts = fullName.trim().split(/\s+/);
            const initials = (parts[0]?.[0] || "U") + (parts[1]?.[0] || "");
            setUser({
              name: fullName,
              email: payload.email || "",
              initials: initials.toUpperCase(),
            });
          } catch {}
        },
      });
    };
    document.body.appendChild(script);
  }, []);

  const handleGoogleSignIn = () => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    const g = (window as unknown as { google?: { accounts?: { id?: { prompt: () => void } } } }).google;
    if (clientId && g?.accounts?.id) {
      g.accounts.id.prompt();
      return;
    }
    setIsSigningIn(true);
    setTimeout(() => {
      setUser({ name: "Aarav Kulkarni", email: "aarav.kulkarni@gmail.com", initials: "AK" });
      setIsSigningIn(false);
    }, 300);
  };

  const resetCase = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    try { localStorage.removeItem("vakeel_case_v1"); } catch {} setActiveStage(1);
    setExtraction(null);
    setTranscript([]);
    setTerms(INITIAL_TERMS);
    setNodalEmail(null);
    setReconciliation(null);
    setLegalSuite(null);
    setLogs([]);
  };

  const googleSvg = React.createElement(
    "svg",
    { className: "h-4 w-4 shrink-0", viewBox: "0 0 24 24", "aria-hidden": "true" },
    React.createElement("path", {
      fill: "#4285F4",
      d: "M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z",
    }),
    React.createElement("path", {
      fill: "#34A853",
      d: "M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z",
    }),
    React.createElement("path", {
      fill: "#FBBC05",
      d: "M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z",
    }),
    React.createElement("path", {
      fill: "#EA4335",
      d: "M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z",
    })
  );

  // === DENSE, ZERO-GAP FINTECH MOBILE COVER PAGE ===
  if (!user) {
    const timeline = [
      {
        step: "01",
        icon: FileSearch,
        title: "Receipt & UPI Forensics",
        desc: "Extracts UTR, GSTIN & maps RBI TAT rules instantly.",
      },
      {
        step: "02",
        icon: PhoneCall,
        title: "Autonomous AI Voice Call",
        desc: "Counters store-credit stalls & locks Ticket IDs.",
      },
      {
        step: "03",
        icon: Gavel,
        title: "Statement Audit & Ombudsman PDFs",
        desc: "Proves SLA breach, adds ₹100/day penalty & files RB-IOS notice.",
      },
    ];

    const rails = [
      { icon: CreditCard, label: "UPI & Cards" },
      { icon: Plane, label: "Airlines" },
      { icon: ShoppingBag, label: "E-Commerce" },
      { icon: Building2, label: "Banks" },
    ];

    const waveHeights = ["h-2.5", "h-5", "h-3.5", "h-7", "h-4", "h-8", "h-3.5", "h-6", "h-4", "h-7", "h-3.5", "h-5", "h-2.5"];

    return React.createElement(
      "div",
      { className: "vv-mobile-frame bg-white" },
      // Top Golden-Yellow Hero Banner
      React.createElement(
        "div",
        { className: "relative shrink-0 overflow-hidden rounded-b-3xl bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 px-5 pt-4 pb-5 text-slate-950 shadow-sm" },
        React.createElement("div", { className: "pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-white/30 blur-xl" }),

        // Brand Bar
        React.createElement(
          "div",
          { className: "relative flex items-center justify-between" },
          React.createElement(
            "div",
            { className: "flex items-center gap-2.5" },
            React.createElement(
              "div",
              { className: "flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-950 text-amber-400 shadow-md" },
              React.createElement(Scale, { className: "h-5 w-5 stroke-[2.3]" })
            ),
            React.createElement(
              "div",
              null,
              React.createElement("div", { className: "text-base font-extrabold leading-none text-slate-950" }, "VakeelVoice"),
              React.createElement("div", { className: "mt-1 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-900/80" }, "CONSUMER LEGAL & FINTECH")
            )
          ),
          React.createElement(
            "span",
            { className: "inline-flex items-center gap-1 rounded-full bg-slate-950 px-2.5 py-1 text-[10px] font-bold text-amber-300 shadow-xs" },
            React.createElement(ShieldCheck, { className: "h-3 w-3" }),
            "RB-IOS 2021"
          )
        ),

        // Interactive Settlement Showcase Card
        React.createElement(
          "div",
          { className: "relative mt-3.5 rounded-2xl border border-white/80 bg-white/95 p-3.5 shadow-lg" },
          React.createElement(
            "div",
            { className: "flex items-center justify-between" },
            React.createElement(
              "div",
              null,
              React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-slate-400" }, "REFUND + PENALTY ENFORCED"),
              React.createElement(
                "div",
                { className: "mt-0.5 flex items-baseline gap-2" },
                React.createElement("span", { className: "text-2xl font-black tracking-tight text-slate-950" }, "₹16,150"),
                React.createElement(
                  "span",
                  { className: "inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800" },
                  React.createElement(TrendingUp, { className: "h-3 w-3" }),
                  "+₹1,300 RBI Penalty"
                )
              )
            ),
            React.createElement(
              "div",
              { className: "flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700" },
              React.createElement(BadgeCheck, { className: "h-5 w-5" })
            )
          ),

          // Live Voice Call Waveform Bar
          React.createElement(
            "div",
            { className: "mt-2.5 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2" },
            React.createElement(
              "div",
              { className: "flex items-center gap-2" },
              React.createElement(
                "span",
{ className: "flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-slate-950" },
React.createElement(PhoneCall, { className: "h-3.5 w-3.5" })
),
React.createElement(
"div",
null,
React.createElement("div", { className: "text-[11px] font-extrabold text-slate-900" }, "AI Voice Advocate Active"),
React.createElement("div", { className: "font-mono text-[9px] font-semibold text-amber-800" }, "Ticket #GRV-4920-902 • SLA Locked")
)
),
React.createElement(
"div",
{ className: "flex items-center gap-0.5" },
waveHeights.map((h, idx) =>
React.createElement("span", {
key: idx,
className: "w-1 rounded-full bg-amber-500 " + h,
})
)
)
)
)
),
// Full-Height Balanced Body Stack (Fills Entire Viewport Naturally)
React.createElement(
"main",
{ className: "flex-1 px-4 py-4 flex flex-col justify-between gap-3" },
// 1. Headline & Subtitle
React.createElement(
"div",
{ className: "space-y-1" },
React.createElement(
"h1",
{ className: "text-xl font-extrabold leading-snug tracking-tight text-slate-950" },
"Turn Stuck Refunds Into ",
React.createElement("span", { className: "text-amber-600" }, "RBI-Enforced Payouts"),
"."
),
React.createElement(
"p",
{ className: "text-xs leading-relaxed text-slate-600" },
"Upload any invoice, let VakeelVoice negotiate live on support calls citing RBI rules, audit your bank statement, and download Ombudsman PDFs."
)
),
// 2. Supported Dispute Rails Strip
React.createElement(
"div",
{ className: "grid grid-cols-4 gap-1.5" },
rails.map((r) => {
const Icon = r.icon;
return React.createElement(
"div",
{
key: r.label,
className: "flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/80 py-2 px-1 text-center",
},
React.createElement(Icon, { className: "h-3.5 w-3.5 text-amber-600" }),
React.createElement("span", { className: "mt-1 text-[10px] font-bold text-slate-800" }, r.label)
);
})
),
// 3. 3-Step Statutory Recovery Timeline
React.createElement(
"div",
{ className: "space-y-2" },
timeline.map((item) => {
const Icon = item.icon;
return React.createElement(
"div",
{
key: item.step,
className: "flex items-center gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/40 p-2.5",
},
React.createElement(
"div",
{ className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-2xs" },
React.createElement(Icon, { className: "h-4 w-4" })
),
React.createElement(
"div",
{ className: "min-w-0 flex-1" },
React.createElement("div", { className: "text-xs font-bold text-slate-950" }, item.title),
React.createElement("div", { className: "text-[11px] leading-snug text-slate-600" }, item.desc)
),
React.createElement(
"span",
{ className: "shrink-0 rounded-md bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800 border border-amber-200" },
item.step
)
);
})
),
// 4. Statutory Precedent Callout Box
React.createElement(
"div",
{ className: "rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-50 to-yellow-50/70 p-3" },
React.createElement(
"div",
{ className: "flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-amber-900" },
React.createElement("span", null, "STATUTORY AUTHORITY"),
React.createElement("span", { className: "font-mono" }, "RBI/2019-20/67")
),
React.createElement(
"p",
{ className: "mt-1 text-[11px] leading-snug text-slate-700" },
"Failed UPI & card refunds exceeding T+5 days mandatorily trigger ",
React.createElement("strong", { className: "text-slate-950" }, "₹100/day auto-compensation"),
" payable directly to your bank account."
)
),
// 5. Primary Sign In With Google CTA
React.createElement(
"div",
{ className: "space-y-1.5 pt-0.5" },
React.createElement(
"button",
{
type: "button",
onClick: handleGoogleSignIn,
disabled: isSigningIn,
className: "vv-btn-primary flex w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-3.5 text-sm",
},
React.createElement(
"span",
{ className: "flex h-6 w-6 items-center justify-center rounded-lg bg-white shadow-2xs" },
googleSvg
),
isSigningIn ? "Signing in..." : "Continue with Google",
React.createElement(ArrowRight, { className: "h-4 w-4" })
),
React.createElement(
"p",
{ className: "text-center text-[10px] font-medium text-slate-500" },
"Consumer Protection (E-Commerce) Rules 2020 • RB-IOS 2021"
)
)
)
);
}
// === NATIVE MOBILE APP WORKSTATION ===
const navTabs = [
{
num: 1 as const,
label: "Invoice",
unlocked: true,
completed: Boolean(extraction),
icon: FileSearch,
},
{
num: 2 as const,
label: "Call AI",
unlocked: Boolean(extraction),
completed: Boolean(nodalEmail || terms.ticketId),
icon: PhoneCall,
},
{
num: 3 as const,
label: "Audit",
unlocked: Boolean(extraction),
completed: Boolean(reconciliation),
icon: SearchCheck,
},
{
num: 4 as const,
label: "Legal PDF",
unlocked: Boolean(extraction && reconciliation),
completed: Boolean(legalSuite),
icon: Gavel,
},
];
return React.createElement(
"div",
{ className: "vv-mobile-frame bg-slate-50" },
React.createElement(
"header",
{ className: "shrink-0 border-b border-slate-200 bg-white px-4 py-3" },
React.createElement(
"div",
{ className: "flex items-center justify-between gap-2" },
React.createElement(
"div",
{ className: "flex items-center gap-2" },
React.createElement(
"div",
{ className: "flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-2xs" },
React.createElement(Scale, { className: "h-5 w-5" })
),
React.createElement(
"div",
null,
React.createElement("div", { className: "text-sm font-extrabold leading-none text-slate-950" }, "VakeelVoice"),
React.createElement("div", { className: "mt-0.5 font-mono text-[9px] font-bold uppercase text-amber-800" }, "STAGE " + activeStage + " OF 4")
)
),
React.createElement(
"div",
{ className: "flex items-center gap-1.5" },
React.createElement(
"button",
{
type: "button",
onClick: resetCase,
className: "vv-btn-primary inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs",
},
React.createElement(Plus, { className: "h-3.5 w-3.5" }),
"New"
),
React.createElement(
"button",
{
type: "button",
onClick: () => setUser(null),
title: "Sign out",
className: "inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-700 hover:bg-amber-50",
},
React.createElement(
"span",
{ className: "flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[10px] font-extrabold text-slate-950" },
user.initials
),
React.createElement(LogOut, { className: "h-3.5 w-3.5 text-slate-400" })
)
)
),
React.createElement(
"div",
{ className: "mt-2.5 flex items-center justify-between gap-2" },
React.createElement(
"div",
{ className: "flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-0.5" },
React.createElement(Globe, { className: "ml-1.5 h-3 w-3 text-slate-400" }),
LANG_OPTIONS.map((opt) =>
React.createElement(
"button",
{
key: opt.code,
type: "button",
onClick: () => setLanguage(opt.code),
className:
language === opt.code
? "rounded-lg bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-slate-950 shadow-2xs"
: "rounded-lg px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:text-slate-900",
},
opt.native
)
)
),
React.createElement(
"span",
{ className: "rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900" },
"RBI TAT • RB-IOS 2021"
)
)
),
React.createElement(
"main",
{ className: "flex-1 overflow-y-auto p-3.5 space-y-4" },
activeStage === 1
? React.createElement(Stage1Invoice, {
extraction,
onExtracted: (data, log) => {
setExtraction(data);
appendLog(log);
},
onUpdateExtraction: setExtraction,
onErrorLog: appendLog,
onProceedStage2: () => setActiveStage(2),
setGlobalBusy: setIsBusy,
})
: null,
activeStage === 2 && extraction
? React.createElement(Stage2Negotiator, {
extraction,
language,
transcript,
setTranscript,
terms,
setTerms,
nodalEmail,
onNodalEmailDrafted: (email, log) => {
setNodalEmail(email);
appendLog(log);
},
onLog: appendLog,
onProceedStage3: () => setActiveStage(3),
setGlobalBusy: setIsBusy,
})
: null,
activeStage === 3 && extraction
? React.createElement(Stage3Reconciliation, {
extraction,
terms,
reconciliation,
onReconciled: (data, log) => {
setReconciliation(data);
appendLog(log);
},
onErrorLog: appendLog,
onProceedStage4: () => setActiveStage(4),
setGlobalBusy: setIsBusy,
})
: null,
activeStage === 4 && extraction && reconciliation
? React.createElement(Stage4LegalDocs, {
extraction,
terms,
transcript,
nodalEmail,
reconciliation,
legalSuite,
onGenerated: (suite, log) => {
setLegalSuite(suite);
appendLog(log);
},
onErrorLog: appendLog,
setGlobalBusy: setIsBusy,
})
: null
),
React.createElement(
"nav",
{ className: "shrink-0 border-t border-slate-200 bg-white px-2 py-2" },
React.createElement(
"div",
{ className: "grid grid-cols-4 gap-1" },
navTabs.map((tab) => {
const Icon = tab.icon;
const isActive = activeStage === tab.num;
return React.createElement(
"button",
{
key: tab.num,
type: "button",
disabled: !tab.unlocked,
onClick: () => tab.unlocked && setActiveStage(tab.num),
className: isActive
? "flex flex-col items-center justify-center rounded-xl bg-amber-400 py-1.5 text-slate-950 shadow-2xs"
: tab.completed
? "flex flex-col items-center justify-center rounded-xl bg-emerald-50/80 py-1.5 text-emerald-800"
: tab.unlocked
? "flex flex-col items-center justify-center rounded-xl py-1.5 text-slate-600 hover:bg-amber-50"
: "flex cursor-not-allowed flex-col items-center justify-center rounded-xl py-1.5 text-slate-300",
},
tab.completed && !isActive
? React.createElement(Check, { className: "h-4 w-4 text-emerald-600" })
: !tab.unlocked
? React.createElement(Lock, { className: "h-4 w-4" })
: React.createElement(Icon, { className: "h-4 w-4" }),
React.createElement("span", { className: "mt-0.5 text-[10px] font-bold" }, tab.label)
);
})
)
)
);
}


