"use client";

import React, { useEffect, useRef, useState } from "react";
import GeminiVisionAgent from "@/components/GeminiVisionAgent";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Scale,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { jsPDF } from "jspdf";
import { t, type SupportedLang } from "@/lib/i18n";
import type {
  ApplicableGuideline,
  GeminiReasoningLog,
  InvoiceExtraction,
} from "@/types/vakeel";

interface Stage1InvoiceProps {
  extraction: InvoiceExtraction | null;
  language?: SupportedLang;
  screenMode?: "mobile" | "tablet" | "desktop";
  onExtracted: (data: InvoiceExtraction, log: GeminiReasoningLog) => void;
  onUpdateExtraction: (updated: InvoiceExtraction) => void;
  onErrorLog: (log: GeminiReasoningLog) => void;
  onProceedStage2: (autoStartCall?: boolean) => void;
  setGlobalBusy: (busy: boolean) => void;
}

const BCP47_LOCALE: Record<SupportedLang, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
  ta: "ta-IN",
};

const QUICK_PROBLEM_CHIP_KEYS = [
  "s1ChipFlightCancelled",
  "s1ChipCancelBooking",
  "s1ChipNotDelivered",
  "s1ChipDoubleDebited",
  "s1ChipStoreCredit",
  "s1ChipDelayed",
] as const;

interface SampleReceiptSpec {
  id: string;
  title: string;
  merchant: string;
  amount: number;
  mode: string;
  utr: string;
  orderId: string;
  date: string;
  note: string;
}

const JUDGE_SAMPLE_RECEIPTS: SampleReceiptSpec[] = [
  {
    id: "flight-skyyatra",
    title: "SkyYatra Flight Receipt",
    merchant: "SkyYatra Aviation & Holidays Pvt. Ltd.",
    amount: 14850,
    mode: "UPI Instant Pay (HDFC Bank)",
    utr: "432891044712",
    orderId: "SY-ORD-884920",
    date: "2026-11-18",
    note: "Domestic Air Ticket DEL-BOM (PNR: SY84K2)",
  },
  {
    id: "food-dominos",
    title: "Domino's UPI Receipt",
    merchant: "Jubilant FoodWorks (Domino's Pizza India)",
    amount: 648,
    mode: "UPI Wallet (FamX / ICICI Bank)",
    utr: "634959349895",
    orderId: "DOM-ORD-01A279",
    date: "2026-12-10",
    note: "Online Delivery Order #01A279",
  },
  {
    id: "ecom-electromart",
    title: "ElectroMart Invoice",
    merchant: "ElectroMart Retail India Pvt. Ltd.",
    amount: 24900,
    mode: "Credit Card (SBI Card)",
    utr: "918273645501",
    orderId: "EM-INV-773104",
    date: "2026-12-02",
    note: "Wireless Noise-Cancelling Headphones (Tax Invoice)",
  },
];

function buildSampleReceiptPdf(spec: SampleReceiptSpec): File {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, w, 74, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(spec.merchant.toUpperCase(), 40, 34);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Verified Tax Invoice / Payment Receipt", 40, 54);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  const rows: Array<[string, string]> = [
    ["Merchant Name:", spec.merchant],
    ["Order / Invoice ID:", spec.orderId],
    ["Transaction Date:", spec.date],
    ["Payment Mode:", spec.mode],
    ["UPI UTR / Reference:", spec.utr],
    ["Amount Paid (INR):", `INR ${spec.amount.toLocaleString("en-IN")}.00`],
    ["Item / Description:", spec.note],
  ];
  let y = 112;
  for (const [k, v] of rows) {
    doc.setFont("helvetica", "bold");
    doc.text(k, 40, y);
    doc.setFont("helvetica", "normal");
    doc.text(v, 195, y);
    y += 24;
  }

  const blob = doc.output("blob");
  return new File([blob], `${spec.orderId}_Receipt.pdf`, {
    type: "application/pdf",
  });
}

function mapProblemStatutoryRules(
  problemText: string,
  existing: ApplicableGuideline[]
): ApplicableGuideline[] {
  const lower = problemText.toLowerCase();
  const additions: ApplicableGuideline[] = [];

  if (/(flight|airline|travel|booking|hotel|cancel)/.test(lower)) {
    additions.push({
      code: "DGCA CAR Sec 3 Series M Part II",
      title: "Mandatory Airline / Travel Cash Refund & Cancellation Mandate",
      authority: "DGCA & Ministry of Civil Aviation",
      relevance:
        "Requires full refund to original payment source without forcing credit shells on cancelled bookings.",
    });
  }
  if (/(double|debit|upi|failed|not received|bank)/.test(lower)) {
    additions.push({
      code: "RBI/2019-20/67 (DPSS.CO.PD No.629)",
      title: "Harmonisation of Turn Around Time (T+5) & ₹100/Day Penalty",
      authority: "Reserve Bank of India (RBI)",
      relevance:
        "Mandates automatic reversal of failed/double UPI & card debits within T+5 days with ₹100/day auto-compensation thereafter.",
    });
  }
  if (/(store credit|voucher|wallet|credit note)/.test(lower)) {
    additions.push({
      code: "E-Commerce Rules 2020 — Rule 4(11)",
      title: "Prohibition on Forced Store Credit / Expiring Vouchers",
      authority: "Consumer Protection (E-Commerce) Rules, 2020",
      relevance:
        "Bans merchants from refusing original-source cash refunds or forcing expiring wallet vouchers.",
    });
  }
  if (/(not delivered|defective|wrong|damaged|missing)/.test(lower)) {
    additions.push({
      code: "Consumer Protection Act 2019 — Sec 2(11) & 2(47)",
      title: "Deficiency in Service & Unfair Trade Practice",
      authority: "Central Consumer Protection Authority (CCPA)",
      relevance:
        "Entitles the consumer to full refund and statutory compensation for non-delivery or defective goods.",
    });
  }

  const seen = new Set(existing.map((g) => g.code.toLowerCase()));
  const merged = [...existing];
  for (const rule of additions) {
    if (!seen.has(rule.code.toLowerCase())) {
      merged.unshift(rule);
      seen.add(rule.code.toLowerCase());
    }
  }
  return merged.slice(0, 4);
}

export function Stage1Invoice({
  extraction,
  language = "en",
  screenMode = "desktop",
  onExtracted,
  onUpdateExtraction,
  onErrorLog,
  onProceedStage2,
  setGlobalBusy,
}: Stage1InvoiceProps) {
  const isMobile = screenMode === "mobile";
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [inputMode, setInputMode] = useState<"upload" | "camera">("upload");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Problem Intake Gate state
  const [showIntakeConsole, setShowIntakeConsole] = useState(false);
  const [archivedInVault, setArchivedInVault] = useState(false);
  const [problemInput, setProblemInput] = useState(
    () => extraction?.userProblemStatement || ""
  );
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false);
  const [micWarmingUp, setMicWarmingUp] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const baseTextRef = useRef<string>("");

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      audioStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        "Camera access is not supported in this browser. Please switch to Upload Receipt / PDF."
      );
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        "Camera permission was denied or no camera was detected. Allow camera access in your browser or use Upload Receipt / PDF."
      );
      setCameraActive(false);
    }
  };

  const submitFileToGemini = async (file: File) => {
    setIsLoading(true);
    setGlobalBusy(true);
    setErrorMsg(null);
    setSelectedFileName(file.name);
    setShowIntakeConsole(false);
    setArchivedInVault(false);
    setProblemInput("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("language", language);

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
          "Unable to verify receipt right now. Please retry."
        );
      }

      if (!res.ok) {
        if (json.log) onErrorLog(json.log);
        setErrorMsg(
          json.error || "Unable to extract receipt details. Please retry."
        );
        return;
      }

      if (!json.extraction || !json.log) {
        throw new Error("Incomplete receipt verification response. Please retry.");
      }

      onExtracted(
        {
          ...json.extraction,
          disputeRaised: false,
          userProblemStatement: "",
        },
        json.log
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to extract invoice."
      );
    } finally {
      setIsLoading(false);
      setGlobalBusy(false);
    }
  };

  const capturePhotoAndExtract = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) {
      setCameraError("Camera feed is still initializing. Please try again in a moment.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError("Failed to capture photo frame. Please try again.");
          return;
        }
        const photoFile = new File(
          [blob],
          `camera_receipt_${Date.now()}.jpg`,
          { type: "image/jpeg" }
        );
        stopCamera();
        void submitFileToGemini(photoFile);
      },
      "image/jpeg",
      0.9
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void submitFileToGemini(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoading && !isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isLoading) return;

    const sampleId = e.dataTransfer.getData("text/vakeel-sample-id");
    if (sampleId) {
      const matched = JUDGE_SAMPLE_RECEIPTS.find((s) => s.id === sampleId);
      if (matched) {
        void submitFileToGemini(buildSampleReceiptPdf(matched));
        return;
      }
    }

    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const validMime = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
    ].includes(file.type.toLowerCase());
    const validExt = /\.(pdf|png|jpe?g|webp)$/i.test(file.name);
    if (!validMime && !validExt) {
      setErrorMsg(
        "Unsupported file format. Please drop a PDF, PNG, JPG, or WEBP invoice/receipt."
      );
      return;
    }
    void submitFileToGemini(file);
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || "");
        const commaIdx = result.indexOf(",");
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

  const toggleVoiceIntake = async () => {
    setVoiceNotice(null);

    // Stop active MediaRecorder if currently recording
    if (isListeningVoice && mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      setIsListeningVoice(false);
      setMicWarmingUp(false);
      return;
    }

    if (isListeningVoice && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListeningVoice(false);
      return;
    }

    // Primary Path: Real Gemini Multimodal Audio Transcription via MediaRecorder
    if (
      typeof window !== "undefined" &&
      typeof MediaRecorder !== "undefined" &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioStreamRef.current = stream;
        audioChunksRef.current = [];
        const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = () => {
          audioStreamRef.current?.getTracks().forEach((tr) => tr.stop());
          audioStreamRef.current = null;
          const mimeType = recorder.mimeType || preferredMime || "audio/webm";
          const blob = new Blob(audioChunksRef.current, { type: mimeType });
          audioChunksRef.current = [];
          mediaRecorderRef.current = null;

          if (blob.size < 400) {
            setVoiceNotice("Recording was too short. Please tap Speak Issue and speak clearly.");
            return;
          }

          setIsTranscribingVoice(true);
          void (async () => {
            try {
              const audioBase64 = await blobToBase64(blob);
              const res = await fetch("/api/transcribe-audio", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  audioBase64,
                  mimeType: mimeType.split(";")[0],
                  language,
                }),
              });
              const json = (await res.json()) as { transcript?: string; error?: string };
              if (!res.ok || !json.transcript) {
                throw new Error(json.error || "Could not transcribe audio.");
              }
              const cleanText = json.transcript.trim();
              if (cleanText) {
                setProblemInput((prev) =>
                  prev.trim() ? `${prev.trim()} ${cleanText}` : cleanText
                );
              }
            } catch (err) {
              setVoiceNotice(
                err instanceof Error ? err.message : "Audio transcription failed. Please try again."
              );
            } finally {
              setIsTranscribingVoice(false);
            }
          })();
        };

        mediaRecorderRef.current = recorder;
        setMicWarmingUp(true);
        setIsListeningVoice(true);
        recorder.start(250);
        setTimeout(() => setMicWarmingUp(false), 100);
        return;
      } catch {
        setVoiceNotice("Microphone permission denied. Please allow mic access or type below.");
        setIsListeningVoice(false);
        setMicWarmingUp(false);
        return;
      }
    }

    // Graceful Fallback: Web Speech API if MediaRecorder is unavailable
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((ev: {
          resultIndex: number;
          results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
        }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((ev: {
          resultIndex: number;
          results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
        }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNotice(
        "Microphone recording is not supported in this browser. Please type your issue or tap a quick problem chip."
      );
      return;
    }
    baseTextRef.current = problemInput.trim();
    const rec = new SpeechRec();
    rec.lang = BCP47_LOCALE[language] || "en-IN";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const piece = res?.[0]?.transcript?.trim() || "";
        if (res.isFinal && piece) {
          baseTextRef.current = [baseTextRef.current, piece]
            .filter(Boolean)
            .join(" ");
        }
      }
      setProblemInput(baseTextRef.current);
    };
    rec.onerror = () => {
      setIsListeningVoice(false);
      setVoiceNotice("Could not capture microphone audio. Check mic permissions or type below.");
    };
    rec.onend = () => {
      setIsListeningVoice(false);
    };
    recognitionRef.current = rec;
    setIsListeningVoice(true);
    rec.start();
  };

  const handleActivateRecovery = () => {
    if (!extraction) return;
    const cleanProblem = problemInput.trim();
    if (!cleanProblem) {
      setErrorMsg(
        "Please describe your issue or tap a quick problem chip to activate refund recovery."
      );
      return;
    }
    setErrorMsg(null);
    // Synchronously unlock browser SpeechSynthesis & HTML5 Audio inside user click gesture
    if (typeof window !== "undefined") {
      try {
        if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          const silentUtt = new SpeechSynthesisUtterance(" ");
          silentUtt.volume = 0;
          window.speechSynthesis.speak(silentUtt);
        }
        const silentAudio = new Audio(
          "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA"
        );
        silentAudio.volume = 0;
        void silentAudio.play().catch(() => {});
      } catch {
        // ignore audio unlock errors
      }
    }
    const updatedGuidelines = mapProblemStatutoryRules(
      cleanProblem,
      extraction.applicableGuidelines || []
    );
    const groundedSummary = `${extraction.disputeSummary} Reported Issue: ${cleanProblem}`;
    onUpdateExtraction({
      ...extraction,
      disputeRaised: true,
      userProblemStatement: cleanProblem,
      disputeSummary: groundedSummary,
      applicableGuidelines: updatedGuidelines,
    });
    setShowIntakeConsole(false);
    setArchivedInVault(false);
    onProceedStage2(true);
  };

  return (
    <div className="vv-workstation-split stage-1-split space-y-4">
      <GeminiVisionAgent
        caseContext={extraction}
        mode="invoice"
        language={language}
      />
      {/* Unified Clean White Upload & Live Camera Scanner Card */}
      <div className="rounded-2xl border border-amber-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              {t(language, "s1Badge")}
            </span>
            <h2 className="mt-2 text-lg sm:text-xl font-extrabold tracking-tight text-slate-950">
              {t(language, "s1Heading")}
            </h2>
          </div>

          {/* 2-Mode Switcher: Upload Receipt / PDF vs Live Camera Scan */}
          <div className="flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50/70 p-1">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setInputMode("upload");
              }}
              className={
                inputMode === "upload"
                  ? "inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-2xs"
                  : "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-950"
              }
            >
              <UploadCloud className="h-3.5 w-3.5" />
              {t(language, "s1UploadTab")}
            </button>
            <button
              type="button"
              onClick={() => setInputMode("camera")}
              className={
                inputMode === "camera"
                  ? "inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-2xs"
                  : "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-950"
              }
            >
              <Camera className="h-3.5 w-3.5" />
              {t(language, "s1CameraTab")}
            </button>
          </div>
        </div>

        {inputMode === "upload" ? (
          <div className="space-y-3">
            <div
              onClick={() => !isLoading && fileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
                isLoading
                  ? "cursor-wait border-slate-300 bg-slate-50"
                  : isDragging
                  ? "border-amber-500 bg-amber-50 ring-2 ring-amber-400/50"
                  : "border-slate-300 bg-slate-50/60 hover:border-amber-400 hover:bg-amber-50/40"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp,.pdf,.png,.jpg,.jpeg,.webp"
                onChange={handleFileChange}
                className="hidden"
              />
              {isLoading ? (
                <>
                  <Loader2 className="mb-2.5 h-8 w-8 animate-spin text-amber-600" />
                  <p className="text-sm font-bold text-amber-900">
                    {t(language, "s1VerifyingBtn")}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {t(language, "s1LoadingSub")}
                  </p>
                </>
              ) : (
                <>
                  <UploadCloud className="mb-2.5 h-8 w-8 text-slate-400 transition group-hover:text-amber-600" />
                  <p className="text-sm font-semibold text-slate-900">
                    {t(language, "s1DropTitle")}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {t(language, "s1DropSub")}
                  </p>
                  {selectedFileName ? (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[11px] text-amber-900">
                      <FileText className="h-3 w-3" /> {selectedFileName}
                    </span>
                  ) : null}
                </>
              )}
            </div>

            {/* Judge Quick-Test Sample Receipts Tray (1-Tap Click or Drag into Dropzone) */}
            <div
              id="sample-receipts-tray"
              className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
                  {t(language, "s1SampleTrayTitle")}
                </span>
                <span className="font-mono text-[10px] font-bold text-slate-500">
                  LIVE PDF EXTRACTION
                </span>
              </div>
              <div
                className={
                  isMobile
                    ? "grid grid-cols-1 gap-2.5"
                    : "grid grid-cols-1 gap-2.5 sm:grid-cols-3"
                }
              >
                {JUDGE_SAMPLE_RECEIPTS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    draggable
                    disabled={isLoading}
                    onDragStart={(ev) => {
                      ev.dataTransfer.setData("text/vakeel-sample-id", sample.id);
                    }}
                    onClick={() =>
                      void submitFileToGemini(buildSampleReceiptPdf(sample))
                    }
                    className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 text-left transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-slate-900">
                        {sample.title}
                      </div>
                      <div className="truncate font-mono text-[10px] text-slate-500">
                        UTR {sample.utr}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-extrabold text-amber-950">
                      ₹{sample.amount.toLocaleString("en-IN")}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 rounded-xl border border-amber-200 bg-slate-50/70 p-4">
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
              {cameraActive ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="max-h-[280px] w-full object-cover"
                />
              ) : (
                <div className="flex h-44 flex-col items-center justify-center gap-2 text-slate-300">
                  <Camera className="h-8 w-8 text-amber-400" />
                  <p className="text-xs font-semibold">
                    Point your camera at any physical bill or receipt
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  disabled={isLoading}
                  className="vv-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs disabled:opacity-50"
                >
                  <Camera className="h-4 w-4" />
                  {t(language, "s1TurnCameraOn")}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={capturePhotoAndExtract}
                    disabled={isLoading}
                    className="vv-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    {t(language, "s1CaptureExtract")}
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <CameraOff className="h-4 w-4" />
                    {t(language, "s1StopCamera")}
                  </button>
                </>
              )}
            </div>

            {cameraError ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
                {cameraError}
              </div>
            ) : null}
          </div>
        )}

        {errorMsg ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                if (inputMode === "upload") fileInputRef.current?.click();
              }}
              className="rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-100"
            >
              Retry
            </button>
          </div>
        ) : null}
      </div>

      {/* Responsive Grid: Stacks Vertically in Mobile Mode, Side-by-Side on Desktop */}
      {extraction ? (
        <div
          className={
            isMobile
              ? "grid grid-cols-1 gap-5"
              : "grid grid-cols-1 gap-5 lg:grid-cols-12"
          }
        >
          {/* LEFT: Verified Dispute Dossier */}
          <div
            className={
              isMobile
                ? "space-y-4 rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs"
                : "space-y-4 rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs lg:col-span-6"
            }
          >
            <div className="flex items-start gap-2.5 border-b border-slate-200 pb-3.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900">
                  {t(language, "s1DossierTitle")}
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  {extraction.disputeSummary}
                </p>
              </div>
            </div>

            {/* Clean Full-Width Horizontal Key-Value Rows */}
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {t(language, "s1Merchant")}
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
                  className="min-w-0 flex-1 bg-transparent text-right text-xs sm:text-sm font-bold text-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {t(language, "s1Amount")}
                </span>
                <span className="font-mono text-sm sm:text-base font-extrabold text-emerald-700 tabular-nums">
                  ₹{extraction.disputedAmountInr.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {t(language, "s1TxDate")}
                </span>
                <span className="font-mono text-xs sm:text-sm font-semibold text-slate-900">
                  {extraction.transactionDate}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {t(language, "s1OrderId")}
                </span>
                <span className="truncate font-mono text-xs sm:text-sm font-bold text-amber-800">
                  {extraction.orderId}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {t(language, "s1Utr")}
                </span>
                <span className="whitespace-nowrap font-mono text-xs sm:text-sm font-bold text-slate-900">
                  {extraction.utrId}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {t(language, "s1PayMode")}
                </span>
                <input
                  type="text"
                  value={`${extraction.paymentMethod} — ${extraction.bankName}`}
                  onChange={(e) => {
                    const parts = e.target.value.split("—");
                    onUpdateExtraction({
                      ...extraction,
                      paymentMethod:
                        parts[0]?.trim() || extraction.paymentMethod,
                      bankName: parts[1]?.trim() || extraction.bankName,
                    });
                  }}
                  className="min-w-0 flex-1 bg-transparent text-right text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none"
                />
              </div>
            </div>

            {extraction.nodalOfficerEmail || extraction.customerSupportContact ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                    {t(language, "s1GroundedTitle")}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-800">
                    VERIFIED
                  </span>
                </div>
                {extraction.nodalOfficerEmail ? (
                  <div className="truncate font-mono text-slate-900">
                    Nodal: {extraction.nodalOfficerEmail}
                  </div>
                ) : null}
                {extraction.customerSupportContact ? (
                  <div className="truncate font-mono text-slate-800">
                    Desk: {extraction.customerSupportContact}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* RIGHT: Transaction Status & Problem Intake */}
          <div
            className={
              isMobile
                ? "space-y-4 rounded-2xl border border-amber-200 bg-white p-4 shadow-xs"
                : "space-y-4 rounded-2xl border border-amber-200 bg-white p-4 shadow-xs lg:col-span-6"
            }
          >
            {!extraction.disputeRaised ? (
              archivedInVault && !showIntakeConsole ? (
                <div className="flex h-full flex-col justify-between space-y-4 rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-4">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      ARCHIVED IN RECEIPT VAULT
                    </div>
                    <h4 className="text-base font-extrabold text-emerald-950">
                      {t(language, "s1VaultSavedTitle")}
                    </h4>
                    <p className="text-xs leading-relaxed text-emerald-900/80">
                      {t(language, "s1VaultSavedSub")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setArchivedInVault(false);
                      setShowIntakeConsole(true);
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-amber-400 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-50"
                  >
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    {t(language, "s1VaultChangeBtn")}
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
                        {t(language, "s1IntakeTitle")}
                      </div>
                      <p className="text-sm font-bold text-slate-950">
                        {t(language, "s1VerifiedBannerTitle")}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowIntakeConsole(true);
                        setArchivedInVault(false);
                      }}
                      className="vv-btn-primary inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs"
                    >
                      <AlertTriangle className="h-4 w-4" />
                      {t(language, "s1ReportProblemBtn")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setArchivedInVault(true);
                        setShowIntakeConsole(false);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-900"
                    >
                      <Archive className="h-4 w-4 text-emerald-700" />
                      {t(language, "s1NoIssueBtn")}
                    </button>
                  </div>

                  {showIntakeConsole ? (
                    <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50/40 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-950">
                          {t(language, "s1DescribeLabel")}
                        </span>
                        <button
                          type="button"
                          disabled={isTranscribingVoice}
                          onClick={() => void toggleVoiceIntake()}
                          className={
                            isListeningVoice
                              ? "inline-flex animate-pulse items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs"
                              : "inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100 disabled:opacity-60"
                          }
                        >
                          {isTranscribingVoice ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
                              {t(language, "s1Transcribing")}
                            </>
                          ) : isListeningVoice ? (
                            <>
                              <MicOff className="h-3.5 w-3.5" />
                              {micWarmingUp
                                ? t(language, "s1MicReady")
                                : t(language, "s1ListeningStop")}
                            </>
                          ) : (
                            <>
                              <Mic className="h-3.5 w-3.5 text-amber-700" />
                              {t(language, "s1SpeakIssueBtn")} ({BCP47_LOCALE[language]})
                            </>
                          )}
                        </button>
                      </div>

                      {voiceNotice ? (
                        <p className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
                          {voiceNotice}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_PROBLEM_CHIP_KEYS.map((chipKey) => {
                          const chipLabel = t(language, chipKey);
                          const isSelected = problemInput.trim() === chipLabel;
                          return (
                            <button
                              key={chipKey}
                              type="button"
                              onClick={() => setProblemInput(chipLabel)}
                              className={
                                isSelected
                                  ? "rounded-lg border-2 border-amber-500 bg-amber-400 px-2.5 py-1.5 text-xs font-extrabold text-slate-950 shadow-2xs"
                                  : "rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-amber-400 hover:bg-amber-50"
                              }
                            >
                              {chipLabel}
                            </button>
                          );
                        })}
                      </div>

                      <textarea
                        rows={2}
                        value={problemInput}
                        onChange={(e) => setProblemInput(e.target.value)}
                        placeholder={t(language, "s1DescribePlaceholder")}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
                      />

                      <button
                        type="button"
                        onClick={handleActivateRecovery}
                        className="vv-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs sm:text-sm"
                      >
                        {t(language, "s1ActivateRecoveryBtn")}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  ) : null}
                </div>
              )
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 text-amber-700" />
                      <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-amber-950">
                        {t(language, "s1ActiveCaseTitle")}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onProceedStage2(false)}
                      className="vv-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs"
                    >
                      {t(language, "s1ProceedCallArenaBtn")}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900">
                    {extraction.userProblemStatement || extraction.disputeSummary}
                  </p>
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-1.5">
                    <Scale className="h-4 w-4 text-amber-700" />
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      {t(language, "s1RulesHeading")}
                    </h4>
                  </div>
                  <div className="space-y-2">
                    {extraction.applicableGuidelines.map((rule, idx) => (
                      <div
                        key={`${rule.code}-${idx}`}
                        className="rounded-xl border border-amber-200 bg-amber-50/50 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-amber-900">
                            {rule.code}
                          </span>
                          <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600">
                            {rule.authority}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-bold text-slate-900">
                          {rule.title}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                          {rule.relevance}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
