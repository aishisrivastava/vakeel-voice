"use client";
import React, { useState, useEffect, useRef } from "react";

interface TacticAnalysis {
  tactic_detected: boolean;
  tactic_label: string;
  severity_score: number;
  violated_statute: string;
  counter_punch: string;
}

export default function AdversarialTacticHUD({
  transcript,
  extraction,
}: {
  transcript?: any[];
  extraction?: any;
}) {
  const [analysis, setAnalysis] = useState<TacticAnalysis | null>(null);
  const [scanning, setScanning] = useState(false);
  const lastAnalyzedRef = useRef<string>("");

  useEffect(() => {
    if (!Array.isArray(transcript) || transcript.length === 0) return;

    // Find the latest non-user (support agent / merchant) message
    const agentMsgs = transcript.filter((m) => {
      const role = String(m?.role || m?.sender || "").toLowerCase();
      return role.includes("agent") || role.includes("merchant") || role.includes("support") || role === "assistant";
    });

    const latest = agentMsgs[agentMsgs.length - 1] || transcript[transcript.length - 1];
    const text = String(latest?.text || latest?.content || latest?.message || "").trim();

    if (!text || text === lastAnalyzedRef.current || text.length < 8) return;
    lastAnalyzedRef.current = text;

    let cancelled = false;
    setScanning(true);

    fetch("/api/tactic-detector", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        latestMessage: text,
        fullTranscript: transcript,
        extraction,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data?.analysis) {
          setAnalysis(data.analysis);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setScanning(false);
      });

    return () => {
      cancelled = true;
    };
  }, [transcript, extraction]);

  const e = React.createElement;

  return e(
    "div",
    {
      className:
        "w-full rounded-2xl border border-amber-300/90 bg-gradient-to-r from-amber-50/90 via-white to-emerald-50/40 p-3.5 text-slate-900 shadow-xs",
    },
    e(
      "div",
      { className: "flex flex-wrap items-center justify-between gap-2" },
      e(
        "div",
        { className: "flex items-center gap-2" },
        e("span", {
          className:
            "h-2.5 w-2.5 rounded-full " +
            (scanning
              ? "bg-amber-500 animate-ping"
              : analysis?.tactic_detected
              ? "bg-rose-500 animate-pulse"
              : "bg-emerald-500"),
        }),
        e(
          "span",
          {
            className:
              "font-mono text-[11px] font-extrabold uppercase tracking-wider text-amber-950",
          },
          "Active Statutory Defense"
        )
      ),
      analysis &&
        e(
          "span",
          {
            className:
              "rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase " +
              (analysis.tactic_detected
                ? "bg-rose-50 text-rose-800 border border-rose-300"
                : "bg-emerald-50 text-emerald-800 border border-emerald-300"),
          },
          analysis.tactic_label + " • RISK " + analysis.severity_score + "%"
        )
    ),
    !analysis
      ? e(
          "p",
          { className: "mt-1.5 text-xs leading-relaxed text-slate-600" },
          scanning
            ? "Evaluating merchant response against RBI & Consumer Protection mandates..."
            : "Monitoring live conversation in real time — unlawful stalling or store-credit coercion triggers an instant statutory rebuttal."
        )
      : e(
          "div",
          { className: "mt-2 space-y-2" },
          e(
            "div",
            { className: "font-mono text-[11px] font-bold text-amber-900" },
            "Statute Triggered: " + analysis.violated_statute
          ),
          e(
            "div",
            {
              className:
                "rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800",
            },
            analysis.counter_punch
          )
        )
  );
}
