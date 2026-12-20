"use client";

import React, { useState } from "react";
import {
  Activity,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Terminal,
  XCircle,
} from "lucide-react";
import type { GeminiReasoningLog } from "@/types/vakeel";

interface ReasoningLogsPanelProps {
  logs: GeminiReasoningLog[];
  isBusy: boolean;
}

export function ReasoningLogsPanel({ logs, isBusy }: ReasoningLogsPanelProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const totalTokens = logs.reduce((acc, l) => acc + (l.totalTokens || 0), 0);
  const totalThoughtsTokens = logs.reduce(
    (acc, l) => acc + (l.thoughtsTokens || 0),
    0
  );

  return (
    <aside className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-200">
            <BrainCircuit className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-slate-900">
              Live Gemini Reasoning Logs
            </h2>
            <p className="text-[11px] text-slate-500">
              Real-time{" "}
              <span className="font-mono text-emerald-700">gemini-3.5-flash-lite</span>{" "}
              audit trail
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
            isBusy
              ? "border border-amber-300 bg-amber-50 text-amber-900"
              : "border border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isBusy ? "animate-ping bg-amber-500" : "bg-emerald-500"
            }`}
          />
          {isBusy ? "Inferring..." : `${logs.length} Live Calls`}
        </span>
      </div>

      {/* Telemetry Summary Bar */}
      <div className="grid grid-cols-3 gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px]">
        <div>
          <span className="block text-slate-500">API Calls</span>
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            {logs.length}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Thought Tokens</span>
          <span className="font-mono font-semibold text-amber-800 tabular-nums">
            {totalThoughtsTokens.toLocaleString()}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Total Tokens</span>
          <span className="font-mono font-semibold text-emerald-700 tabular-nums">
            {totalTokens.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Log Stream */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center">
            <Terminal className="mb-2.5 h-7 w-7 text-slate-400" />
            <p className="text-xs font-medium text-slate-800">
              No live Gemini API calls yet
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Every invoice scan, live call turn, Nodal email draft, bank statement audit, and legal document generation logs live Gemini thinking traces & token telemetry here.
            </p>
          </div>
        ) : (
          logs.map((log) => {
            const isExpanded = expandedId === log.id;
            return (
              <div
                key={log.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-amber-300"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                        CALL #{log.callNumber}
                      </span>
                      <span className="truncate text-xs font-semibold text-slate-900">
                        {log.stage}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                      <span className="inline-flex items-center gap-1 font-mono text-emerald-700">
                        <Cpu className="h-3 w-3" />
                        {log.model}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="h-3 w-3" />
                        {log.latencyMs}ms
                      </span>
                      {log.totalTokens ? (
                        <span className="inline-flex items-center gap-1 font-mono text-amber-800 tabular-nums">
                          <Activity className="h-3 w-3" />
                          {log.totalTokens} tok
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {log.status === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  )}
                </div>

                {/* Decision Summary */}
                <p className="mt-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium leading-relaxed text-slate-800">
                  {log.decisionSummary}
                </p>

                {/* Thinking Summary */}
                <div className="mt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                      Gemini Thinking / Reasoning Trace
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : log.id)
                      }
                      className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 hover:text-slate-900"
                    >
                      {isExpanded ? (
                        <>
                          Collapse <ChevronUp className="h-3 w-3" />
                        </>
                      ) : (
                        <>
                          Inspect JSON <ChevronDown className="h-3 w-3" />
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-slate-600">
                    {isExpanded
                      ? log.thinkingSummary
                      : log.thinkingSummary.slice(0, 260) +
                        (log.thinkingSummary.length > 260 ? "..." : "")}
                  </p>
                </div>

                {isExpanded && log.rawOutputPreview ? (
                  <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-2">
                    <div className="mb-1 flex items-center justify-between text-[10px] text-slate-500">
                      <span>Endpoint: {log.endpoint}</span>
                      <span>
                        {log.promptTokens ?? 0} in / {log.candidatesTokens ?? 0}{" "}
                        out / {log.thoughtsTokens ?? 0} think
                      </span>
                    </div>
                    <pre className="max-h-48 overflow-auto font-mono text-[10px] text-emerald-800">
                      {log.rawOutputPreview}
                    </pre>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
