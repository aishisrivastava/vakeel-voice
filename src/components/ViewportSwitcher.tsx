"use client";
import React, { useState, useEffect } from "react";

type ViewMode = "mobile" | "tablet" | "desktop";

export default function ViewportSwitcher() {
  const [mode, setMode] = useState<ViewMode>("desktop");

  useEffect(() => {
    const widths: Record<ViewMode, string> = {
      mobile: "430px",
      tablet: "780px",
      desktop: "1240px",
    };

    const targetWidth = widths[mode];
    const applyTopPadding = () => {
      document.body.style.paddingTop = window.innerWidth >= 768 ? "62px" : "0px";
    };
    applyTopPadding();
    window.addEventListener("resize", applyTopPadding);
    document.documentElement.dataset.screenMode = mode;
    window.dispatchEvent(new CustomEvent("vv-screen-mode", { detail: mode }));

    let styleTag = document.getElementById("vv-viewport-style") as HTMLStyleElement | null;
    if (!styleTag) {
      styleTag = document.createElement("style");
      styleTag.id = "vv-viewport-style";
      document.head.appendChild(styleTag);
    }

    const baseRules = [
      "body > div:not([data-vp-ignore='true']),",
      "body > div > div:not([data-vp-ignore='true']),",
      "main, header, nav, [class*='vv-shell'], [class*='vv-app'], [class*='mx-auto'] {",
      "  max-width: " + targetWidth + " !important;",
      "  width: 100% !important;",
      "  margin-left: auto !important;",
      "  margin-right: auto !important;",
      "  transition: max-width 0.25s ease !important;",
      "}",
    ];

    const mobileOverrideRules =
      mode === "mobile"
        ? [
            "/* Mobile 430px Single-Column Stacking & Text Protection */",
            "body > div:not([data-vp-ignore='true']) [class*='grid-cols-']:not(nav *),",
            "body > div:not([data-vp-ignore='true']) .vv-workstation-split > .grid {",
            "  grid-template-columns: minmax(0, 1fr) !important;",
            "}",
            "body > div:not([data-vp-ignore='true']) [class*='col-span-'] {",
            "  grid-column: span 1 / span 1 !important;",
            "}",
            "body > div:not([data-vp-ignore='true']) .vv-workstation-split > .flex:not(.flex-col) {",
            "  display: flex !important;",
            "  flex-direction: column !important;",
            "}",
            "body > div:not([data-vp-ignore='true']) [class*='grid-cols-'] > * {",
            "  min-width: 0 !important;",
            "  word-break: normal !important;",
            "  overflow-wrap: break-word !important;",
            "}",
          ]
        : [];

    styleTag.textContent = [...baseRules, ...mobileOverrideRules].join("\n");

    return () => {
      window.removeEventListener("resize", applyTopPadding);
    };
  }, [mode]);

  const e = React.createElement;
  const modes: { id: ViewMode; label: string; icon: string }[] = [
    { id: "mobile", label: "Mobile", icon: "📱" },
    { id: "tablet", label: "Tablet", icon: "📟" },
    { id: "desktop", label: "Desktop", icon: "💻" },
  ];

  return e(
    "div",
    {
      "data-vp-ignore": "true",
      style: {
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: "58px",
        zIndex: 9999,
      },
      className:
        "hidden md:flex items-center justify-center gap-3 border-b-2 border-amber-300 bg-[#FFFDF7]/95 px-4 shadow-sm backdrop-blur-md",
    },
    e(
      "span",
      { className: "hidden text-xs font-extrabold uppercase tracking-wider text-amber-900/70 sm:inline" },
      "Screen Mode:"
    ),
    modes.map((m) =>
      e(
        "button",
        {
          key: m.id,
          type: "button",
          onClick: () => setMode(m.id),
          className:
            "flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-bold transition " +
            (mode === m.id
              ? "bg-amber-400 text-slate-950 border border-amber-500 shadow-sm"
              : "bg-white text-slate-700 border border-amber-200 hover:bg-amber-50 hover:text-slate-950"),
        },
        e("span", { className: "text-base" }, m.icon),
        e("span", null, m.label)
      )
    )
  );
}
