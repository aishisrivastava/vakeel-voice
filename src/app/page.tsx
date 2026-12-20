"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  FileSearch,
  Gavel,
  Globe,
  HeartHandshake,
  HelpCircle,
  Home,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Phone,
  PhoneCall,
  Plane,
  Play,
  Plus,
  Scale,
  SearchCheck,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { FaqSection } from "@/components/FaqSection";
import { Stage1Invoice } from "@/components/Stage1Invoice";
import { Stage2Negotiator } from "@/components/Stage2Negotiator";
import { Stage3Reconciliation } from "@/components/Stage3Reconciliation";
import { Stage4LegalDocs } from "@/components/Stage4LegalDocs";
import { t, type SupportedLang } from "@/lib/i18n";
export type { SupportedLang };
import type {
  GeminiReasoningLog,
  GeneratedLegalSuite,
  InvoiceExtraction,
  NegotiationTerms,
  NodalOfficerEmail,
  StatementReconciliation,
  TranscriptMessage,
} from "@/types/vakeel";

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
  picture?: string;
}

interface GoogleAccountsId {
  initialize: (cfg: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    auto_select?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      shape?: "rectangular" | "pill" | "circle" | "square";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      width?: number;
      logo_alignment?: "left" | "center";
    }
  ) => void;
  prompt: () => void;
  disableAutoSelect: () => void;
}

function decodeGoogleJwtPayload(token: string): Record<string, string> | null {
  try {
    const base64Url = token.split(".")[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const decoded = new TextDecoder().decode(bytes);
    return JSON.parse(decoded) as Record<string, string>;
  } catch {
    return null;
  }
}

export default function VakeelVoiceDashboard() {
  const [user, setUser] = useState<GoogleUserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

  const [language, setLanguage] = useState<SupportedLang>("en");
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4>(1);
  const [autoStartCall, setAutoStartCall] = useState(false);
  const [showCover, setShowCover] = useState(true);
  const [showFaqModal, setShowFaqModal] = useState(false);
  const [coverFaqOpen, setCoverFaqOpen] = useState(false);
  const [selectedRail, setSelectedRail] = useState<"upi" | "flights" | "ecommerce" | "banks">("flights");
  const [activeCapIdx, setActiveCapIdx] = useState<number>(0);
  const [isCapPaused, setIsCapPaused] = useState<boolean>(false);
  const capRailRef = useRef<HTMLDivElement | null>(null);
  const capTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [previewAmount, setPreviewAmount] = useState<number>(14850);
  const [previewDelay, setPreviewDelay] = useState<number>(13);
  const [isPreviewSpeaking, setIsPreviewSpeaking] = useState<boolean>(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [userPhone, setUserPhone] = useState<string>("");
  const [seniorMode, setSeniorMode] = useState<boolean>(false);
  const [guardianEmail, setGuardianEmail] = useState<string>("");
  const [sharedFamily, setSharedFamily] = useState<boolean>(false);
  const [screenMode, setScreenMode] = useState<"mobile" | "tablet" | "desktop">("desktop");
  const [, setIsBusy] = useState(false);

  useEffect(() => {
    const isCoverVisible = !user || showCover;
    if (!isCoverVisible || isCapPaused) return;
    const timer = setInterval(() => {
      setActiveCapIdx((prev) => (prev + 1) % 6);
    }, 4000);
    return () => clearInterval(timer);
  }, [isCapPaused, user, showCover]);

  useEffect(() => {
    const rail = capRailRef.current;
    const activeBtn = capTabRefs.current[activeCapIdx];
    if (!rail || !activeBtn) return;
    if (rail.scrollWidth > rail.clientWidth + 4) {
      const targetLeft =
        activeBtn.offsetLeft - rail.clientWidth / 2 + activeBtn.clientWidth / 2;
      rail.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
    }
  }, [activeCapIdx, screenMode]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncMode = () => {
      const ds = document.documentElement.dataset.screenMode;
      if (ds === "mobile" || ds === "tablet" || ds === "desktop") {
        setScreenMode(ds);
      } else if (window.innerWidth < 640) {
        setScreenMode("mobile");
      } else if (window.innerWidth < 1024) {
        setScreenMode("tablet");
      } else {
        setScreenMode("desktop");
      }
    };
    syncMode();
    const onScreenMode = (ev: Event) => {
      const next = (ev as CustomEvent<string>).detail;
      if (next === "mobile" || next === "tablet" || next === "desktop") {
        setScreenMode(next);
      }
    };
    window.addEventListener("vv-screen-mode", onScreenMode);
    window.addEventListener("resize", syncMode);
    return () => {
      window.removeEventListener("vv-screen-mode", onScreenMode);
      window.removeEventListener("resize", syncMode);
    };
  }, []);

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
      const savedLang = localStorage.getItem("vakeel_lang");
      if (
        savedLang === "en" ||
        savedLang === "hi" ||
        savedLang === "mr" ||
        savedLang === "ta"
      ) {
        setLanguage(savedLang);
      }
      const savedPhone = localStorage.getItem("vakeel_user_phone");
      if (savedPhone) {
        setUserPhone(savedPhone);
      }
      const savedSenior = localStorage.getItem("vakeel_senior_mode");
      if (savedSenior === "true") {
        setSeniorMode(true);
      }
      const savedGuardian = localStorage.getItem("vakeel_guardian_email");
      if (savedGuardian) {
        setGuardianEmail(savedGuardian);
      }
      const savedUser = localStorage.getItem("vakeel_google_user");
      if (savedUser) {
        const parsedUser = JSON.parse(savedUser) as GoogleUserProfile;
        if (parsedUser?.email && parsedUser?.name) {
          setUser(parsedUser);
        }
      }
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

  const handleLanguageChange = (nextLang: SupportedLang) => {
    setLanguage(nextLang);
    try {
      localStorage.setItem("vakeel_lang", nextLang);
    } catch {}

    if (extraction && (extraction.disputeSummary || extraction.applicableGuidelines?.length)) {
      const targetSnapshot = extraction;
      fetch("/api/translate-case", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: nextLang,
          disputeSummary: targetSnapshot.disputeSummary,
          applicableGuidelines: targetSnapshot.applicableGuidelines,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((translated) => {
          if (!translated) return;
          setExtraction((prev) => {
            if (!prev || prev.orderId !== targetSnapshot.orderId) return prev;
            return {
              ...prev,
              disputeSummary: translated.disputeSummary || prev.disputeSummary,
              applicableGuidelines:
                Array.isArray(translated.applicableGuidelines) &&
                translated.applicableGuidelines.length > 0
                  ? translated.applicableGuidelines
                  : prev.applicableGuidelines,
            };
          });
        })
        .catch(() => {});
    }
  };

  const handlePhoneChange = (nextPhone: string) => {
    setUserPhone(nextPhone);
    try {
      localStorage.setItem("vakeel_user_phone", nextPhone);
    } catch {}
  };

  const toggleSeniorMode = () => {
    setSeniorMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("vakeel_senior_mode", String(next));
      } catch {}
      return next;
    });
  };

  const handleGuardianEmailChange = (nextEmail: string) => {
    setGuardianEmail(nextEmail);
    try {
      if (nextEmail) {
        localStorage.setItem("vakeel_guardian_email", nextEmail);
      } else {
        localStorage.removeItem("vakeel_guardian_email");
      }
    } catch {}
  };

  const buildGuardianAlertBody = () => {
    const merchant = extraction?.merchantName || "Merchant (Receipt Pending)";
    const amount = extraction?.disputedAmountInr
      ? `₹${extraction.disputedAmountInr.toLocaleString("en-IN")}`
      : "Pending receipt upload";
    const utr = extraction?.utrId || "Pending verification";
    const ticket = terms.ticketId || "Pending call lock";
    const stageStatus =
      activeStage === 1
        ? "Stage 1 — Receipt Verified & Problem Intake"
        : activeStage === 2
        ? "Stage 2 — Live Support Call & Nodal Notice"
        : activeStage === 3
        ? "Stage 3 — Bank/UPI Statement Audit"
        : "Stage 4 — Bank Chargeback & RBI Ombudsman Filing";
    return [
      "VakeelVoice Live Family Guardian Update:",
      `• Merchant: ${merchant}`,
      `• Disputed Amount: ${amount}`,
      `• NPCI UTR Reference: ${utr}`,
      `• Grievance Ticket ID: ${ticket}`,
      `• Current Status: ${stageStatus}`,
      "",
      "You are set as Trusted Family Guardian (Auto-CC) on this dispute.",
    ].join("\n");
  };

  const handleEmailGuardianNow = () => {
    const cleanEmail = guardianEmail.trim();
    if (!cleanEmail.includes("@")) return;
    const url =
      "https://mail.google.com/mail/?view=cm&fs=1&to=" +
      encodeURIComponent(cleanEmail) +
      "&su=" +
      encodeURIComponent("VakeelVoice Alert: Refund Dispute Update") +
      "&body=" +
      encodeURIComponent(buildGuardianAlertBody());
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleWhatsAppGuardianAlert = () => {
    const url =
      "https://wa.me/?text=" + encodeURIComponent(buildGuardianAlertBody());
    window.open(url, "_blank", "noopener,noreferrer");
  };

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
    const isCoverVisible = !user || showCover;
    if (!isCoverVisible || !googleClientId || typeof window === "undefined") return;

    let retryTimer: ReturnType<typeof setInterval> | null = null;

    const initGoogleButton = (): boolean => {
      const g = (
        window as unknown as {
          google?: { accounts?: { id?: GoogleAccountsId } };
        }
      ).google;
      if (!g?.accounts?.id || !googleBtnRef.current) return false;

      g.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response: { credential?: string }) => {
          if (!response.credential) {
            setAuthError("Google Sign-In did not return a valid credential.");
            return;
          }
          const payload = decodeGoogleJwtPayload(response.credential);
          if (!payload || !payload.email) {
            setAuthError("Unable to decode verified Google profile.");
            return;
          }
          const fullName = payload.name || payload.email.split("@")[0] || "Verified User";
          const parts = fullName.trim().split(/\s+/);
          const initials = ((parts[0]?.[0] || "U") + (parts[1]?.[0] || "")).toUpperCase();
          const profile: GoogleUserProfile = {
            name: fullName,
            email: payload.email,
            initials,
            picture: payload.picture || undefined,
          };
          setAuthError(null);
          setUser(profile);
          setShowCover(false);
          try {
            localStorage.setItem("vakeel_google_user", JSON.stringify(profile));
          } catch {}
        },
      });

      googleBtnRef.current.innerHTML = "";
      g.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        width: 400,
        logo_alignment: "left",
      });
      return true;
    };

    const existingScript = document.getElementById("google-gsi-client") as HTMLScriptElement | null;
    if (!existingScript) {
      const script = document.createElement("script");
      script.id = "google-gsi-client";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (initGoogleButton() && retryTimer) {
          clearInterval(retryTimer);
          retryTimer = null;
        }
      };
      script.onerror = () => {
        setAuthError("Failed to load Google Identity Services script.");
      };
      document.head.appendChild(script);
    }

    if (!initGoogleButton()) {
      retryTimer = setInterval(() => {
        if (initGoogleButton() && retryTimer) {
          clearInterval(retryTimer);
          retryTimer = null;
        }
      }, 150);
    }

    return () => {
      if (retryTimer) {
        clearInterval(retryTimer);
        retryTimer = null;
      }
    };
  }, [user, showCover, googleClientId]);

  const handleSignOut = () => {
    try {
      const g = (
        window as unknown as {
          google?: { accounts?: { id?: GoogleAccountsId } };
        }
      ).google;
      g?.accounts?.id?.disableAutoSelect();
      localStorage.removeItem("vakeel_google_user");
      localStorage.removeItem("vakeel_guardian_email");
    } catch {}
    setGuardianEmail("");
    setShowCover(true);
    setUser(null);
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

  const handleVoicePreview = async () => {
    if (typeof window === "undefined") return;
    if (isPreviewSpeaking) {
      if (previewAudioRef.current) {
        try {
          previewAudioRef.current.pause();
          previewAudioRef.current.src = "";
        } catch {}
        previewAudioRef.current = null;
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setIsPreviewSpeaking(false);
      return;
    }

    const totalClaim = previewAmount + previewDelay * 100;
    const sampleRebuttals: Record<SupportedLang, string> = {
      en: `Under RBI Circular 2019-20 slash 67, store credit is unlawful. Refund rupees ${previewAmount} plus ${previewDelay * 100} rupees RBI delay penalty, totaling ${totalClaim} rupees, and issue my Grievance Ticket ID now.`,
      hi: `आरबीआई परिपत्र के अनुसार स्टोर क्रेडिट अमान्य है। कृपया ₹${previewAmount} का पूरा रिफंड और ₹${previewDelay * 100} का आरबीआई विलंब मुआवज़ा जारी करें तथा तुरंत ग्रीवांस टिकट आईडी दें।`,
      mr: `आरबीआय परिपत्रकानुसार स्टोअर क्रेडिट बेकायदेशीर आहे. कृपया ₹${previewAmount} चा संपूर्ण रिफंड आणि ₹${previewDelay * 100} विलंब भरपाई देऊन तात्काळ तिकीट आयडी नोंदवा.`,
      ta: `ஆர்பிஐ விதிப்படி ஸ்டோர் கிரெடிட் செல்லாது. ₹${previewAmount} முழு ரீஃபண்ட் மற்றும் ₹${previewDelay * 100} தாமத இழப்பீட்டை உடனே வழங்கி புகார் டிக்கெட் எண் கொடுங்கள்.`,
    };
    const localeMap: Record<SupportedLang, string> = {
      en: "en-IN",
      hi: "hi-IN",
      mr: "mr-IN",
      ta: "ta-IN",
    };
    const textToSpeak = sampleRebuttals[language] || sampleRebuttals.en;
    setIsPreviewSpeaking(true);

    try {
      const ttsRes = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToSpeak,
          language,
          speaker: "VAKEEL_AI",
        }),
      });
      if (ttsRes.ok) {
        const ttsJson = (await ttsRes.json()) as {
          audioContent?: string;
          mimeType?: string;
          fallback?: boolean;
        };
        if (ttsJson.audioContent && !ttsJson.fallback) {
          const audio = new Audio(
            `data:${ttsJson.mimeType || "audio/wav"};base64,${ttsJson.audioContent}`
          );
          previewAudioRef.current = audio;
          audio.onended = () => {
            previewAudioRef.current = null;
            setIsPreviewSpeaking(false);
          };
          audio.onerror = () => {
            previewAudioRef.current = null;
            setIsPreviewSpeaking(false);
          };
          await audio.play();
          return;
        }
      }
    } catch {
      // Fall through to strict native OS Web Speech fallback
    }

    if (!("speechSynthesis" in window)) {
      setIsPreviewSpeaking(false);
      return;
    }

    const voices = window.speechSynthesis.getVoices();
    const nativeMatches = voices.filter((v) =>
      v.lang.toLowerCase().startsWith(language)
    );
    if (language !== "en" && nativeMatches.length === 0) {
      setIsPreviewSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(textToSpeak);
    utt.lang = localeMap[language] || "en-IN";
    utt.rate = 0.98;
    if (nativeMatches[0]) utt.voice = nativeMatches[0];
    utt.onstart = () => setIsPreviewSpeaking(true);
    utt.onend = () => setIsPreviewSpeaking(false);
    utt.onerror = () => setIsPreviewSpeaking(false);
    window.speechSynthesis.speak(utt);
  };

  // === ULTRA-CLEAN VISUAL-FIRST GEMINI COVER PAGE ===
  const isMobile = screenMode === "mobile";

  if (!user || showCover) {
    const rails: Array<{
      id: "upi" | "flights" | "ecommerce" | "banks";
      icon: typeof CreditCard;
      label: string;
      amount: number;
      delay: number;
    }> = [
      { id: "upi", icon: CreditCard, label: t(language, "railUpi"), amount: 8500, delay: 9 },
      { id: "flights", icon: Plane, label: t(language, "railAirlines"), amount: 14850, delay: 13 },
      { id: "ecommerce", icon: ShoppingBag, label: t(language, "railEcommerce"), amount: 24900, delay: 18 },
      { id: "banks", icon: Building2, label: t(language, "railBanks"), amount: 42000, delay: 22 },
    ];

    const rbiPenalty = previewDelay * 100;
    const enforcedClaim = previewAmount + rbiPenalty;
    const penaltyPct = Math.min(45, Math.max(4, Math.round((rbiPenalty / enforcedClaim) * 100)));
    const donutRadius = 26;
    const donutCircumference = 2 * Math.PI * donutRadius;
    const penaltyArc = (penaltyPct / 100) * donutCircumference;
    const principalArc = donutCircumference - penaltyArc;

    // Dynamic SVG Area Growth Curve scaling with sliders
    const normAmt = Math.min(1, Math.max(0.15, previewAmount / 100000));
    const normDelay = Math.min(1, Math.max(0.15, previewDelay / 30));
    const yStart = Math.round(58 - normAmt * 12);
    const yMid1 = Math.round(yStart - 6 - normDelay * 8);
    const yMid2 = Math.round(yMid1 - 10 - normAmt * 10);
    const yEnd = Math.max(8, Math.round(yMid2 - 12 - normDelay * 10));
    const curvePath = `M 8 ${yStart} C 65 ${yStart}, 85 ${yMid1}, 130 ${yMid1} C 175 ${yMid1}, 195 ${yMid2}, 235 ${yMid2} C 260 ${yMid2}, 275 ${yEnd}, 292 ${yEnd}`;
    const areaPath = `${curvePath} L 292 68 L 8 68 Z`;

    const eqHeights = [
      "h-2.5", "h-5", "h-3.5", "h-7", "h-4", "h-8", "h-3",
      "h-6", "h-4.5", "h-7", "h-3.5", "h-6", "h-4", "h-2.5",
    ];

    const capabilities = [
      {
        num: "01",
        tag: t(language, "cap1Tag"),
        icon: FileSearch,
        title: t(language, "cap1Title"),
        desc: t(language, "cap1Desc"),
        citation: "NPCI UPI • GSTIN OCR",
        telemetry: [
          { k: "UTR / RRN", v: "432891044712" },
          { k: "Format", v: "PDF • PNG • Live Cam" },
          { k: "Integrity", v: "Zero-Hallucination" },
        ],
      },
      {
        num: "02",
        tag: t(language, "cap2Tag"),
        icon: PhoneCall,
        title: t(language, "cap2Title"),
        desc: t(language, "cap2Desc"),
        citation: "CPA 2019 • E-Commerce Rules",
        telemetry: [
          { k: "Languages", v: "EN • हिन्दी • मराठी • தமிழ்" },
          { k: "IVR Routing", v: "DTMF Keys 1–7, 9, 0" },
          { k: "Nodal Notice", v: "Auto-Drafted" },
        ],
      },
      {
        num: "03",
        tag: t(language, "cap3Tag"),
        icon: SearchCheck,
        title: t(language, "cap3Title"),
        desc: t(language, "cap3Desc"),
        citation: "RBI/2019-20/67 • T+5 TAT",
        telemetry: [
          { k: "Debit Audit", v: "UTR Line-by-Line" },
          { k: "Credit Check", v: "₹0.00 Reversal Proof" },
          { k: "SLA Window", v: "Past T+5 Breach" },
        ],
      },
      {
        num: "04",
        tag: t(language, "cap4Tag"),
        icon: Gavel,
        title: t(language, "cap4Title"),
        desc: t(language, "cap4Desc"),
        citation: "RB-IOS 2021 • ₹100/day",
        telemetry: [
          { k: "Bank Filing", v: "NPCI Chargeback PDF" },
          { k: "Ombudsman", v: "RB-IOS 2021 Notice" },
          { k: "Penalty", v: "₹100 / Day Accrued" },
        ],
      },
      {
        num: "05",
        tag: t(language, "cap5Tag"),
        icon: HeartHandshake,
        title: t(language, "cap5Title"),
        desc: t(language, "cap5Desc"),
        citation: "RBI Senior Citizen Charter",
        telemetry: [
          { k: "Voice Pace", v: "0.85x Calm Cadence" },
          { k: "Auto-CC", v: "Gmail + WhatsApp" },
          { k: "Briefing", v: "Plain-Language" },
        ],
      },
      {
        num: "06",
        tag: t(language, "cap6Tag"),
        icon: ShieldCheck,
        title: t(language, "cap6Title"),
        desc: t(language, "cap6Desc"),
        citation: "BSA 2023 • Section 63",
        telemetry: [
          { k: "Digest", v: "SHA-256 Fingerprinted" },
          { k: "Exhibits", v: "A (Bill) • B (Call) • C (Bank)" },
          { k: "Evidence", v: "Tamper-Proof Seal" },
        ],
      },
    ];
    const activeCap = capabilities[activeCapIdx] || capabilities[0];
    const ActiveCapIcon = activeCap.icon;

    return React.createElement(
      "div",
      { className: "vv-mobile-frame bg-gradient-to-b from-amber-50/50 via-white to-amber-50/30" },
      // Executive Top Bar
      React.createElement(
        "header",
        { className: "shrink-0 border-b border-amber-200/80 bg-white/90 px-3.5 py-3 sm:px-7 sm:py-5 backdrop-blur-sm" },
        React.createElement(
          "div",
          {
            className: isMobile
              ? "flex flex-wrap items-center justify-between gap-2.5"
              : "flex flex-wrap items-center justify-between gap-3 sm:gap-4",
          },
          React.createElement(
            "div",
            { className: "flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3" },
            React.createElement(
              "div",
              { className: "flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow-sm" },
              React.createElement(Scale, { className: "h-5 w-5 sm:h-6 sm:w-6 stroke-[2.4]" })
            ),
            React.createElement(
              "div",
              { className: "min-w-0 leading-none" },
              React.createElement("div", { className: "text-lg sm:text-2xl font-black leading-none tracking-tight text-slate-950" }, "VakeelVoice"),
              React.createElement("div", { className: "mt-1 truncate font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-800" }, t(language, "brandTagline"))
            )
          ),
          React.createElement(
            "div",
            { className: "flex max-w-full flex-wrap items-center gap-0.5 sm:gap-1 rounded-2xl border border-amber-200 bg-amber-50/70 p-1 sm:p-1.5" },
            React.createElement(Globe, { className: "ml-1 mr-0.5 h-3.5 w-3.5 sm:ml-1.5 sm:h-4 sm:w-4 shrink-0 text-amber-700" }),
            LANG_OPTIONS.map((opt) =>
              React.createElement(
                "button",
                {
                  key: opt.code,
                  type: "button",
                  onClick: () => handleLanguageChange(opt.code),
                  className:
                    language === opt.code
                      ? "rounded-xl bg-amber-400 px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-sm font-extrabold leading-none text-slate-950 shadow-2xs"
                      : "rounded-xl px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-sm font-extrabold leading-none text-slate-600 hover:text-slate-950",
                },
                opt.native
              )
            )
          )
        )
      ),

      // Main Visual-First Scroll Container
      React.createElement(
        "main",
        { className: "flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 sm:px-6 sm:py-7" },
        React.createElement(
          "div",
          { className: "mx-auto w-full min-w-0 max-w-6xl space-y-6" },
          // Asymmetric 2-Column Hero Grid (Vertical Stack in Mobile Mode)
          React.createElement(
            "div",
            {
              className: isMobile
                ? "grid grid-cols-1 gap-5"
                : "grid grid-cols-1 items-center gap-6 lg:grid-cols-12",
            },

            // LEFT HERO COLUMN
            React.createElement(
              "div",
              { className: isMobile ? "min-w-0 space-y-4" : "min-w-0 space-y-4 lg:col-span-6" },
              // Gemini Badge
              React.createElement(
                "div",
                { className: "inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full px-3 py-1 sm:px-3.5 sm:py-1.5 text-[11px] sm:text-xs font-extrabold tracking-wide break-words bg-amber-100/90 border border-amber-300 text-amber-950 shadow-2xs" },
                React.createElement(Sparkles, { className: "h-3.5 w-3.5 shrink-0 text-amber-600" }),
                t(language, "coverTopBadge")
              ),
              // High-Impact Short Headline
              React.createElement(
                "h1",
                {
                  className: isMobile
                    ? "text-[clamp(1.85rem,7.8vw,2.35rem)] font-black leading-[1.08] tracking-tight text-slate-950 break-words"
                    : "text-[clamp(1.85rem,7.8vw,2.35rem)] sm:text-5xl lg:text-[3.4rem] font-black leading-[1.08] tracking-tight text-slate-950 break-words",
                },
                t(language, "coverHeroLine1"),
                React.createElement(
                  "span",
                  { className: "bg-gradient-to-r from-amber-600 to-yellow-500 bg-clip-text text-transparent" },
                  t(language, "coverHeroLine2")
                )
              ),
              // 4 Interactive Dispute Category Segmented Pill Bar
              React.createElement(
                "div",
                { className: "grid grid-cols-2 md:grid-cols-4 gap-2 rounded-2xl border border-amber-200/80 bg-[#FFFDF7] p-1.5 sm:p-2 w-full min-w-0" },
                rails.map((r) => {
                  const Icon = r.icon;
                  const active = selectedRail === r.id;
                  return React.createElement(
                    "button",
                    {
                      key: r.id,
                      type: "button",
                      onClick: () => {
                        setSelectedRail(r.id);
                        setPreviewAmount(r.amount);
                        setPreviewDelay(r.delay);
                      },
                      className:
                        "w-full flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2.5 sm:px-3 py-2 sm:py-2.5 text-xs font-bold transition-all min-w-0 " +
                        (active
                          ? "bg-amber-400 text-slate-950 shadow-xs border border-amber-500/40"
                          : "bg-white text-slate-700 border border-amber-100 hover:border-amber-300 hover:text-slate-950"),
                    },
                    React.createElement(Icon, {
                      className: active
                        ? "h-3.5 w-3.5 shrink-0 text-slate-950"
                        : "h-3.5 w-3.5 shrink-0 text-amber-600",
                    }),
                    React.createElement("span", { className: "truncate" }, r.label)
                  );
                })
              )
            ),

            // RIGHT HERO COLUMN: Interactive Visual Telemetry & Live Voice Preview Card
            React.createElement(
              "div",
              { className: isMobile ? "min-w-0 w-full" : "min-w-0 w-full lg:col-span-6" },
              React.createElement(
                "div",
                { className: isMobile ? "w-full max-w-full overflow-hidden rounded-3xl border-2 border-amber-300 bg-white p-3.5 shadow-xl space-y-4" : "w-full max-w-full overflow-hidden rounded-3xl border-2 border-amber-300 bg-white p-3.5 sm:p-6 shadow-xl space-y-4 sm:space-y-5" },
                // 1. Live Gemini Voice Preview Strip
                React.createElement(
                  "div",
                  { className: "flex min-w-0 w-full flex-wrap items-center justify-between gap-2.5 sm:gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 sm:px-3.5 sm:py-3" },
                  React.createElement(
                    "button",
                    {
                      type: "button",
                      onClick: handleVoicePreview,
                      className:
                        "inline-flex max-w-full items-center gap-2 rounded-xl bg-amber-400 px-3 py-2 sm:px-3.5 text-xs font-extrabold text-slate-950 shadow-2xs transition hover:bg-amber-300",
                    },
                    isPreviewSpeaking
                      ? React.createElement(Square, { className: "h-3.5 w-3.5 shrink-0 fill-current" })
                      : React.createElement(Play, { className: "h-3.5 w-3.5 shrink-0 fill-current" }),
                    React.createElement(
                      "span",
                      { className: "truncate" },
                      isPreviewSpeaking
                        ? t(language, "stopPreviewBtn")
                        : t(language, "hearGeminiBtn")
                    )
                  ),
                  React.createElement(
                    "div",
                    { className: "flex max-w-full items-center gap-1 overflow-hidden" },
                    eqHeights.map((h, i) =>
                      React.createElement("span", {
                        key: i,
                        style: { animationDelay: `${(i % 5) * 90}ms` },
                        className:
                          "w-1 rounded-full transition-all " +
                          (isPreviewSpeaking
                            ? `${h} bg-amber-500 animate-pulse`
                            : "h-2.5 bg-amber-300"),
                      })
                    )
                  )
                ),

                // 2. Bold Enforced Claim Header + Interactive Sliders
                React.createElement(
                  "div",
                  { className: "space-y-3" },
                  React.createElement(
                    "div",
                    { className: "flex flex-wrap items-end justify-between gap-2" },
                    React.createElement(
                      "div",
                      null,
                      React.createElement(
                        "div",
                        { className: "font-mono text-[10px] font-extrabold uppercase tracking-wider text-amber-800" },
                        t(language, "enforcedClaimLabel")
                      ),
                      React.createElement(
                        "div",
                        { className: "font-mono text-2xl sm:text-3xl font-black tracking-tight text-slate-950 tabular-nums" },
                        `₹${enforcedClaim.toLocaleString("en-IN")}`
                      )
                    ),
                    React.createElement(
                      "span",
                      { className: "inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-800" },
                      React.createElement(ShieldCheck, { className: "h-3.5 w-3.5" }),
                      `+₹${rbiPenalty.toLocaleString("en-IN")} ${t(language, "simRbiPenaltySuffix")}`
                    )
                  ),

                  React.createElement(
                    "div",
                    { className: isMobile ? "grid grid-cols-1 gap-3" : "grid grid-cols-1 gap-3 sm:grid-cols-2" },
                    React.createElement(
                      "div",
                      { className: "min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2" },
                      React.createElement(
                        "div",
                        { className: "flex items-center justify-between gap-2 text-[11px] font-bold text-slate-700" },
                        React.createElement("span", { className: "truncate" }, t(language, "simRefundAmount")),
                        React.createElement("span", { className: "shrink-0 font-mono text-slate-950" }, `₹${previewAmount.toLocaleString("en-IN")}`)
                      ),
                      React.createElement("input", {
                        type: "range",
                        min: 2000,
                        max: 100000,
                        step: 500,
                        value: previewAmount,
                        onChange: (ev: React.ChangeEvent<HTMLInputElement>) =>
                          setPreviewAmount(Number(ev.target.value)),
                        className: "mt-1.5 h-1.5 w-full cursor-pointer accent-amber-500",
                      })
                    ),
                    React.createElement(
                      "div",
                      { className: "min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2" },
                      React.createElement(
                        "div",
                        { className: "flex items-center justify-between gap-2 text-[11px] font-bold text-slate-700" },
                        React.createElement("span", { className: "truncate" }, t(language, "simDelay")),
                        React.createElement("span", { className: "shrink-0 font-mono text-amber-800" }, `${previewDelay} ${t(language, "simDays")}`)
                      ),
                      React.createElement("input", {
                        type: "range",
                        min: 1,
                        max: 30,
                        step: 1,
                        value: previewDelay,
                        onChange: (ev: React.ChangeEvent<HTMLInputElement>) =>
                          setPreviewDelay(Number(ev.target.value)),
                        className: "mt-1.5 h-1.5 w-full cursor-pointer accent-amber-500",
                      })
                    )
                  )
                ),

                // 3. Visual SVG Charts (Area Growth Curve + Donut Ring + Speed Bar)
                React.createElement(
                  "div",
                  { className: "space-y-3" },
                  // Golden-Amber SVG Area Growth Curve
                  React.createElement(
                    "div",
                    { className: "rounded-2xl border border-amber-200/80 bg-gradient-to-b from-amber-50/60 to-white p-3" },
                    React.createElement(
                      "div",
                      { className: "mb-1 flex items-center justify-between font-mono text-[10px] font-bold text-slate-500" },
                      React.createElement("span", null, t(language, "simDay1Dispute")),
                      React.createElement("span", { className: "text-amber-800" }, t(language, "simDay5Payout"))
                    ),
                    React.createElement(
                      "svg",
                      { viewBox: "0 0 300 72", className: "h-16 w-full overflow-hidden" },
                      React.createElement(
                        "defs",
                        null,
                        React.createElement(
                          "linearGradient",
                          { id: "vvGoldGrad", x1: "0", y1: "0", x2: "0", y2: "1" },
                          React.createElement("stop", { offset: "0%", stopColor: "#F59E0B", stopOpacity: "0.42" }),
                          React.createElement("stop", { offset: "100%", stopColor: "#F59E0B", stopOpacity: "0.02" })
                        )
                      ),
                      React.createElement("path", { d: areaPath, fill: "url(#vvGoldGrad)" }),
                      React.createElement("path", {
                        d: curvePath,
                        fill: "none",
                        stroke: "#D97706",
                        strokeWidth: "2.5",
                        strokeLinecap: "round",
                      }),
                      React.createElement("circle", { cx: "292", cy: String(yEnd), r: "4", fill: "#0F172A", stroke: "#FBBF24", strokeWidth: "2" })
                    )
                  ),

                  // Side-by-Side SVG Donut Ring + Speed Bar Visual
                  React.createElement(
                    "div",
                    { className: isMobile ? "grid grid-cols-1 gap-3" : "grid grid-cols-1 sm:grid-cols-2 gap-3" },
                    // Donut Ring: Principal vs. RBI Penalty
                    React.createElement(
                      "div",
                      { className: "flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3" },
                      React.createElement(
                        "svg",
                        { viewBox: "0 0 68 68", className: "h-14 w-14 shrink-0 -rotate-90" },
                        React.createElement("circle", {
                          cx: "34",
                          cy: "34",
                          r: String(donutRadius),
                          fill: "none",
                          stroke: "#FDE68A",
                          strokeWidth: "8",
                        }),
                        React.createElement("circle", {
                          cx: "34",
                          cy: "34",
                          r: String(donutRadius),
                          fill: "none",
                          stroke: "#D97706",
                          strokeWidth: "8",
                          strokeDasharray: `${principalArc} ${donutCircumference}`,
                        }),
                        React.createElement("circle", {
                          cx: "34",
                          cy: "34",
                          r: String(donutRadius),
                          fill: "none",
                          stroke: "#059669",
                          strokeWidth: "8",
                          strokeDasharray: `${penaltyArc} ${donutCircumference}`,
                          strokeDashoffset: String(-principalArc),
                        })
                      ),
                      React.createElement(
                        "div",
                        { className: "min-w-0 space-y-1 text-[10px] font-bold" },
                        React.createElement(
                          "div",
                          { className: "flex items-center gap-1.5 text-slate-800" },
                          React.createElement("span", { className: "h-2 w-2 rounded-full bg-amber-600" }),
                          t(language, "simPrincipal")
                        ),
                        React.createElement(
                          "div",
                          { className: "flex items-center gap-1.5 text-emerald-700" },
                          React.createElement("span", { className: "h-2 w-2 rounded-full bg-emerald-600" }),
                          `${t(language, "simPenalty")} (${penaltyPct}%)`
                        )
                      )
                    ),

                    // Speed Bar Visual: 45d Stall vs 5d Gemini
                    React.createElement(
                      "div",
                      { className: "flex min-w-0 flex-col justify-center space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3" },
                      React.createElement(
                        "div",
                        null,
                        React.createElement(
                          "div",
                          { className: "flex justify-between font-mono text-[10px] font-bold text-slate-500" },
                          React.createElement("span", null, t(language, "simStall")),
                          React.createElement("span", null, "45d")
                        ),
                        React.createElement(
                          "div",
                          { className: "mt-1 h-2 w-full rounded-full bg-slate-200" },
                          React.createElement("div", { className: "h-2 w-full rounded-full bg-slate-400" })
                        )
                      ),
                      React.createElement(
                        "div",
                        null,
                        React.createElement(
                          "div",
                          { className: "flex justify-between font-mono text-[10px] font-extrabold text-amber-800" },
                          React.createElement("span", null, t(language, "simGemini")),
                          React.createElement("span", null, "5d")
                        ),
                        React.createElement(
                          "div",
                          { className: "mt-1 h-2 w-full rounded-full bg-amber-100" },
                          React.createElement("div", { className: "h-2 w-[14%] rounded-full bg-amber-500" })
                        )
                      )
                    )
                  )
                )
              )
            )
          ),

          // Interactive Tabbed Product Showcase (Stripe / Ramp / Linear Style)
          React.createElement(
            "div",
            {
              onMouseEnter: () => setIsCapPaused(true),
              onMouseLeave: () => setIsCapPaused(false),
              className:
                "overflow-hidden rounded-2xl border border-amber-200/90 bg-white shadow-sm",
            },
            React.createElement(
              "style",
              null,
              "@keyframes vvCapProgress { from { width: 0%; } to { width: 100%; } }"
            ),
            React.createElement(
              "div",
              {
                className: isMobile
                  ? "flex flex-col"
                  : "grid grid-cols-1 md:grid-cols-12",
              },
              // Left / Top Navigation Rail (6 Crisp Interactive Tabs)
              React.createElement(
                "div",
                {
                  ref: capRailRef,
                  className: isMobile
                    ? "flex gap-1.5 overflow-x-auto border-b border-amber-200/70 bg-amber-50/40 p-2.5 [&::-webkit-scrollbar]:hidden [scrollbar-width:none]"
                    : "flex flex-col gap-1 border-b border-amber-200/70 bg-amber-50/40 p-3 md:col-span-5 md:border-b-0 md:border-r",
                },
                capabilities.map((cap, idx) => {
                  const isActive = idx === activeCapIdx;
                  return React.createElement(
                    "button",
                    {
                      key: cap.num,
                      ref: (el: HTMLButtonElement | null) => {
                        capTabRefs.current[idx] = el;
                      },
                      type: "button",
                      onClick: () => {
                        setIsCapPaused(true);
                        setActiveCapIdx(idx);
                      },
                      className: isMobile
                        ? "flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition " +
                          (isActive
                            ? "bg-amber-400 text-slate-950 shadow-xs"
                            : "bg-white text-slate-700 border border-amber-200/70 hover:bg-amber-100/50")
                        : "flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition " +
                          (isActive
                            ? "bg-amber-400 text-slate-950 shadow-xs"
                            : "text-slate-700 hover:bg-amber-100/50 hover:text-slate-950"),
                    },
                    React.createElement(
                      "div",
                      { className: "flex min-w-0 items-center gap-2.5" },
                      React.createElement(
                        "span",
                        {
                          className:
                            "font-mono text-[10px] font-extrabold " +
                            (isActive ? "text-amber-950" : "text-amber-700/70"),
                        },
                        cap.num
                      ),
                      React.createElement(
                        "span",
                        { className: "truncate text-xs font-bold" },
                        cap.title
                      )
                    ),
                    !isMobile
                      ? React.createElement(
                          "span",
                          {
                            className:
                              "shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider " +
                              (isActive
                                ? "bg-amber-950/10 text-amber-950"
                                : "bg-amber-100/70 text-amber-900/80"),
                          },
                          cap.tag
                        )
                      : null
                  );
                })
              ),

              // Right / Main Detail Stage
              React.createElement(
                "div",
                {
                  className: isMobile
                    ? "relative space-y-4 bg-white p-4"
                    : "relative flex flex-col justify-between space-y-5 bg-white p-5 sm:p-6 md:col-span-7",
                },
                // 2px Animated Amber Auto-Cycle Progress Bar
                React.createElement(
                  "div",
                  { className: "absolute left-0 right-0 top-0 h-[2px] w-full overflow-hidden bg-amber-100" },
                  React.createElement("div", {
                    key: activeCapIdx,
                    style: {
                      animation: isCapPaused ? "none" : "vvCapProgress 4s linear forwards",
                      width: isCapPaused ? "100%" : undefined,
                    },
                    className: "h-full bg-amber-400",
                  })
                ),
                React.createElement(
                  "div",
                  { className: "space-y-3" },
                  React.createElement(
                    "div",
                    { className: "flex flex-wrap items-center justify-between gap-2" },
                    React.createElement(
                      "div",
                      { className: "flex items-center gap-2.5" },
                      React.createElement(
                        "div",
                        {
                          className:
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-2xs",
                        },
                        React.createElement(ActiveCapIcon, { className: "h-4 w-4" })
                      ),
                      React.createElement(
                        "span",
                        {
                          className:
                            "rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-amber-900",
                        },
                        `${activeCap.num} • ${activeCap.tag}`
                      )
                    ),
                    React.createElement(
                      "span",
                      {
                        className:
                          "rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800",
                      },
                      activeCap.citation
                    )
                  ),
                  React.createElement(
                    "h2",
                    { className: "text-lg sm:text-xl font-extrabold tracking-tight text-slate-950" },
                    activeCap.title
                  ),
                  React.createElement(
                    "p",
                    { className: "text-xs sm:text-sm leading-relaxed text-slate-600" },
                    activeCap.desc
                  )
                ),

                // Compact Live Telemetry Preview Snippet
                React.createElement(
                  "div",
                  {
                    className:
                      "rounded-xl border border-amber-200/80 bg-[#FFFDF7] p-3.5 space-y-2.5",
                  },
                  React.createElement(
                    "div",
                    { className: "flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-amber-900/80" },
                    React.createElement("span", null, "LIVE ENGINE TELEMETRY"),
                    React.createElement(
                      "span",
                      { className: "inline-flex items-center gap-1 text-emerald-700" },
                      React.createElement("span", { className: "h-1.5 w-1.5 rounded-full bg-emerald-500" }),
                      "READY"
                    )
                  ),
                  React.createElement(
                    "div",
                    {
                      className: isMobile
                        ? "grid grid-cols-1 gap-2"
                        : "grid grid-cols-3 gap-2",
                    },
                    activeCap.telemetry.map((item) =>
                      React.createElement(
                        "div",
                        {
                          key: item.k,
                          className:
                            "rounded-lg border border-amber-200/70 bg-white px-2.5 py-2",
                        },
                        React.createElement(
                          "div",
                          { className: "font-mono text-[9px] font-bold uppercase tracking-wider text-amber-800/75" },
                          item.k
                        ),
                        React.createElement(
                          "div",
                          { className: "mt-0.5 truncate font-mono text-[11px] font-extrabold text-slate-900" },
                          item.v
                        )
                      )
                    )
                  )
                )
              )
            )
          ),

          // Collapsible FAQ Accordion (Clean max-w-3xl)
          React.createElement(
            "div",
            { className: "mx-auto max-w-3xl overflow-hidden rounded-2xl border border-amber-200/90 bg-white shadow-xs" },
            React.createElement(
              "button",
              {
                type: "button",
                onClick: () => setCoverFaqOpen((prev) => !prev),
                className: "flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-amber-50/50",
              },
              React.createElement(
                "span",
                { className: "flex items-center gap-2 text-xs font-extrabold text-slate-950" },
                React.createElement(HelpCircle, { className: "h-4 w-4 text-amber-600" }),
                t(language, "faqHeading")
              ),
              React.createElement(ChevronDown, {
                className:
                  "h-4 w-4 text-amber-700 transition-transform " +
                  (coverFaqOpen ? "rotate-180" : ""),
              })
            ),
            coverFaqOpen
              ? React.createElement(
                  "div",
                  { className: "border-t border-amber-100 p-3.5" },
                  React.createElement(FaqSection, { language, compact: true })
                )
              : null
          ),

          // Centered Executive Sign-In Card (Clean max-w-md)
          React.createElement(
            "div",
            { className: "mx-auto max-w-md pb-8 pt-2" },
            React.createElement(
              "div",
              { className: "space-y-3.5 rounded-2xl border border-amber-200/90 bg-white p-6 shadow-md" },
              React.createElement(
                "div",
                null,
                React.createElement(
                  "label",
                  { className: "mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600" },
                  React.createElement(Phone, { className: "h-3.5 w-3.5 text-amber-600" }),
                  t(language, "enterPhoneLabel")
                ),
                React.createElement(
                  "div",
                  { className: "flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/30 px-3 py-2 focus-within:border-amber-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-amber-200/70" },
                  React.createElement(
                    "span",
                    { className: "inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 font-mono text-xs font-extrabold text-amber-950" },
                    "🇮🇳 +91"
                  ),
                  React.createElement("input", {
                    type: "tel",
                    value: userPhone,
                    onChange: (ev: React.ChangeEvent<HTMLInputElement>) =>
                      handlePhoneChange(ev.target.value),
                    placeholder: "98765 43210",
                    className:
                      "w-full min-w-0 bg-transparent font-mono text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none",
                  })
                )
              ),
              googleClientId
                ? React.createElement(
                    "div",
                    {
                      className:
                        "relative flex w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl bg-amber-400 px-5 py-3.5 font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-500",
                    },
                    React.createElement(
                      "div",
                      {
                        className:
                          "pointer-events-none relative z-10 flex items-center justify-center gap-2.5 text-sm font-extrabold text-slate-950",
                      },
                      React.createElement(
                        "span",
                        {
                          className:
                            "flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-2xs",
                        },
                        googleSvg
                      ),
                      React.createElement("span", null, t(language, "continueGoogle")),
                      React.createElement(ArrowRight, { className: "h-4 w-4 text-slate-950" })
                    ),
                    React.createElement("div", {
                      ref: googleBtnRef,
                      className:
                        "pointer-events-auto absolute inset-0 z-20 flex scale-125 items-center justify-center opacity-[0.01]",
                    })
                  )
                : React.createElement(
                    "div",
                    { className: "space-y-2 rounded-xl border border-amber-300 bg-amber-50/80 p-3.5 text-center" },
                    React.createElement(
                    "button",
                    {
                      type: "button",
                      disabled: true,
                      className: "flex w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white/80 px-4 py-3 text-sm font-bold text-slate-400",
                    },
                    React.createElement(
                      "span",
                      { className: "flex h-6 w-6 items-center justify-center rounded-full bg-white opacity-60" },
                      googleSvg
                    ),
                    t(language, "continueGoogle"),
                    React.createElement(ArrowRight, { className: "h-4 w-4" })
                  ),
                  React.createElement(
                    "p",
                    { className: "text-[11px] leading-snug text-amber-950" },
                    "Add ",
                    React.createElement(
                      "code",
                      { className: "rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-900 border border-amber-200" },
                      "NEXT_PUBLIC_GOOGLE_CLIENT_ID"
                    ),
                    " to ",
                    React.createElement("code", { className: "font-mono font-bold" }, ".env"),
                    " & restart."
                  )
                ),
            user
              ? React.createElement(
                  "button",
                  {
                    type: "button",
                    onClick: () => setShowCover(false),
                    className:
                      "flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-amber-400 bg-white px-5 py-3 text-sm font-extrabold text-slate-950 shadow-xs transition hover:bg-amber-50",
                  },
                  t(language, "resumeCaseBtn"),
                  React.createElement(ArrowRight, { className: "h-4 w-4 text-amber-600" })
                )
              : null,
            authError
              ? React.createElement(
                  "p",
                  { className: "text-center text-[11px] font-semibold text-rose-600" },
                  authError
                )
              : null,
            React.createElement(
              "p",
              { className: "text-center text-[10px] font-medium text-slate-500" },
              t(language, "coverFooter")
            )
            )
          )
        )
      )
    );
  }
  // === NATIVE MOBILE APP WORKSTATION ===
  const disputeActive = Boolean(extraction && extraction.disputeRaised);
  const navTabs = [
    {
      num: 1 as const,
      label: t(language, "navInvoice"),
      unlocked: true,
      completed: Boolean(extraction),
      icon: FileSearch,
    },
    {
      num: 2 as const,
      label: t(language, "navCallAi"),
      unlocked: disputeActive,
      completed: Boolean(nodalEmail || terms.ticketId),
      icon: PhoneCall,
    },
    {
      num: 3 as const,
      label: t(language, "navAudit"),
      unlocked: disputeActive,
      completed: Boolean(reconciliation),
      icon: SearchCheck,
    },
    {
      num: 4 as const,
      label: t(language, "navLegalPdf"),
      unlocked: Boolean(disputeActive && reconciliation),
      completed: Boolean(legalSuite),
      icon: Gavel,
    },
  ];

  const recoveryMilestones = [
    { label: t(language, "milestone1"), done: Boolean(extraction) },
    { label: t(language, "milestone2"), done: disputeActive },
    { label: t(language, "milestone3"), done: Boolean(terms.ticketId || nodalEmail || transcript.length > 0) },
    { label: t(language, "milestone4"), done: Boolean(reconciliation) },
    { label: t(language, "milestone5"), done: Boolean(reconciliation?.refund_found || legalSuite) },
  ];
  return React.createElement(
    "div",
    { className: "vv-mobile-frame bg-slate-50" },
    React.createElement(
      "header",
      { className: "shrink-0 border-b border-slate-200 bg-white px-3.5 py-3 sm:px-7 sm:py-5" },
      React.createElement(
        "div",
        { className: "flex flex-wrap items-center justify-between gap-3" },
        React.createElement(
          "div",
          {
            role: "button",
            tabIndex: 0,
            onClick: () => setShowCover(true),
            onKeyDown: (ev: React.KeyboardEvent) => {
              if (ev.key === "Enter" || ev.key === " ") setShowCover(true);
            },
            title: t(language, "returnLandingTitle"),
            className: "flex cursor-pointer items-center gap-3 transition hover:opacity-85",
          },
          React.createElement(
            "div",
            { className: "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow-sm" },
            React.createElement(Scale, { className: "h-6 w-6 stroke-[2.4]" })
          ),
          React.createElement(
            "div",
            null,
            React.createElement("div", { className: "text-xl sm:text-2xl font-black leading-none tracking-tight text-slate-950" }, "VakeelVoice"),
            React.createElement(
              "div",
              { className: "mt-1 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-800" },
              `${t(language, "stageLabel")} ${activeStage} ${t(language, "ofFour")}`
            )
          )
        ),
        React.createElement(
          "div",
          { className: "flex flex-wrap items-center gap-1.5" },
          React.createElement(
            "button",
            {
              type: "button",
              onClick: () => setShowCover(true),
              title: t(language, "returnLandingTitle"),
              className: "inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-amber-300 hover:bg-amber-50 hover:text-slate-950",
            },
            React.createElement(Home, { className: "h-3.5 w-3.5 text-amber-700" }),
            t(language, "homeBtn")
          ),
          React.createElement(
            "button",
            {
              type: "button",
              onClick: () => setShowFaqModal(true),
              title: t(language, "faqHeading"),
              className: "inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100",
            },
            React.createElement(HelpCircle, { className: "h-3.5 w-3.5 text-amber-700" }),
            t(language, "faqBtnLabel")
          ),
          React.createElement(
            "button",
            {
              type: "button",
              onClick: resetCase,
              className: "vv-btn-primary inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs",
            },
            React.createElement(Plus, { className: "h-3.5 w-3.5" }),
            t(language, "newBtn")
          ),
          React.createElement(
            "button",
            {
              type: "button",
              onClick: handleSignOut,
              title: `${user.name} (${user.email}) — ${t(language, "signOutBtn")}`,
              className: "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800",
            },
            user.picture
              ? React.createElement("img", {
                  src: user.picture,
                  alt: user.name,
                  referrerPolicy: "no-referrer",
                  className: "h-5 w-5 rounded-full object-cover ring-1 ring-amber-300",
                })
              : React.createElement(
                  "span",
                  { className: "flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[10px] font-extrabold text-slate-950" },
                  user.initials
                ),
            React.createElement(
              "span",
              { className: isMobile ? "hidden" : "hidden max-w-[80px] truncate text-[11px] font-bold text-slate-800 sm:inline" },
              user.name.split(" ")[0]
            ),
            React.createElement(LogOut, { className: "h-3.5 w-3.5 text-slate-500" }),
            React.createElement("span", { className: "text-[11px] font-bold" }, t(language, "signOutBtn"))
          )
        )
      ),
      React.createElement(
        "div",
        { className: "mt-3 flex flex-wrap items-center justify-between gap-2.5" },
        React.createElement(
          "div",
          { className: "flex max-w-full flex-wrap items-center gap-0.5 sm:gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1 sm:p-1.5" },
          React.createElement(Globe, { className: "ml-1 mr-0.5 h-3.5 w-3.5 sm:ml-1.5 sm:h-4 sm:w-4 shrink-0 text-slate-500" }),
          LANG_OPTIONS.map((opt) =>
            React.createElement(
              "button",
              {
                key: opt.code,
                type: "button",
                onClick: () => handleLanguageChange(opt.code),
                className:
                  language === opt.code
                    ? "rounded-xl bg-amber-400 px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-sm font-extrabold leading-none text-slate-950 shadow-2xs"
                    : "rounded-xl px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-sm font-extrabold leading-none text-slate-600 hover:text-slate-900",
              },
              opt.native
            )
          )
        ),
        React.createElement(
          "div",
          { className: "flex flex-wrap items-center gap-2" },
          React.createElement(
            "button",
            {
              type: "button",
              onClick: toggleSeniorMode,
              className: seniorMode
                ? "inline-flex items-center gap-2 rounded-xl border-2 border-emerald-500 bg-emerald-50 px-3.5 py-2 text-xs sm:text-sm font-extrabold text-emerald-950 shadow-xs transition"
                : "inline-flex items-center gap-2 rounded-xl border-2 border-amber-400 bg-amber-50/70 px-3.5 py-2 text-xs sm:text-sm font-extrabold text-amber-950 shadow-2xs transition hover:bg-amber-100",
            },
            React.createElement("span", {
              className: seniorMode
                ? "h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-200"
                : "h-2.5 w-2.5 rounded-full bg-slate-300",
            }),
            React.createElement(HeartHandshake, {
              className: seniorMode ? "h-4 w-4 text-emerald-700" : "h-4 w-4 text-amber-700",
            }),
            t(language, "seniorModeToggle"),
            React.createElement(
              "span",
              {
                className: seniorMode
                  ? "rounded-md bg-emerald-600 px-1.5 py-0.5 font-mono text-[10px] font-black text-white"
                  : "rounded-md bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-black text-slate-700",
              },
              seniorMode ? "ON" : "OFF"
            )
          ),
          React.createElement(
            "span",
            { className: "rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900" },
            t(language, "rbiPill")
          )
        )
      )
    ),
    seniorMode
      ? React.createElement(
          "div",
          { className: "shrink-0 border-b border-emerald-200 bg-emerald-50/75 px-4 py-2.5" },
          React.createElement(
            "div",
            {
              className: isMobile
                ? "flex flex-col gap-2"
                : "flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between",
            },
            React.createElement(
              "div",
              { className: "flex items-center gap-1.5" },
              React.createElement(HeartHandshake, { className: "h-4 w-4 shrink-0 text-emerald-700" }),
              React.createElement(
                "span",
                { className: "text-[11px] font-extrabold text-emerald-950" },
                t(language, "guardianLabel")
              )
            ),
            React.createElement(
              "div",
              { className: isMobile ? "flex flex-col gap-2 w-full" : "flex flex-1 flex-wrap items-center gap-2 sm:justify-end" },
              React.createElement(
                "div",
                { className: "relative w-full sm:max-w-xs" },
                React.createElement("input", {
                  type: "email",
                  name: "vakeel_guardian_contact",
                  autoComplete: "off",
                  value: guardianEmail,
                  onChange: (ev: React.ChangeEvent<HTMLInputElement>) =>
                    handleGuardianEmailChange(ev.target.value),
                  placeholder: t(language, "guardianEmailPlaceholder"),
                  className:
                    "w-full rounded-lg border border-emerald-300 bg-white px-3 py-1.5 pr-8 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none",
                }),
                guardianEmail
                  ? React.createElement(
                      "button",
                      {
                        type: "button",
                        "aria-label": "Clear guardian email",
                        onClick: () => handleGuardianEmailChange(""),
                        className:
                          "absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-800",
                      },
                      React.createElement(X, { className: "h-3.5 w-3.5" })
                    )
                  : null
              ),
              React.createElement(
                "div",
                { className: "flex flex-wrap items-center gap-1.5" },
                React.createElement(
                  "button",
                  {
                    type: "button",
                    disabled: !guardianEmail.trim().includes("@"),
                    onClick: handleEmailGuardianNow,
                    className:
                      "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-400 bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45",
                  },
                  React.createElement(Mail, { className: "h-3.5 w-3.5" }),
                  t(language, "emailGuardianBtn")
                ),
                React.createElement(
                  "button",
                  {
                    type: "button",
                    onClick: handleWhatsAppGuardianAlert,
                    className:
                      "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 shadow-2xs transition hover:bg-emerald-100",
                  },
                  React.createElement(MessageCircle, { className: "h-3.5 w-3.5 text-emerald-700" }),
                  t(language, "whatsappAlertBtn")
                )
              )
            )
          )
        )
      : null,
    disputeActive
      ? React.createElement(
          "div",
          { className: "shrink-0 border-b border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-white to-emerald-50/70 px-4 py-2" },
          React.createElement(
            "div",
            { className: "flex flex-wrap items-center gap-1.5" },
            recoveryMilestones.map((m) =>
              React.createElement(
                "span",
                {
                  key: m.label,
                  className: m.done
                    ? "inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800"
                    : "inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-400",
                },
                m.done ? React.createElement(Check, { className: "h-3 w-3 text-emerald-600" }) : null,
                m.label
              )
            )
          )
        )
      : null,
    React.createElement(
      "main",
      {
        className: seniorMode
          ? "flex-1 overflow-y-auto p-3.5 space-y-4 text-[15px] sm:text-base leading-relaxed"
          : "flex-1 overflow-y-auto p-3.5 space-y-4",
      },
      activeStage === 1
        ? React.createElement(Stage1Invoice, {
            extraction,
            language,
            screenMode,
            onExtracted: (data, log) => {
              setExtraction(data);
              appendLog(log);
            },
            onUpdateExtraction: setExtraction,
            onErrorLog: appendLog,
            onProceedStage2: (shouldAutoStart?: boolean) => {
              if (shouldAutoStart) {
                setTranscript([]);
                setTerms(INITIAL_TERMS);
                setNodalEmail(null);
                if (typeof window !== "undefined" && "speechSynthesis" in window) {
                  try {
                    window.speechSynthesis.cancel();
                    const unlock = new SpeechSynthesisUtterance("");
                    unlock.volume = 0;
                    window.speechSynthesis.speak(unlock);
                  } catch {}
                }
                setAutoStartCall(true);
              } else {
                setAutoStartCall(false);
              }
              setActiveStage(2);
            },
            setGlobalBusy: setIsBusy,
          })
        : null,
      activeStage === 2 && extraction
        ? React.createElement(Stage2Negotiator, {
            extraction,
            language,
            userPhone,
            seniorMode,
            guardianEmail,
            autoStartCall,
            onAutoStartConsumed: () => setAutoStartCall(false),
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
            language,
            screenMode,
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
            language,
            user: { name: user.name, email: user.email },
            userPhone,
            seniorMode,
            guardianEmail,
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
),
    showFaqModal
      ? React.createElement(
          "div",
          {
            className: "fixed inset-0 z-[10000] flex items-end justify-center bg-slate-950/45 p-0 sm:items-center sm:p-4 backdrop-blur-[2px]",
            onClick: () => setShowFaqModal(false),
          },
          React.createElement(
            "div",
            {
              className: "flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-amber-200 bg-white shadow-2xl sm:rounded-3xl",
              onClick: (e: React.MouseEvent) => e.stopPropagation(),
            },
            React.createElement(
              "div",
              { className: "flex items-center justify-between border-b border-amber-100 bg-gradient-to-r from-amber-50/90 to-white px-4 py-3" },
              React.createElement(
                "div",
                { className: "flex items-center gap-2" },
                React.createElement(
                  "span",
                  { className: "flex h-7 w-7 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-2xs" },
                  React.createElement(HelpCircle, { className: "h-4 w-4" })
                ),
                React.createElement(
                  "span",
                  { className: "text-sm font-extrabold text-slate-950" },
                  t(language, "faqHeading")
                )
              ),
              React.createElement(
                "button",
                {
                  type: "button",
                  onClick: () => setShowFaqModal(false),
                  className: "inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 transition hover:bg-amber-50 hover:text-slate-950",
                },
                React.createElement(X, { className: "h-3.5 w-3.5" }),
                t(language, "faqClose")
              )
            ),
            React.createElement(
              "div",
              { className: "flex-1 overflow-y-auto p-3.5" },
              React.createElement(FaqSection, { language })
            )
          )
        )
      : null
);
}
