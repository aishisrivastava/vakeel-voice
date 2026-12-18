"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Hash,
  Loader2,
  Mail,
  Mic,
  MicOff,
  PhoneCall,
  PhoneForwarded,
  PhoneIncoming,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  GeminiReasoningLog,
  InvoiceExtraction,
  NegotiateResponse,
  NegotiationTerms,
  NodalOfficerEmail,
  TranscriptMessage,
} from "@/types/vakeel";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface Stage2NegotiatorProps {
  extraction: InvoiceExtraction;
  language?: "en" | "hi" | "mr" | "ta";
  transcript: TranscriptMessage[];
  setTranscript: React.Dispatch<React.SetStateAction<TranscriptMessage[]>>;
  terms: NegotiationTerms;
  setTerms: React.Dispatch<React.SetStateAction<NegotiationTerms>>;
  nodalEmail: NodalOfficerEmail | null;
  onNodalEmailDrafted: (email: NodalOfficerEmail, log: GeminiReasoningLog) => void;
  onLog: (log: GeminiReasoningLog) => void;
  onProceedStage3: () => void;
  setGlobalBusy: (busy: boolean) => void;
}

export function Stage2Negotiator({
  extraction,
  language = "en",
  transcript,
  setTranscript,
  terms,
  setTerms,
  nodalEmail,
  onNodalEmailDrafted,
  onLog,
  onProceedStage3,
  setGlobalBusy,
}: Stage2NegotiatorProps) {
  const [inputText, setInputText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeSpeaker, setActiveSpeaker] = useState<"VAKEEL_AI" | "SUPPORT_AGENT" | null>(null);
  const [isCallingGemini, setIsCallingGemini] = useState(false);
  const [isDraftingEmail, setIsDraftingEmail] = useState(false);
  const [isAutoRunning, setIsAutoRunning] = useState(false);
  const [autoStepLabel, setAutoStepLabel] = useState<string>("");
  const [callSeconds, setCallSeconds] = useState<number>(0);
  const [dtmfDigit, setDtmfDigit] = useState<string | null>(null);
  const [showTwilioInfo, setShowTwilioInfo] = useState(false);
  const [realPhone, setRealPhone] = useState("");
  const [isDialingRealPhone, setIsDialingRealPhone] = useState(false);
  const [realCallStatus, setRealCallStatus] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [dispatchToEmail, setDispatchToEmail] = useState("");
  const [isDispatchingEmail, setIsDispatchingEmail] = useState(false);
  const [emailDispatchStatus, setEmailDispatchStatus] = useState<string | null>(null);

  const openInGmail = () => {
    if (!nodalEmail) return;
    const target = dispatchToEmail.trim() || nodalEmail.toEmail;
    const url =
      "https://google.com" +
      encodeURIComponent(target) +
      "&su=" +
      encodeURIComponent(nodalEmail.subject) +
      "&body=" +
      encodeURIComponent(nodalEmail.body);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const dispatchRealEmail = async () => {
    if (!nodalEmail || isDispatchingEmail) return;
    setIsDispatchingEmail(true);
    setEmailDispatchStatus(null);
    const target = dispatchToEmail.trim() || nodalEmail.toEmail;
    try {
      const res = await fetch("/api/send-nodal-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toEmail: target,
          subject: nodalEmail.subject,
          body: nodalEmail.body,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Dispatch failed");
      if (json.mode === "GMAIL_WEB_COMPOSE" && json.gmailComposeUrl) {
        window.open(json.gmailComposeUrl, "_blank", "noopener,noreferrer");
      }
      setEmailDispatchStatus(json.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Email dispatch failed.");
    } finally {
      setIsDispatchingEmail(false);
    }
  };
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const autoAbortRef = useRef<boolean>(false);
  const fetchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    if (win.SpeechRecognition || win.webkitSpeechRecognition) {
      setSpeechSupported(true);
    }
    return () => {
      autoAbortRef.current = true;
    fetchAbortRef.current?.abort();
    setIsCallingGemini(false);
    setGlobalBusy(false);
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!isAutoRunning && !isSpeaking && !isCallingGemini) return;
    const timer = setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isAutoRunning, isSpeaking, isCallingGemini]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return m + ":" + s;
  };

  const playDtmfTone = (digit: string) => {
    setDtmfDigit(digit);
    setTimeout(() => setDtmfDigit(null), 1600);
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.frequency.value = digit === "2" ? 697 : 770;
      osc2.frequency.value = digit === "2" ? 1336 : 1209;
      gain.gain.value = 0.08;
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      setTimeout(() => {
        osc1.stop();
        osc2.stop();
        void ctx.close();
      }, 280);
    } catch {
      // Ignore audio context block if muted
    }
  };

  const speakTextAsync = (
    text: string,
    speaker: "VAKEEL_AI" | "SUPPORT_AGENT" = "VAKEEL_AI"
  ): Promise<void> => {
    return new Promise((resolve) => {
      if (
        !ttsEnabled ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        resolve();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const enVoices = voices.filter((v) =>
        v.lang.toLowerCase().startsWith("en")
      );
      if (speaker === "VAKEEL_AI") {
        const indianVoice =
          voices.find((v) => v.lang.toLowerCase().includes(language === "hi" ? "hi-in" : language === "mr" ? "mr-in" : language === "ta" ? "ta-in" : "en-in")) || enVoices.find((v) => v.lang.toLowerCase().includes("en-in")) ||
          enVoices[0];
        if (indianVoice) utterance.voice = indianVoice;
        utterance.rate = 1.06;
        utterance.pitch = 1.05;
      } else {
        const supportVoice = enVoices[1] || enVoices[0];
        if (supportVoice) utterance.voice = supportVoice;
        utterance.rate = 1.05;
        utterance.pitch = 0.88;
      }

      const safetyTimer = setTimeout(() => {
        setIsSpeaking(false);
        setActiveSpeaker(null);
        resolve();
      }, Math.min(18000, Math.max(4000, text.length * 65)));

      utterance.onstart = () => {
        setIsSpeaking(true);
        setActiveSpeaker(speaker);
      };
      utterance.onend = () => {
        clearTimeout(safetyTimer);
        setIsSpeaking(false);
        setActiveSpeaker(null);
        resolve();
      };
      utterance.onerror = () => {
        clearTimeout(safetyTimer);
        setIsSpeaking(false);
        setActiveSpeaker(null);
        resolve();
      };
      window.speechSynthesis.speak(utterance);
    });
  };

  const speakText = (text: string) => {
    void speakTextAsync(text, "VAKEEL_AI");
  };

  const triggerRealPhoneCall = async () => {
    if (!realPhone.trim() || isDialingRealPhone) return;
    setIsDialingRealPhone(true);
    setErrorMsg(null);
    setRealCallStatus(null);
    const ex = extraction as unknown as Record<string, string>;
    try {
      const res = await fetch("/api/call-merchant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toPhone: realPhone.trim(),
          merchantName: extraction.merchantName,
          orderId: ex.orderId || ex.invoiceId || "SY-ORD-884920",
          disputedAmountInr: extraction.disputedAmountInr,
          callbackBaseUrl: typeof window !== "undefined" ? window.location.origin : "",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to place outbound PSTN call.");
      }
      if (json.simulated) {
        setRealCallStatus(json.message);
        void runAutonomousCallDemo();
      } else {
        setRealCallStatus(
          "LIVE PSTN CALL RINGING " + json.to + " (Call SID: " + json.callSid + ")"
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to dial real phone."
      );
    } finally {
      setIsDialingRealPhone(false);
    }
  };

  const draftNodalEmail = async (
    latestTerms: NegotiationTerms,
    latestTranscript: TranscriptMessage[]
  ) => {
    setIsDraftingEmail(true);
    setGlobalBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/draft-nodal-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extraction,
          terms: latestTerms,
          transcript: latestTranscript,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.log) onLog(json.log);
        throw new Error(json.error || "Failed to draft Nodal Officer email.");
      }
      onNodalEmailDrafted(json.email, json.log);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to draft Nodal email."
      );
    } finally {
      setIsDraftingEmail(false);
      setGlobalBusy(false);
    }
  };

  const executeSingleTurn = async (
    utterance: string,
    currentHistory: TranscriptMessage[],
    currentTermsState: NegotiationTerms,
    waitForAudio: boolean
  ): Promise<{
    nextTranscript: TranscriptMessage[];
    nextTerms: NegotiationTerms;
  }> => {
    const clean = utterance.trim();
    const nowLabel = new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    const supportMsg: TranscriptMessage = {
      id: "msg-" + Date.now() + "-s",
      speaker: "SUPPORT_AGENT",
      text: clean,
      timestamp: nowLabel,
    };

const updatedHistory = [...currentHistory, supportMsg];
setTranscript(updatedHistory);
if (waitForAudio) {
await speakTextAsync(clean, "SUPPORT_AGENT");
}
if (clean.toLowerCase().includes("press 2")) {
playDtmfTone("2");
}
setIsCallingGemini(true);
setGlobalBusy(true);
try {
fetchAbortRef.current?.abort();
      const ctrl = new AbortController();
      fetchAbortRef.current = ctrl;
      const res = await fetch("/api/negotiate", {
        signal: ctrl.signal,
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({
extraction,
transcript: updatedHistory,
latestSupportUtterance: clean,
          currentTerms: currentTermsState,
          language,
}),
});
const json = (await res.json()) as NegotiateResponse & { error?: string };
if (!res.ok) {
if (json.log) onLog(json.log);
throw new Error(json.error || "Live negotiation turn failed.");
}
onLog(json.log);
const mergedTerms: NegotiationTerms = {
ticketId: json.extractedTerms.ticketId || currentTermsState.ticketId,
confirmedRefundAmountInr:
json.extractedTerms.confirmedRefundAmountInr ??
currentTermsState.confirmedRefundAmountInr,
slaDays: json.extractedTerms.slaDays ?? currentTermsState.slaDays,
agentName: json.extractedTerms.agentName || currentTermsState.agentName,
escalationLevel:
json.extractedTerms.escalationLevel ||
currentTermsState.escalationLevel,
negotiationStatus: json.extractedTerms.negotiationStatus,
};
setTerms(mergedTerms);
const aiMsg: TranscriptMessage = {
id: "msg-" + Date.now() + "-ai",
speaker: "VAKEEL_AI",
text: json.replyText,
timestamp: new Date().toLocaleTimeString("en-IN", {
hour: "2-digit",
minute: "2-digit",
second: "2-digit",
}),
citedRule: json.citedRule,
tacticalIntent: json.tacticalIntent,
};
const finalTranscript = [...updatedHistory, aiMsg];
setTranscript(finalTranscript);
if (waitForAudio) {
await speakTextAsync(json.replyText, "VAKEEL_AI");
} else {
speakText(json.replyText);
}
return { nextTranscript: finalTranscript, nextTerms: mergedTerms };
} finally {
setIsCallingGemini(false);
setGlobalBusy(false);
}
};
const sendSupportUtterance = async (utterance: string) => {
const clean = utterance.trim();
if (!clean || isCallingGemini || isAutoRunning) return;
setErrorMsg(null);
setInputText("");
setInterimText("");
try {
const { nextTranscript, nextTerms } = await executeSingleTurn(
clean,
transcript,
terms,
false
);
if (
nextTerms.negotiationStatus === "TERMS_SECURED" &&
nextTerms.ticketId &&
!nodalEmail
) {
await draftNodalEmail(nextTerms, nextTranscript);
}
} catch (err) {
setErrorMsg(
err instanceof Error ? err.message : "Negotiation API error."
);
}
};
const runAutonomousCallDemo = async () => {
if (isAutoRunning || isCallingGemini) return;
autoAbortRef.current = false;
setIsAutoRunning(true);
setCallSeconds(0);
setErrorMsg(null);
const amount = extraction.disputedAmountInr || 14850;
const ex = extraction as unknown as Record<string, string>;
const orderId = ex.orderId || ex.invoiceId || "SY-ORD-884920";
const callScript = [
{
label: "Turn 1/3: Navigating Merchant IVR Menu (DTMF #2)...",
utterance:
"Welcome to " +
extraction.merchantName +
" customer support. Press 1 for booking status, press 2 for refund and cancellation desk, or press 9 to repeat.",
},
{
label: "Turn 2/3: Countering Store-Credit Stall with RBI Law...",
utterance:
"Hello, this is Vikram from billing. For order " +
orderId +
", our company policy only allows a 30-day travel voucher, not a bank cash refund.",
},
{
label: "Turn 3/3: Extracting Official Ticket ID & SLA...",
utterance:
"Understood, I am escalating this to our senior grievance desk right now. Your official Grievance Ticket ID is GRV-4920-902 for a full cash refund of ₹" +
amount +
" to your original UPI account within 5 working days.",
},
];
let runningTranscript = [...transcript];
let runningTerms = { ...terms };
try {
for (const step of callScript) {
if (autoAbortRef.current) break;
setAutoStepLabel(step.label);
const result = await executeSingleTurn(
step.utterance,
runningTranscript,
runningTerms,
true
);
runningTranscript = result.nextTranscript;
runningTerms = result.nextTerms;
}
if (!autoAbortRef.current && !nodalEmail) {
setAutoStepLabel("Call #3: Locking Terms & Drafting Nodal Officer Notice...");
await draftNodalEmail(runningTerms, runningTranscript);
}
} catch (err) {
if (!(err instanceof Error && err.name === "AbortError")) { setErrorMsg(err instanceof Error ? err.message : "Autonomous call interrupted."); }
} finally {
setIsAutoRunning(false);
setAutoStepLabel("");
}
};
const stopAutonomousCall = () => {
autoAbortRef.current = true;
    fetchAbortRef.current?.abort();
    setIsCallingGemini(false);
    setGlobalBusy(false);
setIsAutoRunning(false);
setAutoStepLabel("");
setActiveSpeaker(null);
if (typeof window !== "undefined" && "speechSynthesis" in window) {
window.speechSynthesis.cancel();
}
};
const toggleMicrophone = () => {
if (isListening) {
recognitionRef.current?.stop();
setIsListening(false);
return;
}
const win = window as unknown as {
SpeechRecognition?: new () => SpeechRecognitionLike;
webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};
const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
if (!SpeechRec) {
setErrorMsg(
"Web Speech API microphone recognition is unavailable in this browser. Use Auto-Run Live Call or quick prompts below."
);
return;
}
setErrorMsg(null);
const recognition = new SpeechRec();
recognition.lang = "en-IN";
recognition.interimResults = true;
recognition.continuous = false;
recognition.onresult = (event: SpeechRecognitionEventLike) => {
let finalChunk = "";
let interimChunk = "";
for (let i = event.resultIndex; i < event.results.length; i++) {
const res = event.results[i];
if (res.isFinal) {
finalChunk += res[0].transcript;
} else {
interimChunk += res[0].transcript;
}
}
if (interimChunk) setInterimText(interimChunk);
if (finalChunk.trim()) {
setInterimText("");
void sendSupportUtterance(finalChunk.trim());
}
};
recognition.onerror = (ev) => {
setIsListening(false);
if (ev.error !== "aborted") {
setErrorMsg(
"Microphone error (" + ev.error + "). You can also type or use Auto-Run Live Call."
);
}
};
recognition.onend = () => {
setIsListening(false);
};
recognitionRef.current = recognition;
setIsListening(true);
recognition.start();
};
const handleCopyEmail = () => {
if (!nodalEmail) return;
const fullText =
"To: " +
nodalEmail.toEmail +
"\nSubject: " +
nodalEmail.subject +
"\n\n" +
nodalEmail.body;
void navigator.clipboard.writeText(fullText);
setCopiedEmail(true);
setTimeout(() => setCopiedEmail(false), 2000);
};
const quickPrompts = [
{
label: "1. IVR Menu",
text:
"Welcome to " +
extraction.merchantName +
" customer support. Press 1 for booking status, press 2 for refund and cancellation desk, or press 9 to repeat.",
},
{
label: "2. Store Credit Stall",
text: "Sir, our company policy says cancelled bookings are only eligible for a 30-day travel voucher, not a cash refund.",
},
{
label: "3. 45-Day Delay",
text: "Even if approved, bank refunds take 30 to 45 working days due to payment gateway reconciliation.",
},
{
label: "4. Relent & Issue Ticket",
text:
"Okay, please hold. I am escalating this to our senior desk. Your Grievance Ticket ID is GRV-4920-902 for a full refund of ₹" +
extraction.disputedAmountInr +
" to your original payment method within 5 working days. My name is Vikram.",
},
];
return React.createElement(
"div",
{ className: "vv-workstation-split stage-2-split" },
React.createElement(
"div",
{ className: "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" },
React.createElement(
"div",
{ className: "flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5" },
React.createElement(
"div",
null,
React.createElement(
"span",
{ className: "inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900" },
React.createElement(PhoneCall, { className: "h-3.5 w-3.5 text-amber-600" }),
"Live Gemini Call #2 — Autonomous Support Negotiator"
),
React.createElement(
"h2",
{ className: "mt-2.5 text-xl font-bold text-slate-900" },
"Stage 2: Live Voice & Chat Support Call Arena"
),
React.createElement(
"p",
{ className: "mt-1 text-sm text-slate-600" },
"Click ",
React.createElement("strong", { className: "text-slate-900" }, "Auto-Run Live Call (Hands-Free)"),
" or enter a real phone number to dial via Twilio PSTN."
)
),
React.createElement(
"div",
{ className: "flex flex-wrap items-center gap-2" },
!isAutoRunning
? React.createElement(
"button",
{
type: "button",
onClick: () => void runAutonomousCallDemo(),
disabled: isCallingGemini || isDraftingEmail,
className: "inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-300 disabled:opacity-50",
},
React.createElement(Play, { className: "h-3.5 w-3.5 fill-current" }),
"Auto-Run Live Call (Hands-Free)"
)
: React.createElement(
"button",
{
type: "button",
onClick: stopAutonomousCall,
className: "inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-500",
},
React.createElement(Square, { className: "h-3.5 w-3.5 fill-current" }),
"End Call (" + formatTimer(callSeconds) + ")"
),
React.createElement(
"button",
{
type: "button",
onClick: () => {
if (ttsEnabled && typeof window !== "undefined" && "speechSynthesis" in window) {
window.speechSynthesis.cancel();
}
setTtsEnabled((prev) => !prev);
},
className: "inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-amber-50",
},
ttsEnabled
? [
React.createElement(Volume2, { key: "v2", className: "h-3.5 w-3.5 text-amber-600" }),
isSpeaking ? "Speaking..." : "Voice TTS On",
]
: [
React.createElement(VolumeX, { key: "vx", className: "h-3.5 w-3.5 text-slate-500" }),
"Voice TTS Muted",
]
),
React.createElement(
"button",
{
type: "button",
onClick: () => setShowTwilioInfo((prev) => !prev),
className: "inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-amber-50",
},
React.createElement(PhoneIncoming, { className: "h-3.5 w-3.5 text-amber-600" }),
"Real Phone Dialer"
)
)
),
(isAutoRunning || isSpeaking || dtmfDigit) &&
React.createElement(
"div",
{ className: "mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3" },
React.createElement(
"div",
{ className: "flex items-center gap-3 text-xs font-bold text-amber-950" },
React.createElement(
"span",
{ className: "inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 font-mono text-amber-800" },
"LIVE " + formatTimer(callSeconds)
),
React.createElement(Loader2, { className: "h-4 w-4 animate-spin text-amber-600" }),
React.createElement(
"span",
null,
autoStepLabel ||
(activeSpeaker === "VAKEEL_AI"
? "VakeelVoice AI Speaking Statutory Mandate..."
: "Merchant Support Line Active...")
)
),
React.createElement(
"div",
{ className: "flex items-center gap-2" },
dtmfDigit &&
React.createElement(
"span",
{ className: "inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-bold text-amber-800 animate-pulse" },
React.createElement(Hash, { className: "h-3 w-3" }),
"DTMF KEYPAD [" + dtmfDigit + "] SENT"
),
React.createElement(
"span",
{ className: "rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-amber-900" },
activeSpeaker === "VAKEEL_AI"
? "AI Voice Output"
: activeSpeaker === "SUPPORT_AGENT"
? "Support Voice Input"
: "Gemini Processing"
)
)
),
showTwilioInfo &&
React.createElement(
"div",
{ className: "mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-slate-700 space-y-2.5" },
React.createElement(
"div",
{ className: "flex items-center justify-between" },
React.createElement("p", { className: "font-bold text-slate-900" }, "Real Outbound PSTN Phone Dialer (Twilio Voice Bridge)"),
React.createElement("span", { className: "font-mono text-[11px] text-amber-800" }, "POST /api/call-merchant")
),
React.createElement(
"div",
{ className: "flex flex-wrap items-center gap-2" },
React.createElement("input", {
type: "tel",
value: realPhone,
onChange: (e) => setRealPhone(e.target.value),
placeholder: "Enter phone number (e.g. +919876543210)",
className: "min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900",
}),
React.createElement(
"button",
{
type: "button",
onClick: () => void triggerRealPhoneCall(),
disabled: isDialingRealPhone || !realPhone.trim(),
className: "inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50",
},
React.createElement(PhoneForwarded, { className: "h-3.5 w-3.5" }),
isDialingRealPhone ? "Dialing PSTN..." : "Dial Live Phone"
)
),
realCallStatus &&
React.createElement(
"p",
{ className: "rounded-lg border border-amber-300 bg-white px-3 py-2 font-medium text-amber-900" },
realCallStatus
)
),
React.createElement(
"div",
{ className: "mt-5 grid grid-cols-2 grid-cols-2 grid-cols-2 gap-3 grid-cols-2" },
React.createElement(
"div",
{ className: "rounded-xl border border-slate-200 bg-amber-50/50 p-3" },
React.createElement("p", { className: "text-[11px] font-semibold uppercase tracking-wider text-slate-500" }, "Extracted Ticket ID"),
React.createElement("p", { className: "mt-1 font-mono text-sm font-bold text-slate-900" }, terms.ticketId || "Awaiting...")
),
React.createElement(
"div",
{ className: "rounded-xl border border-slate-200 bg-amber-50/50 p-3" },
React.createElement("p", { className: "text-[11px] font-semibold uppercase tracking-wider text-slate-500" }, "Confirmed Refund"),
React.createElement(
"p",
{ className: "mt-1 text-sm font-bold text-slate-900" },
terms.confirmedRefundAmountInr != null ? "₹" + terms.confirmedRefundAmountInr.toLocaleString("en-IN") : "Awaiting..."
)
),
React.createElement(
"div",
{ className: "rounded-xl border border-slate-200 bg-amber-50/50 p-3" },
React.createElement("p", { className: "text-[11px] font-semibold uppercase tracking-wider text-slate-500" }, "Promised SLA"),
React.createElement(
"p",
{ className: "mt-1 text-sm font-bold text-slate-900" },
terms.slaDays != null ? terms.slaDays + " working days" : "Awaiting..."
)
),
React.createElement(
"div",
{ className: "rounded-xl border border-slate-200 bg-amber-50/50 p-3" },
React.createElement("p", { className: "text-[11px] font-semibold uppercase tracking-wider text-slate-500" }, "Call Status"),
React.createElement(
"span",
{
className:
terms.negotiationStatus === "TERMS_SECURED"
? "mt-1 inline-flex items-center rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800"
: "mt-1 inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900",
},
terms.negotiationStatus
)
)
),
React.createElement(
"div",
{ className: "mt-5 max-h-[340px] space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-4" },
transcript.length === 0
? React.createElement(
"div",
{ className: "py-10 text-center" },
React.createElement(Sparkles, { className: "mx-auto h-7 w-7 text-amber-500" }),
React.createElement("p", { className: "mt-2 text-sm font-semibold text-slate-900" }, "Ready to Dial " + extraction.merchantName),
React.createElement(
"p",
{ className: "mx-auto mt-1 max-w-md text-xs text-slate-600" },
"Click ",
React.createElement("strong", { className: "text-slate-900" }, "Auto-Run Live Call (Hands-Free)"),
" above to watch VakeelVoice autonomously send DTMF tones, cite RBI rules, and secure a Ticket ID in 3 live turns."
)
)
: transcript.map((msg) => {
const isAi = msg.speaker === "VAKEEL_AI";
return React.createElement(
"div",
{ key: msg.id, className: isAi ? "flex flex-col items-start" : "flex flex-col items-end" },
React.createElement(
"div",
{
className: isAi
? "max-w-[85%] rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-slate-900 shadow-xs"
: "max-w-[85%] rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-800 shadow-xs",
},
React.createElement(
"div",
{ className: "flex items-center justify-between gap-3 text-[11px] font-bold" },
React.createElement(
"span",
{ className: isAi ? "text-amber-800" : "text-slate-600" },
isAi ? "VAKEELVOICE (AI NEGOTIATOR)" : "SUPPORT EXECUTIVE / IVR"
),
React.createElement("span", { className: "font-mono font-normal text-slate-600" }, msg.timestamp)
),
React.createElement("p", { className: "mt-1.5 text-sm leading-relaxed text-slate-900" }, msg.text),
isAi &&
(msg.citedRule || msg.tacticalIntent) &&
React.createElement(
"div",
{ className: "mt-2.5 flex flex-wrap gap-1.5 border-t border-amber-200/80 pt-2" },
msg.citedRule &&
React.createElement(
"span",
{ className: "rounded-md border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-900" },
"Rule: " + msg.citedRule
),
msg.tacticalIntent &&
React.createElement(
"span",
{ className: "rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600" },
msg.tacticalIntent
)
)
)
);
}),
interimText && React.createElement("p", { className: "text-xs italic text-slate-500" }, "Listening: " + interimText),
React.createElement("div", { ref: transcriptEndRef })
),
React.createElement(
"div",
{ className: "mt-4 space-y-3" },
React.createElement(
"div",
{ className: "flex flex-wrap items-center gap-2" },
React.createElement("span", { className: "text-xs font-medium text-slate-500" }, "Manual Support Roleplay Prompts:"),
quickPrompts.map((qp) =>
React.createElement(
"button",
{
key: qp.label,
type: "button",
disabled: isCallingGemini || isAutoRunning,
onClick: () => void sendSupportUtterance(qp.text),
className: "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50",
},
qp.label
)
)
),
React.createElement(
"form",
{
onSubmit: (e) => {
e.preventDefault();
void sendSupportUtterance(inputText);
},
className: "flex flex-wrap items-center gap-2.5",
},
React.createElement(
"button",
{
type: "button",
onClick: toggleMicrophone,
disabled: isCallingGemini || isAutoRunning,
className: isListening
? "inline-flex items-center gap-1.5 rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 transition"
: "inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-amber-50",
},
isListening
? [React.createElement(MicOff, { key: "mo", className: "h-3.5 w-3.5" }), "Stop Mic"]
: [
React.createElement(Mic, { key: "mi", className: "h-3.5 w-3.5 text-amber-600" }),
speechSupported ? "Speak as Support" : "Mic Roleplay",
]
),
React.createElement("input", {
type: "text",
value: inputText,
onChange: (e) => setInputText(e.target.value),
disabled: isCallingGemini || isAutoRunning,
placeholder: "Type Support Executive's response...",
className: "min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none",
}),
React.createElement(
"button",
{
type: "submit",
disabled: !inputText.trim() || isCallingGemini || isAutoRunning,
className: "inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50",
},
isCallingGemini
? React.createElement(Loader2, { className: "h-3.5 w-3.5 animate-spin" })
: React.createElement(Send, { className: "h-3.5 w-3.5" }),
"Send & Negotiate"
)
)
),
errorMsg &&
React.createElement(
"div",
{ className: "mt-4 flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800" },
React.createElement(ShieldAlert, { className: "h-4 w-4 shrink-0 text-rose-600" }),
React.createElement("span", null, errorMsg)
),
React.createElement(
"div",
{ className: "mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4" },
React.createElement(
"p",
{ className: "text-xs text-slate-600" },
"Once Ticket ID & SLA are captured, lock the record with a statutory Nodal Officer email."
),
React.createElement(
"button",
{
type: "button",
disabled: isDraftingEmail || isCallingGemini || isAutoRunning,
onClick: () => void draftNodalEmail(terms, transcript),
className: "inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-300 disabled:opacity-50",
},
isDraftingEmail
? [
React.createElement(Loader2, { key: "ld", className: "h-3.5 w-3.5 animate-spin" }),
"Drafting Nodal Officer Notice...",
]
: [
React.createElement(Mail, { key: "ml", className: "h-3.5 w-3.5" }),
nodalEmail ? "Regenerate Nodal Officer Email" : "Lock Terms & Draft Nodal Email (Call #3)",
]
)
)
),
nodalEmail &&
React.createElement(
"div",
{ className: "rounded-2xl border border-amber-300 bg-white p-4 shadow-sm" },
React.createElement(
"div",
{ className: "flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4" },
React.createElement(
"div",
{ className: "flex items-center gap-2.5" },
React.createElement(CheckCircle2, { className: "h-5 w-5 text-emerald-600" }),
React.createElement(
"div",
null,
React.createElement("h3", { className: "text-sm font-bold text-slate-900" }, "Statutory Nodal Officer Confirmation Dispatched"),
React.createElement(
"p",
{ className: "text-xs text-slate-600" },
"To: ",
React.createElement("span", { className: "font-mono font-semibold text-slate-900" }, nodalEmail.toEmail),
" • Subject: ",
React.createElement("span", { className: "font-semibold text-slate-800" }, nodalEmail.subject)
)
)
),
React.createElement(
"div",
{ className: "flex items-center gap-2" },
            React.createElement(
              "button",
              {
                type: "button",
                onClick: openInGmail,
                className: "inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950 transition hover:bg-amber-100",
              },
              React.createElement(Mail, { className: "h-3.5 w-3.5 text-amber-700" }),
              "Open in Gmail"
            ),
            React.createElement(
              "button",
              {
                type: "button",
                onClick: handleCopyEmail,
className: "inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-amber-50",
},
React.createElement(Copy, { className: "h-3.5 w-3.5" }),
copiedEmail ? "Copied!" : "Copy Legal Email"),
React.createElement(
"button",
{
type: "button",
onClick: onProceedStage3,
className: "inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-300",
},
"Proceed to Bank Statement Audit (Stage 3)",
React.createElement(ArrowRight, { className: "h-3.5 w-3.5" })
)
)
),
React.createElement(
"pre",
{ className: "mt-4 whitespace-pre-wrap rounded-xl border border-slate-200 bg-amber-50/40 p-4 font-sans text-xs leading-relaxed text-slate-800" },
nodalEmail.body
)
)
);
}












