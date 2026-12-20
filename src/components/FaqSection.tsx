"use client";

import React, { useState } from "react";
import { ChevronDown, HelpCircle, ShieldCheck } from "lucide-react";
import { t, type SupportedLang } from "@/lib/i18n";

interface FaqSectionProps {
  language: SupportedLang;
  compact?: boolean;
}

export function FaqSection({ language, compact = false }: FaqSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const pills = [
    t(language, "faqPillMultimodal"),
    t(language, "faqPillVoice"),
    t(language, "faqPillRbi"),
    t(language, "faqPillPrivacy"),
  ];

  const items = [
    { q: t(language, "faqQ1"), a: t(language, "faqA1"), badge: "01" },
    { q: t(language, "faqQ2"), a: t(language, "faqA2"), badge: "02" },
    { q: t(language, "faqQ3"), a: t(language, "faqA3"), badge: "03" },
    { q: t(language, "faqQ4"), a: t(language, "faqA4"), badge: "04" },
    { q: t(language, "faqQ5"), a: t(language, "faqA5"), badge: "05" },
    { q: t(language, "faqQ6"), a: t(language, "faqA6"), badge: "06" },
  ];

  return (
    <section
      className={
        compact
          ? "rounded-2xl border border-amber-200/90 bg-gradient-to-b from-amber-50/40 via-white to-white p-3 shadow-2xs"
          : "space-y-3"
      }
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-2xs">
            <HelpCircle className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs font-extrabold tracking-tight text-slate-950 sm:text-sm">
              {t(language, "faqHeading")}
            </h3>
            <p className="text-[10px] font-medium text-slate-500">
              {t(language, "faqSubheading")}
            </p>
          </div>
        </div>
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
      </div>

      {/* Real-Time Status Pills */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {pills.map((pill, idx) => (
          <span
            key={pill}
            className={
              idx === 0
                ? "inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800"
                : "inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-900"
            }
          >
            {idx === 0 ? (
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            ) : null}
            {pill}
          </span>
        ))}
      </div>

      {/* Accordion Cards */}
      <div className="mt-3 space-y-2">
        {items.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div
              key={item.badge}
              className={`overflow-hidden rounded-xl border transition-colors ${
                isOpen
                  ? "border-amber-300 bg-amber-50/40 shadow-2xs"
                  : "border-slate-200 bg-white hover:border-amber-200"
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-2.5 px-3.5 py-3 text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      isOpen
                        ? "bg-amber-400 text-slate-950"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {item.badge}
                  </span>
                  <span className="text-xs font-extrabold leading-snug text-slate-900 sm:text-[13px]">
                    {item.q}
                  </span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-amber-700 transition-transform duration-200 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isOpen ? (
                <div className="border-t border-amber-200/60 bg-white/90 px-4 py-3 text-xs leading-relaxed text-slate-700">
                  {item.a}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
