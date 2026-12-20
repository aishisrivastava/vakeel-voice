"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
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
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { t, type SupportedLang } from "@/lib/i18n";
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
  userPhone?: string;
  seniorMode?: boolean;
  guardianEmail?: string;
  autoStartCall?: boolean;
  onAutoStartConsumed?: () => void;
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

type LangCode = SupportedLang;

const BCP47_LOCALE: Record<LangCode, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
  ta: "ta-IN",
};

const WAVEFORM_HEIGHTS = [
  "h-2.5",
  "h-5",
  "h-3.5",
  "h-6",
  "h-4",
  "h-7",
  "h-3",
  "h-6",
  "h-4.5",
  "h-7",
  "h-3.5",
  "h-5",
  "h-2.5",
];

type DisputeScenarioId =
  | "TRAVEL_NON_REFUND"
  | "UPI_DOUBLE_DEBIT"
  | "STORE_CREDIT_TRAP"
  | "DEFECTIVE_RETURN"
  | "UNFAIR_FEE_CUT"
  | "NODAL_DELAY_ESCALATION"
  | "UNAUTHORIZED_AUTODEBIT";

interface DisputeScenario {
  id: DisputeScenarioId;
  key: "1" | "2" | "3" | "4" | "5" | "6" | "7";
  shortLabel: string;
  title: string;
  statutoryHook: string;
  primaryExcuse: Record<
    LangCode,
    (merchant: string, orderId: string, amount: number, utrId: string) => string
  >;
}

const DISPUTE_SCENARIOS: DisputeScenario[] = [
  {
    id: "TRAVEL_NON_REFUND",
    key: "1",
    shortLabel: "Travel Non-Refund",
    title: "Cancelled Flight / Hotel Non-Refund",
    statutoryHook:
      "DGCA CAR Section 3 Series M Part II & RBI TAT Circular RBI/2019-20/67",
    primaryExcuse: {
      en: (_m, orderId, amount) =>
        `Hello, this is Rohan from L1 support. For Booking ${orderId} (₹${amount}), our airline and hotel tariff clearly states a strict non-refundable fare policy, so no cash refund can be issued.`,
      hi: (_m, orderId, amount) =>
        `नमस्ते, मैं L1 सपोर्ट से रोहन बोल रहा हूँ। बुकिंग ${orderId} (₹${amount}) पर हमारी एयरलाइन व होटल की सख्त नॉन-रिफंडेबल फेयर पॉलिसी लागू है, इसलिए नकद रिफंड नहीं मिलेगा।`,
      mr: (_m, orderId, amount) =>
        `नमस्कार, मी L1 सपोर्टमधून रोहन बोलत आहे. बुकिंग ${orderId} (₹${amount}) साठी आमच्या एअरलाइन आणि हॉटेलचे कडक नॉन-रिफंडेबल धोरण लागू आहे, त्यामुळे रोख रिफंड देता येणार नाही.`,
      ta: (_m, orderId, amount) =>
        `வணக்கம், L1 ஆதரவிலிருந்து ரோஹன் பேசுகிறேன். முன்பதிவு ${orderId} (₹${amount}) எங்கள் விமான/ஹோட்டல் பணம் திருப்பித் தரப்படாத கட்டண விதியின் கீழ் வருகிறது; எனவே ரீஃபண்ட் தர முடியாது.`,
    },
  },
  {
    id: "UPI_DOUBLE_DEBIT",
    key: "2",
    shortLabel: "Failed UPI / Debit",
    title: "Failed UPI / Double Bank Debit",
    statutoryHook:
      "RBI Harmonisation of TAT (RBI/2019-20/67, T+5 days) & ₹100/day Auto-Compensation",
    primaryExcuse: {
      en: (_m, orderId, amount, utrId) =>
        `Sir, even though ₹${amount} was debited under UTR ${utrId} for Order ${orderId}, our merchant dashboard shows payment not received. Please contact your bank; we cannot reverse this.`,
      hi: (_m, orderId, amount, utrId) =>
        `सर, भले ही ऑर्डर ${orderId} के लिए UTR ${utrId} से ₹${amount} कट गए हों, हमारे मर्चेंट डैशबोर्ड में भुगतान प्राप्त नहीं दिखा रहा है। कृपया अपने बैंक से संपर्क करें।`,
      mr: (_m, orderId, amount, utrId) =>
        `सर, ऑर्डर ${orderId} साठी UTR ${utrId} द्वारे ₹${amount} कापले गेले असले तरी आमच्या सिस्टीममध्ये पेमेंट आलेले दिसत नाही. कृपया तुमच्या बँकेशी संपर्क साधा.`,
      ta: (_m, orderId, amount, utrId) =>
        `சார், ஆர்டர் ${orderId}-க்கு UTR ${utrId} மூலம் ₹${amount} கழிக்கப்பட்டிருந்தாலும் எங்கள் கணினியில் பணம் வரவில்லை எனக் காட்டுகிறது. உங்கள் வங்கியைத் தொடர்பு கொள்ளவும்.`,
    },
  },
  {
    id: "STORE_CREDIT_TRAP",
    key: "3",
    shortLabel: "Store Credit Trap",
    title: "Forced Store-Credit / Wallet Voucher Trap",
    statutoryHook:
      "Consumer Protection (E-Commerce) Rules, 2020 Rule 4(11) banning forced credit notes",
    primaryExcuse: {
      en: (_m, orderId, amount) =>
        `For Order ${orderId}, we can only issue a 30-day expiring store-credit wallet voucher of ₹${amount}. Direct refunds to original bank or UPI accounts are disabled on our platform.`,
      hi: (_m, orderId, amount) =>
        `ऑर्डर ${orderId} के लिए हम केवल 30 दिन में समाप्त होने वाला ₹${amount} का स्टोर-क्रेडिट वॉलेट वाउचर ही दे सकते हैं। मूल बैंक या यूपीआई में रिफंड हमारे पोर्टल पर बंद है।`,
      mr: (_m, orderId, amount) =>
        `ऑर्डर ${orderId} साठी आम्ही फक्त 30 दिवसांत संपणारे ₹${amount} चे स्टोअर-क्रेडिट वॉलेट व्हाउचर देऊ शकतो. मूळ बँक किंवा यूपीआय खात्यात थेट रिफंड बंद आहे.`,
      ta: (_m, orderId, amount) =>
        `ஆர்டர் ${orderId}-க்கு 30 நாட்களில் காலாவதியாகும் ₹${amount} ஸ்டோர் கிரெடிட் வாலட் வவுச்சர் மட்டுமே வழங்க முடியும். அசல் வங்கி/UPI கணக்கிற்கு நேரடி ரீஃபண்ட் முடக்கப்பட்டுள்ளது.`,
    },
  },
  {
    id: "DEFECTIVE_RETURN",
    key: "4",
    shortLabel: "Defective Return",
    title: "Defective / Wrong Item Return Rejected",
    statutoryHook:
      "Consumer Protection Act, 2019 Section 2(47) against unfair contract terms & defective goods",
    primaryExcuse: {
      en: (_m, orderId, amount) =>
        `Regarding Order ${orderId} worth ₹${amount}, our invoice states 'goods once sold will not be taken back or refunded'. Even if the item arrived defective or wrong, returns are closed.`,
      hi: (_m, orderId, amount) =>
        `₹${amount} के ऑर्डर ${orderId} पर हमारे बिल में लिखा है कि 'बिका हुआ माल वापस या रिफंड नहीं होगा'। उत्पाद खराब या गलत होने पर भी रिटर्न बंद है।`,
      mr: (_m, orderId, amount) =>
        `₹${amount} च्या ऑर्डर ${orderId} वर आमच्या बिलात 'विकलेला माल परत घेतला जाणार नाही' असे नमूद आहे. वस्तू सदोष किंवा चुकीची असली तरी रिटर्न बंद आहे.`,
      ta: (_m, orderId, amount) =>
        `₹${amount} மதிப்புள்ள ஆர்டர் ${orderId}-க்கு 'விற்பனை செய்யப்பட்ட பொருள் திரும்பப் பெறப்படாது' என்ற விதி உள்ளது. பொருள் பழுதடைந்திருந்தாலும் திருப்பி அனுப்ப முடியாது.`,
    },
  },
  {
    id: "UNFAIR_FEE_CUT",
    key: "5",
    shortLabel: "Unfair Fee Cut",
    title: "Unfair Convenience / Cancellation Fee Cut",
    statutoryHook:
      "RBI & CCPA Guidelines prohibiting unfair 25–40% cancellation/convenience fee deductions",
    primaryExcuse: {
      en: (_m, orderId, amount) =>
        `Even if we approve cancellation for Order ${orderId} (₹${amount}), our system automatically deducts 35% hidden convenience and administrative cancellation charges before refunding.`,
      hi: (_m, orderId, amount) =>
        `ऑर्डर ${orderId} (₹${amount}) का कैंसिलेशन मंजूर करने पर भी हमारा सिस्टम स्वतः 35% सुविधा और प्रशासनिक कैंसिलेशन शुल्क काटकर ही शेष राशि लौटाएगा।`,
      mr: (_m, orderId, amount) =>
        `ऑर्डर ${orderId} (₹${amount}) चे रद्दीकरण मंजूर केले तरी आमची प्रणाली आपोआप 35% सुविधा आणि प्रशासकीय शुल्क कापून उर्वरित रक्कम देईल.`,
      ta: (_m, orderId, amount) =>
        `ஆர்டர் ${orderId} (₹${amount}) ரத்து செய்ய ஒப்புக்கொண்டாலும் எங்கள் அமைப்பு தானாகவே 35% சேவை மற்றும் ரத்து கட்டணத்தைக் கழித்துவிட்டே மீதியைத் தரும்.`,
    },
  },
  {
    id: "NODAL_DELAY_ESCALATION",
    key: "6",
    shortLabel: "30–45d Nodal Delay",
    title: "Refund Delayed Beyond 30–45 Days (Nodal Escalation)",
    statutoryHook:
      "RB-IOS 2021 & Consumer Protection (E-Commerce) Rules 2020 — Mandatory L2 Nodal Escalation & Ticket Lock",
    primaryExcuse: {
      en: (_m, orderId, amount) =>
        `For Order ${orderId} (₹${amount}), our finance team is still reconciling the gateway batch. Please wait another 30 to 45 working days; we cannot transfer you to a Senior Grievance Officer today.`,
      hi: (_m, orderId, amount) =>
        `ऑर्डर ${orderId} (₹${amount}) के लिए हमारी फाइनेंस टीम अभी गेटवे बैच मिला रही है। कृपया 30 से 45 कार्यदिवस और प्रतीक्षा करें; आज सीनियर ग्रीवांस ऑफिसर को कॉल ट्रांसफर नहीं हो सकती।`,
      mr: (_m, orderId, amount) =>
        `ऑर्डर ${orderId} (₹${amount}) साठी आमची फायनान्स टीम अजून गेटवे तपासणी करत आहे. कृपया आणखी 30 ते 45 कामकाजाचे दिवस थांबा; वरिष्ठ अधिकाऱ्याकडे कॉल ट्रान्सफर करता येणार नाही.`,
      ta: (_m, orderId, amount) =>
        `ஆர்டர் ${orderId} (₹${amount}) குறித்து எங்கள் நிதிப் பிரிவு இன்னும் சரிபார்க்கிறது. மேலும் 30 முதல் 45 வேலை நாட்கள் காத்திருக்கவும்; மூத்த குறைதீர்ப்பு அதிகாரிக்கு இணைக்க முடியாது.`,
    },
  },
  {
    id: "UNAUTHORIZED_AUTODEBIT",
    key: "7",
    shortLabel: "Unauthorized Auto-Debit",
    title: "Unauthorized Auto-Debit / Mis-Sold Charge",
    statutoryHook:
      "RBI Zero-Liability Circular (DBR.No.Leg.BC.78/09.07.005/2017-18) — 10-Day Shadow Credit Reversal",
    primaryExcuse: {
      en: (_m, orderId, amount) =>
        `Sir, the ₹${amount} auto-debit for Order ${orderId} was triggered by a recurring e-mandate on your account. Under our subscription terms, automated renewal charges are non-refundable.`,
      hi: (_m, orderId, amount) =>
        `सर, ऑर्डर ${orderId} के लिए ₹${amount} का ऑटो-डेबिट आपके खाते के ई-मैंडेट से कटा है। हमारी सब्सक्रिप्शन शर्तों के अनुसार ऑटो-रिन्यूअल शुल्क वापस नहीं होता।`,
      mr: (_m, orderId, amount) =>
        `सर, ऑर्डर ${orderId} साठी ₹${amount} चा ऑटो-डेबिट तुमच्या ई-मँडेटमधून कापला गेला आहे. आमच्या अटींनुसार स्वयंचलित नूतनीकरण शुल्क परत केले जात नाही.`,
      ta: (_m, orderId, amount) =>
        `சார், ஆர்டர் ${orderId}-க்கான ₹${amount} ஆட்டோ-டெபிட் உங்கள் இ-மேண்டேட் மூலம் கழிக்கப்பட்டது. எங்கள் விதிப்படி தானியங்கி புதுப்பிப்புக் கட்டணம் திருப்பித் தரப்படாது.`,
    },
  },
];

const DTMF_FREQUENCIES: Record<string, [number, number]> = {
  "1": [697, 1209],
  "2": [697, 1336],
  "3": [697, 1477],
  "4": [770, 1209],
  "5": [770, 1336],
  "6": [770, 1477],
  "7": [852, 1209],
  "9": [852, 1477],
  "0": [941, 1336],
};

function detectInitialScenarioId(extraction: InvoiceExtraction): DisputeScenarioId {
  const priorityText = `${extraction.userProblemStatement || ""} ${
    extraction.disputeSummary || ""
  }`.toLowerCase();
  const fullText = `${priorityText} ${extraction.merchantName || ""} ${
    extraction.paymentMethod || ""
  }`.toLowerCase();

  // Check userProblemStatement & disputeSummary FIRST
  if (/(auto-debit|autodebit|autopay|unauthorized|unauthorised|mandate|mis-sold|subscription)/.test(priorityText)) {
    return "UNAUTHORIZED_AUTODEBIT";
  }
  if (/(store credit|voucher|wallet|credit note)/.test(priorityText)) {
    return "STORE_CREDIT_TRAP";
  }
  if (/(deliver|food|domino|swiggy|zomato|defective|damaged|wrong item|broken|missing)/.test(priorityText)) {
    return "DEFECTIVE_RETURN";
  }
  if (/(double|failed upi|not received|debited twice)/.test(priorityText)) {
    return "UPI_DOUBLE_DEBIT";
  }
  if (/(fee|deduct|hidden charge|convenience)/.test(priorityText)) {
    return "UNFAIR_FEE_CUT";
  }
  if (/(delay|delayed|nodal|> 5 days|30 days|45 days|overdue)/.test(priorityText)) {
    return "NODAL_DELAY_ESCALATION";
  }
  if (/(flight|hotel|airline|airways|travel)/.test(priorityText)) {
    return "TRAVEL_NON_REFUND";
  }

  // Fallback check across merchantName & paymentMethod
  if (/(domino|swiggy|zomato|food|pizza|restaurant|order)/.test(fullText)) {
    return "DEFECTIVE_RETURN";
  }
  if (/(flight|hotel|airline|airways|indigo|vistara|makemytrip|yatra|oyo)/.test(fullText)) {
    return "TRAVEL_NON_REFUND";
  }
  if (/(upi|debit)/.test(fullText)) {
    return "UPI_DOUBLE_DEBIT";
  }
  return "DEFECTIVE_RETURN";
}

function buildDynamicIvrGreeting(merchantName: string, lang: LangCode): string {
  const greetings: Record<LangCode, string> = {
    en: `Welcome to ${merchantName} automated support. Press 1 for Travel Refunds, Press 2 for Failed UPI or Double Debit, Press 3 for Store Credit Disputes, Press 4 for Defective Returns, Press 5 for Fee Deductions, Press 6 for Nodal Escalation, or Press 9 to Repeat.`,
    hi: `${merchantName} ऑटोमेटेड सपोर्ट में स्वागत है। ट्रैवल रिफंड के लिए 1 दबाएं, फेल यूपीआई या डबल डेबिट के लिए 2 दबाएं, स्टोर क्रेडिट विवाद के लिए 3 दबाएं, खराब उत्पाद रिटर्न के लिए 4 दबाएं, अनुचित शुल्क कटौती के लिए 5 दबाएं, नोडल एस्केलेशन के लिए 6 दबाएं, या दोहराने के लिए 9 दबाएं।`,
    mr: `${merchantName} स्वयंचलित ग्राहक सेवेत स्वागत आहे. ट्रॅव्हल रिफंडसाठी 1 दाबा, फेल यूपीआय किंवा डबल डेबिटसाठी 2 दाबा, स्टोअर क्रेडिट वादासाठी 3 दाबा, सदोष वस्तू परताव्यासाठी 4 दाबा, अन्यायकारक शुल्क कपातीसाठी 5 दाबा, नोडल एस्केलेशनसाठी 6 दाबा, किंवा पुन्हा ऐकण्यासाठी 9 दाबा.`,
    ta: `${merchantName} தானியங்கி சேவைக்கு வரவேற்கிறோம். பயண ரீஃபண்டிற்கு 1-ஐ அழுத்தவும், தோல்வியடைந்த UPI அல்லது இரட்டைப் பிடித்தத்திற்கு 2-ஐ அழுத்தவும், ஸ்டோர் கிரெடிட் புகாரிற்கு 3-ஐ அழுத்தவும், பழுதடைந்த பொருள் திருப்பி அனுப்ப 4-ஐ அழுத்தவும், கட்டணக் கழிவிற்கு 5-ஐ அழுத்தவும், நோடல் மேல்முறையீட்டிற்கு 6-ஐ அழுத்தவும், மீண்டும் கேட்க 9-ஐ அழுத்தவும்.`,
  };
  return greetings[lang] || greetings.en;
}

function formatLineBreaks(text: string | undefined | null): string {
  if (!text) return "";
  return text.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").trim();
}

export function Stage2Negotiator({
  extraction,
  language = "en",
  userPhone = "",
  seniorMode = false,
  guardianEmail = "",
  autoStartCall = false,
  onAutoStartConsumed,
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
  const [isTranscribingMic, setIsTranscribingMic] = useState(false);
  const [micWarmingUp, setMicWarmingUp] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeSpeaker, setActiveSpeaker] = useState<
    "VAKEEL_AI" | "SUPPORT_AGENT" | null
  >(null);
  const [isCallingGemini, setIsCallingGemini] = useState(false);
  const [isDraftingEmail, setIsDraftingEmail] = useState(false);
  const [isLiveLoopRunning, setIsLiveLoopRunning] = useState(false);
  const [livePhaseLabel, setLivePhaseLabel] = useState<string>("");
  const [callSeconds, setCallSeconds] = useState<number>(0);
  const [dtmfDigit, setDtmfDigit] = useState<string | null>(null);
  const [selectedScenarioId, setSelectedScenarioId] = useState<DisputeScenarioId>(
    () => detectInitialScenarioId(extraction)
  );
  const [showTwilioInfo, setShowTwilioInfo] = useState(false);
  const [showIvrKeypad, setShowIvrKeypad] = useState(true);
  const [realPhone, setRealPhone] = useState(() => userPhone || "");
  const [isDialingRealPhone, setIsDialingRealPhone] = useState(false);
  const [realCallStatus, setRealCallStatus] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micChunksRef = useRef<Blob[]>([]);
  const baseTextRef = useRef<string>("");
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const autoAbortRef = useRef<boolean>(false);
  const autoStartedRef = useRef<boolean>(false);
  const callInFlightRef = useRef<boolean>(false);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const ttsEnabledRef = useRef<boolean>(ttsEnabled);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioResolveRef = useRef<(() => void) | null>(null);
  const audioPlaybackIdRef = useRef<number>(0);
  const ttsAbortRef = useRef<AbortController | null>(null);

  const stopAllAudio = () => {
    audioPlaybackIdRef.current += 1;
    if (ttsAbortRef.current) {
      try {
        ttsAbortRef.current.abort();
      } catch {
        // ignore abort error
      }
      ttsAbortRef.current = null;
    }
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
        activeAudioRef.current.onended = null;
        activeAudioRef.current.onerror = null;
      } catch {
        // ignore audio stop error
      }
      activeAudioRef.current = null;
    }
    if (activeAudioResolveRef.current) {
      const resFn = activeAudioResolveRef.current;
      activeAudioResolveRef.current = null;
      resFn();
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setActiveSpeaker(null);
  };

  useEffect(() => {
    ttsEnabledRef.current = ttsEnabled;
  }, [ttsEnabled]);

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
      recognitionRef.current?.stop();
      setIsCallingGemini(false);
      setGlobalBusy(false);
      stopAllAudio();
    };
  }, [setGlobalBusy]);

  useEffect(() => {
    if (!isLiveLoopRunning && !isSpeaking && !isCallingGemini && !isListening) {
      return;
    }
    const timer = setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isLiveLoopRunning, isSpeaking, isCallingGemini, isListening]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript, interimText]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const activeScenario =
    DISPUTE_SCENARIOS.find((s) => s.id === selectedScenarioId) ||
    DISPUTE_SCENARIOS[0];

  useEffect(() => {
    setSelectedScenarioId(detectInitialScenarioId(extraction));
  }, [
    extraction.orderId,
    extraction.merchantName,
    extraction.disputeSummary,
    extraction.userProblemStatement,
  ]);

  const playDtmfTone = (digit: string) => {
    setDtmfDigit(digit);
    setTimeout(() => setDtmfDigit(null), 1800);
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const [f1, f2] = DTMF_FREQUENCIES[digit] || [697, 1336];
      osc1.frequency.value = f1;
      osc2.frequency.value = f2;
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
      // Ignore blocked AudioContext
    }
  };

  const getLoadedVoices = (): Promise<SpeechSynthesisVoice[]> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        resolve([]);
        return;
      }
      const existing = window.speechSynthesis.getVoices();
      if (existing.length > 0) {
        resolve(existing);
        return;
      }
      const timeout = setTimeout(() => {
        resolve(window.speechSynthesis.getVoices());
      }, 600);
      window.speechSynthesis.onvoiceschanged = () => {
        clearTimeout(timeout);
        resolve(window.speechSynthesis.getVoices());
      };
    });
  };

  const speakWithWebSpeechFallback = async (
    text: string,
    speaker: "VAKEEL_AI" | "SUPPORT_AGENT",
    expectedPlaybackId: number
  ): Promise<void> => {
    if (
      !ttsEnabledRef.current ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      expectedPlaybackId !== audioPlaybackIdRef.current
    ) {
      return;
    }

    const voices = await getLoadedVoices();
    if (
      !ttsEnabledRef.current ||
      autoAbortRef.current ||
      expectedPlaybackId !== audioPlaybackIdRef.current
    ) {
      return;
    }

    return new Promise((resolve) => {
      if (expectedPlaybackId !== audioPlaybackIdRef.current) {
        resolve();
        return;
      }
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
      activeAudioResolveRef.current = resolve;

      const targetLocale = BCP47_LOCALE[language] || "en-IN";
      const targetLower = targetLocale.toLowerCase();

      // Strict native-script guard: NEVER allow an English OS voice to read ta/mr/hi text
      const nativeMatches = voices.filter((v) =>
        v.lang.toLowerCase().startsWith(language)
      );
      if (language !== "en" && nativeMatches.length === 0) {
        if (activeAudioResolveRef.current === resolve) {
          activeAudioResolveRef.current = null;
        }
        resolve();
        return;
      }

      const exactLocaleVoices = nativeMatches.filter(
        (v) =>
          v.lang.toLowerCase() === targetLower ||
          v.lang.toLowerCase().includes(targetLower)
      );
      const preferredPool =
        exactLocaleVoices.length > 0
          ? exactLocaleVoices
          : nativeMatches.length > 0
          ? nativeMatches
          : voices.filter((v) => v.lang.toLowerCase().startsWith("en"));

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLocale;

      if (speaker === "VAKEEL_AI") {
        const aiVoice = preferredPool[0] || voices[0];
        if (aiVoice) utterance.voice = aiVoice;
        utterance.rate = seniorMode ? 0.85 : 0.98;
        utterance.pitch = seniorMode ? 0.98 : 0.96;
      } else {
        const supportVoice = preferredPool[1] || preferredPool[0] || voices[0];
        if (supportVoice) utterance.voice = supportVoice;
        utterance.rate = seniorMode ? 0.88 : 1.02;
        utterance.pitch = 1.04;
      }

      const finish = () => {
        clearTimeout(safetyTimer);
        if (activeAudioResolveRef.current === resolve) {
          activeAudioResolveRef.current = null;
        }
        setIsSpeaking(false);
        setActiveSpeaker(null);
        resolve();
      };

      const safetyTimer = setTimeout(
        finish,
        Math.min(16000, Math.max(3500, text.length * 65))
      );

      utterance.onstart = () => {
        setIsSpeaking(true);
        setActiveSpeaker(speaker);
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      if (expectedPlaybackId !== audioPlaybackIdRef.current) {
        finish();
        return;
      }
      window.speechSynthesis.speak(utterance);
    });
  };

  const speakTextAsync = async (
    text: string,
    speaker: "VAKEEL_AI" | "SUPPORT_AGENT" = "VAKEEL_AI"
  ): Promise<void> => {
    if (!ttsEnabledRef.current || typeof window === "undefined") {
      return;
    }

    stopAllAudio();
    const myPlaybackId = audioPlaybackIdRef.current;
    const ttsCtrl = new AbortController();
    ttsAbortRef.current = ttsCtrl;

    try {
      const ttsRes = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language, speaker }),
        signal: ttsCtrl.signal,
      });

      if (ttsAbortRef.current === ttsCtrl) {
        ttsAbortRef.current = null;
      }

      if (myPlaybackId !== audioPlaybackIdRef.current) {
        return;
      }

      if (ttsRes.ok) {
        const ttsJson = (await ttsRes.json()) as {
          audioContent?: string;
          mimeType?: string;
          fallback?: boolean;
        };

        if (myPlaybackId !== audioPlaybackIdRef.current) {
          return;
        }

        if (
          ttsJson.audioContent &&
          !ttsJson.fallback &&
          ttsEnabledRef.current &&
          !autoAbortRef.current
        ) {
          await new Promise<void>((resolve) => {
            if (myPlaybackId !== audioPlaybackIdRef.current) {
              resolve();
              return;
            }
            const audio = new Audio(
              `data:${ttsJson.mimeType || "audio/wav"};base64,${ttsJson.audioContent}`
            );
            if (seniorMode) {
              audio.playbackRate = 0.88;
            }
            activeAudioRef.current = audio;
            activeAudioResolveRef.current = resolve;

            const done = () => {
              if (activeAudioRef.current === audio) {
                activeAudioRef.current = null;
              }
              if (activeAudioResolveRef.current === resolve) {
                activeAudioResolveRef.current = null;
              }
              setIsSpeaking(false);
              setActiveSpeaker(null);
              resolve();
            };

            audio.onplay = () => {
              if (myPlaybackId !== audioPlaybackIdRef.current) {
                try {
                  audio.pause();
                } catch {}
                done();
                return;
              }
              setIsSpeaking(true);
              setActiveSpeaker(speaker);
            };
            audio.onended = done;
            audio.onerror = done;

            audio.play().catch(() => {
              done();
            });
          });
          return;
        }
      }
    } catch {
      if (ttsAbortRef.current === ttsCtrl) {
        ttsAbortRef.current = null;
      }
      if (myPlaybackId !== audioPlaybackIdRef.current) {
        return;
      }
      // Fall back cleanly to browser Web Speech API
    }

    if (
      myPlaybackId !== audioPlaybackIdRef.current ||
      !ttsEnabledRef.current ||
      autoAbortRef.current
    ) {
      return;
    }
    await speakWithWebSpeechFallback(text, speaker, myPlaybackId);
  };

  const fetchWithTimeout = async (
    url: string,
    init: RequestInit,
    timeoutMs = 12000
  ): Promise<Response> => {
    const ctrl = new AbortController();
    fetchAbortRef.current = ctrl;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      ctrl.abort();
    }, timeoutMs);
    try {
      return await fetch(url, { ...init, signal: ctrl.signal });
    } catch (err) {
      if (timedOut) {
        throw new Error("Live call request timed out (12s). Please tap Retry.");
      }
      throw err;
    } finally {
      clearTimeout(timer);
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
      const res = await fetchWithTimeout("/api/draft-nodal-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extraction,
          terms: latestTerms,
          transcript: latestTranscript,
          language,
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
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-s`,
      speaker: "SUPPORT_AGENT",
      text: clean,
      timestamp: nowLabel,
    };

    const lastMsg = currentHistory[currentHistory.length - 1];
    const isDuplicateSupport =
      lastMsg &&
      lastMsg.speaker === "SUPPORT_AGENT" &&
      lastMsg.text.trim().toLowerCase() === clean.toLowerCase();

    const updatedHistory = isDuplicateSupport
      ? [...currentHistory]
      : [...currentHistory, supportMsg];
    setTranscript(updatedHistory);

    if (waitForAudio) {
      await speakTextAsync(clean, "SUPPORT_AGENT");
      if (autoAbortRef.current) {
        return {
          nextTranscript: updatedHistory,
          nextTerms: currentTermsState,
        };
      }
    }

    if (
      clean.toLowerCase().includes("press 1") ||
      clean.toLowerCase().includes("press 2") ||
      clean.includes("दबाएं") ||
      clean.includes("दाबा") ||
      clean.includes("அழுத்தவும்")
    ) {
      playDtmfTone(activeScenario.key);
    }

    setIsCallingGemini(true);
    setGlobalBusy(true);

    try {
      const res = await fetchWithTimeout("/api/negotiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extraction,
          transcript: updatedHistory,
          latestSupportUtterance: clean,
          currentTerms: currentTermsState,
          language,
          scenarioId: activeScenario.id,
          scenarioTitle: activeScenario.title,
          statutoryHook: activeScenario.statutoryHook,
          ivrKey: activeScenario.key,
          userProblemStatement: extraction.userProblemStatement || extraction.disputeSummary,
          seniorCitizenPriority: seniorMode,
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
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-ai`,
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
        void speakTextAsync(json.replyText, "VAKEEL_AI");
      }

      return { nextTranscript: finalTranscript, nextTerms: mergedTerms };
    } finally {
      setIsCallingGemini(false);
      setGlobalBusy(false);
    }
  };

  const sendSupportUtterance = async (utterance: string) => {
    const clean = utterance.trim();
    if (!clean || isCallingGemini || callInFlightRef.current) return;
    stopAllAudio();
    callInFlightRef.current = true;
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
        (nextTerms.negotiationStatus === "TERMS_SECURED" || nextTerms.ticketId) &&
        !nodalEmail
      ) {
        const lockedTerms: NegotiationTerms = {
          ...nextTerms,
          negotiationStatus: "TERMS_SECURED",
        };
        setTerms(lockedTerms);
        await draftNodalEmail(lockedTerms, nextTranscript);
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        setErrorMsg(
          err instanceof Error ? err.message : "Negotiation API error."
        );
      }
    } finally {
      callInFlightRef.current = false;
    }
  };

  const stopActiveTurn = () => {
    autoAbortRef.current = true;
    callInFlightRef.current = false;
    fetchAbortRef.current?.abort();
    recognitionRef.current?.stop();
    setIsListening(false);
    setIsCallingGemini(false);
    setIsLiveLoopRunning(false);
    setLivePhaseLabel("");
    setGlobalBusy(false);
    stopAllAudio();
  };

  const fetchLiveSupportPushback = async (
    turnPhase: "POLICY_PUSHBACK" | "DELAY_OR_VOUCHER_STALL" | "SUPERVISOR_TICKET_LOCK",
    history: TranscriptMessage[]
  ): Promise<string> => {
    const res = await fetchWithTimeout("/api/negotiate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "SIMULATE_SUPPORT",
        turnPhase,
        extraction,
        transcript: history,
        language,
        scenarioId: activeScenario.id,
        scenarioTitle: activeScenario.title,
        statutoryHook: activeScenario.statutoryHook,
        ivrKey: activeScenario.key,
        userProblemStatement: extraction.userProblemStatement || extraction.disputeSummary,
        seniorCitizenPriority: seniorMode,
      }),
    });
    const json = (await res.json()) as {
      supportUtterance?: string;
      log?: GeminiReasoningLog;
      error?: string;
    };
    if (!res.ok || !json.supportUtterance) {
      throw new Error(json.error || "Failed to generate live support desk response.");
    }
    if (json.log) onLog(json.log);
    return json.supportUtterance;
  };

  const startLiveAiCall = async (freshStart = false) => {
    if (callInFlightRef.current || isLiveLoopRunning || isCallingGemini) return;
    callInFlightRef.current = true;
    autoAbortRef.current = false;
    setIsLiveLoopRunning(true);
    setCallSeconds(0);
    setErrorMsg(null);

    let runningTranscript: TranscriptMessage[] = freshStart ? [] : [...transcript];
    let runningTerms: NegotiationTerms = freshStart
      ? {
          ticketId: null,
          confirmedRefundAmountInr: null,
          slaDays: null,
          agentName: null,
          escalationLevel: "L1 Support",
          negotiationStatus: "IN_PROGRESS",
        }
      : { ...terms };
    if (freshStart) {
      setTranscript([]);
      setTerms(runningTerms);
    }

    try {
      // Turn 1: Opening IVR Dial + Statutory Demand (Live Gemini)
      setLivePhaseLabel(`Turn 1/4: Dialing ${extraction.merchantName} IVR (DTMF #${activeScenario.key})...`);
      const ivrPrompt = buildDynamicIvrGreeting(extraction.merchantName, language);
      const t1 = await executeSingleTurn(ivrPrompt, runningTranscript, runningTerms, true);
      runningTranscript = t1.nextTranscript;
      runningTerms = t1.nextTerms;

      // Turns 2–4: Live Adversarial Pushback & Statutory Rebuttal (100% Live Gemini)
      const phases: Array<{
        phase: "POLICY_PUSHBACK" | "DELAY_OR_VOUCHER_STALL" | "SUPERVISOR_TICKET_LOCK";
        label: string;
      }> = [
        { phase: "POLICY_PUSHBACK", label: "Turn 2/4: Countering Merchant Policy Pushback..." },
        { phase: "DELAY_OR_VOUCHER_STALL", label: "Turn 3/4: Rejecting Voucher / Delay Stall with RBI TAT..." },
        { phase: "SUPERVISOR_TICKET_LOCK", label: "Turn 4/4: Supervisor Escalation & Grievance Ticket Lock..." },
      ];

      for (const item of phases) {
        if (autoAbortRef.current) break;
        setLivePhaseLabel(item.label);
        const liveSupportLine = await fetchLiveSupportPushback(item.phase, runningTranscript);
        if (autoAbortRef.current) break;
        const turnResult = await executeSingleTurn(
          liveSupportLine,
          runningTranscript,
          runningTerms,
          true
        );
        runningTranscript = turnResult.nextTranscript;
        runningTerms = turnResult.nextTerms;
      }

      if (!autoAbortRef.current) {
        const finalizedTerms: NegotiationTerms = {
          ...runningTerms,
          confirmedRefundAmountInr:
            runningTerms.confirmedRefundAmountInr ?? extraction.disputedAmountInr,
          slaDays: runningTerms.slaDays ?? 5,
          negotiationStatus: "TERMS_SECURED",
        };
        setTerms(finalizedTerms);
        if (!nodalEmail) {
          setLivePhaseLabel("Drafting Timestamped Statutory Nodal Officer Confirmation Email...");
          await draftNodalEmail(finalizedTerms, runningTranscript);
        }
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        setErrorMsg(err instanceof Error ? err.message : "Live AI negotiation interrupted.");
      }
    } finally {
      callInFlightRef.current = false;
      setIsLiveLoopRunning(false);
      setLivePhaseLabel("");
    }
  };

  useEffect(() => {
    if (!autoStartCall) {
      autoStartedRef.current = false;
      return;
    }
    if (extraction && !isLiveLoopRunning && !autoStartedRef.current) {
      autoStartedRef.current = true;
      onAutoStartConsumed?.();
      void startLiveAiCall(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartCall, extraction]);

  const toggleMicrophone = async () => {
    if (isLiveLoopRunning) {
      stopActiveTurn();
    }
    if (isListening && mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      setIsListening(false);
      setMicWarmingUp(false);
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    stopAllAudio();
    setErrorMsg(null);

    // Primary Path: Real Gemini Multimodal Audio Transcription via MediaRecorder
    if (
      typeof window !== "undefined" &&
      typeof MediaRecorder !== "undefined" &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = stream;
        micChunksRef.current = [];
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
            micChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = () => {
          micStreamRef.current?.getTracks().forEach((tr) => tr.stop());
          micStreamRef.current = null;
          const mimeType = recorder.mimeType || preferredMime || "audio/webm";
          const blob = new Blob(micChunksRef.current, { type: mimeType });
          micChunksRef.current = [];
          mediaRecorderRef.current = null;
          if (blob.size < 400) return;

          setIsTranscribingMic(true);
          const reader = new FileReader();
          reader.onloadend = () => {
            const raw = String(reader.result || "");
            const audioBase64 = raw.includes(",") ? raw.slice(raw.indexOf(",") + 1) : raw;
            void (async () => {
              try {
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
                  throw new Error(json.error || "Audio transcription failed.");
                }
                const clean = json.transcript.trim();
                if (clean) {
                  setInputText(clean);
                  void sendSupportUtterance(clean);
                }
              } catch (err) {
                setErrorMsg(
                  err instanceof Error ? err.message : "Audio transcription failed."
                );
              } finally {
                setIsTranscribingMic(false);
              }
            })();
          };
          reader.readAsDataURL(blob);
        };

        mediaRecorderRef.current = recorder;
        setMicWarmingUp(true);
        setIsListening(true);
        recorder.start(250);
        setTimeout(() => setMicWarmingUp(false), 100);
        return;
      } catch {
        setErrorMsg("Microphone permission denied. Please allow mic access or type below.");
        setIsListening(false);
        setMicWarmingUp(false);
        return;
      }
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg(
        "Web Speech API microphone recognition is unavailable in this browser. Use Start Autonomous Call or the objection chips below."
      );
      return;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setErrorMsg(null);
    baseTextRef.current = "";
    const recognition = new SpeechRec();
    recognition.lang = BCP47_LOCALE[language] || "en-IN";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interimChunk = "";
      let committedNewFinal = false;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res?.[0]?.transcript?.trim() || "";
        if (!piece) continue;
        if (res.isFinal) {
          baseTextRef.current = [baseTextRef.current, piece].filter(Boolean).join(" ");
          committedNewFinal = true;
        } else {
          interimChunk = [interimChunk, piece].filter(Boolean).join(" ");
        }
      }
      setInterimText([baseTextRef.current, interimChunk].filter(Boolean).join(" "));
      if (committedNewFinal && baseTextRef.current.trim()) {
        const finalUtterance = baseTextRef.current.trim();
        baseTextRef.current = "";
        setInterimText("");
        void sendSupportUtterance(finalUtterance);
      }
    };
    recognition.onerror = (ev) => {
      setIsListening(false);
      if (ev.error !== "aborted") {
        setErrorMsg(
          `Microphone error (${ev.error}). You can also type or click an objection chip.`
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
          orderId: ex.orderId || ex.invoiceId || "",
          disputedAmountInr: extraction.disputedAmountInr,
          callbackBaseUrl:
            typeof window !== "undefined" ? window.location.origin : "",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to place outbound PSTN call.");
      }
      if (json.simulated) {
        setRealCallStatus(json.message);
      } else {
        setRealCallStatus(
          `LIVE PSTN CALL RINGING ${json.to} (Call SID: ${json.callSid})`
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

  const rawFormattedEmailBody = formatLineBreaks(nodalEmail?.body);
  const formattedEmailBody = userPhone.trim()
    ? rawFormattedEmailBody.replace(
        /\+?91[-\s]?98765[-\s]?43210|9876543210/g,
        userPhone.trim().startsWith("+")
          ? userPhone.trim()
          : `+91 ${userPhone.trim()}`
      )
    : rawFormattedEmailBody;

  const openInGmail = () => {
    if (!nodalEmail) return;
    const ccParam = guardianEmail.trim()
      ? "&cc=" + encodeURIComponent(guardianEmail.trim())
      : "";
    const url =
      "https://mail.google.com/mail/?view=cm&fs=1&to=" +
      encodeURIComponent(nodalEmail.toEmail) +
      ccParam +
      "&su=" +
      encodeURIComponent(nodalEmail.subject) +
      "&body=" +
      encodeURIComponent(formattedEmailBody);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleCopyEmail = () => {
    if (!nodalEmail) return;
    const fullText = `To: ${nodalEmail.toEmail}\nSubject: ${nodalEmail.subject}\n\n${formattedEmailBody}`;
    void navigator.clipboard.writeText(fullText);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  const handleDtmfKeyPress = (digit: string) => {
    playDtmfTone(digit);
    if (digit === "9") {
      if (!isCallingGemini) {
        void sendSupportUtterance(
          buildDynamicIvrGreeting(extraction.merchantName, language)
        );
      }
      return;
    }
    if (digit === "0") {
      setSelectedScenarioId("NODAL_DELAY_ESCALATION");
      return;
    }
    const matched = DISPUTE_SCENARIOS.find((s) => s.key === digit);
    if (matched) {
      setSelectedScenarioId(matched.id);
    }
  };

  const ivrGreetingLive = buildDynamicIvrGreeting(
    extraction.merchantName,
    language
  );
  const scenarioExcuseLive = activeScenario.primaryExcuse[language](
    extraction.merchantName,
    extraction.orderId || "",
    extraction.disputedAmountInr || 0,
    extraction.utrId || ""
  );

  const objectionChipsByLang: Record<
    LangCode,
    Array<{ label: string; text: string }>
  > = {
    en: [
      {
        label: `6-Option IVR (Key #${activeScenario.key})`,
        text: ivrGreetingLive,
      },
      {
        label: activeScenario.shortLabel,
        text: scenarioExcuseLive,
      },
      {
        label: "Store Credit Offer",
        text: `We can only issue a 30-day wallet voucher for ₹${extraction.disputedAmountInr}, not a bank cash refund.`,
      },
      {
        label: "45-Day Delay",
        text: "Payment gateway reconciliation takes 30 to 45 working days; we cannot speed up bank settlement.",
      },
      {
        label: "Convenience Fee Cut",
        text: "Even if we approve a refund, we will deduct 25% convenience and administrative cancellation fees.",
      },
    ],
    hi: [
      {
        label: `6-Option IVR (Key #${activeScenario.key})`,
        text: ivrGreetingLive,
      },
      {
        label: activeScenario.shortLabel,
        text: scenarioExcuseLive,
      },
      {
        label: "Store Credit Offer",
        text: `₹${extraction.disputedAmountInr} के लिए केवल 30 दिनों का वॉलेट वाउचर मिलेगा, बैंक खाते में नकद रिफंड नहीं।`,
      },
      {
        label: "45-Day Delay",
        text: "पेमेंट गेटवे प्रक्रिया के कारण बैंक रिफंड में 30 से 45 कार्यदिवस लगेंगे।",
      },
      {
        label: "Convenience Fee Cut",
        text: "रिफंड मंजूर करने पर भी हम 25% सुविधा और प्रशासनिक शुल्क काटेंगे।",
      },
    ],
    mr: [
      {
        label: `6-Option IVR (Key #${activeScenario.key})`,
        text: ivrGreetingLive,
      },
      {
        label: activeScenario.shortLabel,
        text: scenarioExcuseLive,
      },
      {
        label: "Store Credit Offer",
        text: `₹${extraction.disputedAmountInr} साठी फक्त 30 दिवसांचे वॉलेट व्हाउचर मिळेल, रोख रिफंड नाही.`,
      },
      {
        label: "45-Day Delay",
        text: "पेमेंट गेटवे प्रक्रियेमुळे बँक रिफंडला 30 ते 45 कामकाजाचे दिवस लागतील.",
      },
      {
        label: "Convenience Fee Cut",
        text: "रिफंड मंजूर झाला तरी आम्ही 25% सुविधा आणि प्रशासकीय शुल्क कापून घेऊ.",
      },
    ],
    ta: [
      {
        label: `6-Option IVR (Key #${activeScenario.key})`,
        text: ivrGreetingLive,
      },
      {
        label: activeScenario.shortLabel,
        text: scenarioExcuseLive,
      },
      {
        label: "Store Credit Offer",
        text: `₹${extraction.disputedAmountInr}-க்கு 30 நாள் வாலட் வவுச்சர் மட்டுமே வழங்கப்படும், வங்கி ரீஃபண்ட் இல்லை.`,
      },
      {
        label: "45-Day Delay",
        text: "பேமெண்ட் கேட்வே சரிபார்ப்புக்கு 30 முதல் 45 வேலை நாட்கள் ஆகும்.",
      },
      {
        label: "Convenience Fee Cut",
        text: "ரீஃபண்ட் வழங்கினாலும் 25% சேவை மற்றும் நிர்வாகக் கட்டணம் கழிக்கப்படும்.",
      },
    ],
  };

  const objectionChips =
    objectionChipsByLang[language] || objectionChipsByLang.en;

  const latestAiMessage = [...transcript]
    .reverse()
    .find((m) => m.speaker === "VAKEEL_AI");

  const legalStatusLabel =
    terms.negotiationStatus === "TERMS_SECURED"
      ? t(language, "s2StatusLocked")
      : terms.negotiationStatus === "HOSTILE_REFUSAL"
      ? t(language, "s2StatusEscalating")
      : t(language, "s2StatusNegotiating");

  const isCallActive = isLiveLoopRunning || isSpeaking || isCallingGemini || isListening;

  const dedupedTranscript = transcript.filter((msg, idx, arr) => {
    if (idx === 0) return true;
    const prev = arr[idx - 1];
    return !(
      prev.speaker === msg.speaker &&
      prev.text.trim().toLowerCase() === msg.text.trim().toLowerCase()
    );
  });

  return (
    <div className="vv-workstation-split stage-2-split space-y-4">
      {/* Executive 2-Column AI Legal Call Console (Left 5 cols: Controls/Telemetry/Keypad, Right 7 cols: Transcript/HUD/Input) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT COLUMN (5 cols) */}
        <div className="space-y-4 rounded-2xl border border-amber-200/90 bg-white p-4 shadow-sm lg:col-span-5">
          {/* 1. Live Call Status & Audio Waveform Card */}
          <div className="rounded-2xl border border-amber-300/80 bg-gradient-to-br from-amber-50 via-white to-yellow-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-xs ${
                  isCallActive
                    ? "bg-amber-400 text-slate-950 ring-4 ring-amber-200/70"
                    : "bg-amber-100 text-amber-800 border border-amber-300"
                }`}
              >
                <PhoneCall className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-base font-extrabold text-slate-950">
                    {extraction.merchantName}
                  </span>
                  <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                    {BCP47_LOCALE[language]}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono font-bold ${
                      isCallActive ? "text-emerald-700" : "text-slate-500"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isCallActive
                          ? "bg-emerald-500 animate-pulse"
                          : "bg-slate-300"
                      }`}
                    />
                    {formatTimer(callSeconds)}
                  </span>
                  <span>•</span>
                  <span className="truncate font-medium">
                    {livePhaseLabel ||
                      (isListening
                        ? `Listening Live (${BCP47_LOCALE[language]})...`
                        : isSpeaking
                        ? activeSpeaker === "VAKEEL_AI"
                          ? "VakeelVoice Counsel Speaking..."
                          : "Merchant Support Executive Speaking..."
                        : isCallingGemini
                        ? t(language, "s2NegotiatingTerms")
                        : t(language, "s2CallReady"))}
                  </span>
                </div>
              </div>
            </div>

            {/* Animated Golden Audio Waveform */}
            <div className="flex items-center gap-1 rounded-xl border border-amber-200 bg-white/90 px-3 py-2 shadow-2xs">
              {WAVEFORM_HEIGHTS.map((h, idx) => (
                <span
                  key={idx}
                  style={{
                    animationDelay: `${(idx % 5) * 120}ms`,
                  }}
                  className={`w-1 rounded-full transition-all ${
                    isSpeaking || isListening
                      ? `${h} bg-amber-500 animate-pulse`
                      : isCallingGemini
                      ? "h-3 bg-amber-300 animate-pulse"
                      : "h-2 bg-amber-200"
                  }`}
                />
              ))}
              {dtmfDigit ? (
                <span className="ml-2 inline-flex items-center gap-0.5 rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-slate-950">
                  <Hash className="h-2.5 w-2.5" />
                  {dtmfDigit}
                </span>
              ) : null}
            </div>
          </div>

          {/* Primary Real-Time Live Voice Call Action Buttons */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-amber-200/70 pt-3">
            {!isLiveLoopRunning ? (
              <button
                type="button"
                onClick={() => void startLiveAiCall()}
                disabled={isCallingGemini || isDraftingEmail}
                className="vv-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {t(language, "s2StartLiveAiCall")}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopActiveTurn}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-500"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                {t(language, "s2EndCall")} ({formatTimer(callSeconds)})
              </button>
            )}

            <button
              type="button"
              onClick={() => void toggleMicrophone()}
              disabled={isCallingGemini || isDraftingEmail || isTranscribingMic}
              className={
                isListening
                  ? "inline-flex animate-pulse items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-500"
                  : "inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:bg-amber-50 disabled:opacity-50"
              }
            >
              {isTranscribingMic ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
                  Transcribing...
                </>
              ) : isListening ? (
                <>
                  <MicOff className="h-3.5 w-3.5" />
                  {micWarmingUp ? "Mic Ready — Speak Now" : "Listening... Tap to Stop"}
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5 text-amber-600" />
                  {speechSupported
                    ? `${t(language, "s2SpeakBtn")} Live (${BCP47_LOCALE[language]})`
                    : `${t(language, "s2SpeakBtn")} Live`}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (ttsEnabled) {
                  stopAllAudio();
                }
                setTtsEnabled((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-amber-50"
            >
              {ttsEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-amber-600" />
                  {t(language, "s2AudioOn")}
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                  {t(language, "s2AudioOff")}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowTwilioInfo((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-amber-400 hover:bg-amber-50"
            >
              <PhoneIncoming className="h-3.5 w-3.5 text-amber-600" />
              {t(language, "s2PstnDialer")}
            </button>
          </div>

          {showTwilioInfo ? (
            <div className="mt-3 space-y-2 rounded-xl border border-amber-200 bg-white p-3 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <p className="font-bold text-slate-900">
                  {t(language, "s2DialerTitle")}
                </p>
                <span className="font-mono text-[10px] text-amber-800">
                  Encrypted Voice Bridge
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="tel"
                  value={realPhone}
                  onChange={(e) => setRealPhone(e.target.value)}
                  placeholder={t(language, "s2DialerPlaceholder")}
                  className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => void triggerRealPhoneCall()}
                  disabled={isDialingRealPhone || !realPhone.trim()}
                  className="vv-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs disabled:opacity-50"
                >
                  <PhoneForwarded className="h-3.5 w-3.5" />
                  {isDialingRealPhone
                    ? t(language, "s2Dialing")
                    : t(language, "s2DialBtn")}
                </button>
              </div>
              {realCallStatus ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 font-medium text-amber-900">
                  {realCallStatus}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* 1b. Collapsible IVR Keypad & Dispute Scenario Accordion (Collapsed Once Call Starts) */}
        <div className="rounded-xl border border-amber-200/90 bg-amber-50/35 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowIvrKeypad((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-amber-50"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <Hash className="h-3.5 w-3.5 shrink-0 text-amber-700" />
              <span className="truncate font-mono text-[11px] font-extrabold uppercase tracking-wider text-amber-950">
                {t(language, "s2IvrAccordionTitle")}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                #{activeScenario.key} • {t(language, `s2Sc${activeScenario.key}`)}
              </span>
              <ChevronDown
                className={`h-4 w-4 text-amber-700 transition-transform ${
                  showIvrKeypad ? "rotate-180" : ""
                }`}
              />
            </div>
          </button>

          {showIvrKeypad ? (
            <div className="space-y-2.5 border-t border-amber-200/70 p-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DISPUTE_SCENARIOS.map((sc) => {
                  const isSelected = sc.id === activeScenario.id || dtmfDigit === sc.key;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => handleDtmfKeyPress(sc.key)}
                      className={
                        isSelected
                          ? "flex min-h-[48px] min-w-0 items-center gap-2.5 rounded-xl border border-amber-500 bg-amber-400/95 px-3 py-2 text-left text-slate-950 shadow-2xs transition"
                          : "flex min-h-[48px] min-w-0 items-center gap-2.5 rounded-xl border border-amber-200 bg-white px-3 py-2 text-left text-slate-800 transition hover:border-amber-400 hover:bg-amber-50"
                      }
                    >
                      <span
                        className={
                          isSelected
                            ? "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-950 font-mono text-[11px] font-extrabold text-amber-300"
                            : "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 font-mono text-[11px] font-extrabold text-amber-900"
                        }
                      >
                        {sc.key}
                      </span>
                      <span className="min-w-0 flex-1 break-words text-[11px] font-bold leading-snug">
                        {t(language, `s2Sc${sc.key}`)}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => handleDtmfKeyPress("9")}
                  disabled={isCallingGemini}
                  className={
                    dtmfDigit === "9"
                      ? "flex min-h-[48px] min-w-0 items-center gap-2 rounded-xl border border-amber-500 bg-amber-400/95 px-2.5 py-2 text-left text-slate-950 shadow-2xs transition disabled:opacity-50"
                      : "flex min-h-[48px] min-w-0 items-center gap-2 rounded-xl border border-amber-200 bg-white px-2.5 py-2 text-left text-slate-800 transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50"
                  }
                >
                  <span
                    className={
                      dtmfDigit === "9"
                        ? "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-950 font-mono text-[11px] font-extrabold text-amber-300"
                        : "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 font-mono text-[11px] font-extrabold text-amber-900"
                    }
                  >
                    9
                  </span>
                  <span className="min-w-0 flex-1 break-words text-[11px] font-bold leading-snug">
                    {t(language, "s2Sc9")}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDtmfKeyPress("0")}
                  disabled={isCallingGemini}
                  className={
                    dtmfDigit === "0"
                      ? "flex min-h-[48px] min-w-0 items-center gap-2 rounded-xl border border-amber-500 bg-amber-400/95 px-2.5 py-2 text-left text-slate-950 shadow-2xs transition disabled:opacity-50"
                      : "flex min-h-[48px] min-w-0 items-center gap-2 rounded-xl border border-amber-200 bg-white px-2.5 py-2 text-left text-slate-800 transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50"
                  }
                >
                  <span
                    className={
                      dtmfDigit === "0"
                        ? "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-950 font-mono text-[11px] font-extrabold text-amber-300"
                        : "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 font-mono text-[11px] font-extrabold text-amber-900"
                    }
                  >
                    0
                  </span>
                  <span className="min-w-0 flex-1 break-words text-[11px] font-bold leading-snug">
                    {t(language, "s2Sc0")}
                  </span>
                </button>
              </div>

              <p className="min-w-0 break-words border-t border-amber-200/70 pt-2 text-[11px] leading-snug text-slate-700">
                <span className="font-bold text-slate-950">
                  {t(language, "s2Mandate")}
                </span>{" "}
                {activeScenario.statutoryHook}
              </p>
            </div>
          ) : null}
        </div>

        {/* 2. Executive Extracted Call Telemetry Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="min-w-0 rounded-xl border border-slate-200 bg-amber-50/40 p-3">
            <p className="break-words text-[10px] font-bold uppercase tracking-wider leading-snug text-slate-500">
              {t(language, "s2TicketLabel")}
            </p>
            <p className="mt-1 min-w-0 break-words font-mono text-xs sm:text-sm font-extrabold leading-snug text-slate-950">
              {terms.ticketId || t(language, "s2PendingCallLock")}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-amber-50/40 p-3">
            <p className="break-words text-[10px] font-bold uppercase tracking-wider leading-snug text-slate-500">
              {t(language, "s2RefundLabel")}
            </p>
            <p className="mt-1 min-w-0 break-words font-mono text-xs sm:text-sm font-extrabold leading-snug text-emerald-700 tabular-nums">
              {terms.confirmedRefundAmountInr != null
                ? `₹${terms.confirmedRefundAmountInr.toLocaleString("en-IN")}`
                : `₹${extraction.disputedAmountInr.toLocaleString("en-IN")} ${t(language, "s2ClaimedSuffix")}`}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-amber-50/40 p-3">
            <p className="break-words text-[10px] font-bold uppercase tracking-wider leading-snug text-slate-500">
              {t(language, "s2SlaLabel")}
            </p>
            <p className="mt-1 min-w-0 break-words font-mono text-xs sm:text-sm font-extrabold leading-snug text-amber-900">
              {terms.slaDays != null
                ? `${terms.slaDays} ${t(language, "s2WorkingDays")}`
                : t(language, "s2T5Mandate")}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-amber-50/40 p-3">
            <p className="break-words text-[10px] font-bold uppercase tracking-wider leading-snug text-slate-500">
              {t(language, "s2StatusLabel")}
            </p>
            <span
              className={`mt-1 inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold leading-snug break-words ${
                terms.negotiationStatus === "TERMS_SECURED"
                  ? "border border-emerald-300 bg-emerald-100 text-emerald-800"
                  : terms.negotiationStatus === "HOSTILE_REFUSAL"
                  ? "border border-rose-300 bg-rose-100 text-rose-800"
                  : "border border-amber-300 bg-amber-100 text-amber-900"
              }`}
            >
              {terms.negotiationStatus === "TERMS_SECURED" ? (
                <ShieldCheck className="h-3 w-3 shrink-0" />
              ) : null}
              <span className="min-w-0 break-words">
                {transcript.length === 0 && terms.negotiationStatus === "IN_PROGRESS"
                  ? "Ready"
                  : legalStatusLabel}
              </span>
            </span>
          </div>
        </div>

        {/* 3. Active Statutory Defense Summary (Left Column Footer) */}
        <div className="rounded-xl border border-amber-300/90 bg-gradient-to-r from-amber-50 via-white to-amber-50/70 px-3.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Scale className="h-4 w-4 text-amber-700" />
              <span className="font-mono text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
                {t(language, "s2ActiveDefense")}
              </span>
            </div>
            <span className="rounded-full border border-amber-300 bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-900">
              {latestAiMessage?.tacticalIntent || activeScenario.title}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
            <span className="font-semibold text-slate-950">
              {t(language, "s2ActiveCitation")}{" "}
            </span>
            {latestAiMessage?.citedRule || activeScenario.statutoryHook}
          </p>
        </div>
        </div>

        {/* RIGHT COLUMN (7 cols): Live Call Transcript, AdversarialTacticHUD, Voice/Text Bar */}
        <div className="flex flex-col space-y-4 rounded-2xl border border-amber-200/90 bg-white p-4 shadow-sm lg:col-span-7">
        {/* 4. Live Call Transcript Feed */}
        <div className="min-h-[300px] max-h-[420px] flex-1 space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          {dedupedTranscript.length === 0 ? (
            <div className="py-10 text-center">
              <Sparkles className="mx-auto h-7 w-7 text-amber-500" />
              <p className="mt-2 text-sm font-bold text-slate-900">
                {t(language, "s2ReadyTitle")} {extraction.merchantName}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                {t(language, "s2ReadySub")}
              </p>
            </div>
          ) : (
            dedupedTranscript.map((msg) => {
              const isAi = msg.speaker === "VAKEEL_AI";
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isAi ? "items-start" : "items-end"
                  }`}
                >
                  <div
                    className={`max-w-[86%] rounded-2xl px-4 py-3 text-slate-900 shadow-2xs ${
                      isAi
                        ? "rounded-tl-sm border border-amber-300 bg-amber-50"
                        : "rounded-tr-sm border border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-wider">
                      <span
                        className={isAi ? "text-amber-900" : "text-slate-500"}
                      >
                        {isAi
                          ? t(language, "s2CounselSpeaker")
                          : t(language, "s2SupportSpeaker")}
                      </span>
                      <span className="font-mono font-normal text-slate-500">
                        {msg.timestamp}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-900">
                      {msg.text}
                    </p>
                    {isAi && (msg.citedRule || msg.tacticalIntent) ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-amber-200/80 pt-2">
                        {msg.citedRule ? (
                          <span className="rounded-md border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                            Rule: {msg.citedRule}
                          </span>
                        ) : null}
                        {msg.tacticalIntent ? (
                          <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600">
                            {msg.tacticalIntent}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
          {interimText ? (
            <p className="text-right text-xs italic text-amber-800">
              Listening ({BCP47_LOCALE[language]}): &ldquo;{interimText}&rdquo;
            </p>
          ) : null}
          {isCallingGemini ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
              {t(language, "s2NegotiatingTerms")}
            </div>
          ) : null}
          <div ref={transcriptEndRef} />
        </div>

        {/* Senior Citizen Plain-Language Zero-Jargon Summary Card */}
        {seniorMode ? (
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-900">
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
                {t(language, "s2PlainSummaryTitle")}
              </span>
              <button
                type="button"
                onClick={() => {
                  const amt = (terms.confirmedRefundAmountInr ?? extraction.disputedAmountInr).toLocaleString("en-IN");
                  const ticket = terms.ticketId || "pending confirmation";
                  const sla = terms.slaDays ?? 5;
                  const summaryByLang: Record<LangCode, string> = {
                    en: `Do not worry—VakeelVoice is handling your ₹${amt} refund with ${extraction.merchantName} under RBI Senior Citizen Priority rules. Your reference ticket is ${ticket}, and your bank refund is expected within ${sla} working days.`,
                    hi: `चिंता न करें—VakeelVoice आपके ₹${amt} के रिफंड के लिए ${extraction.merchantName} से RBI वरिष्ठ नागरिक प्राथमिकता नियम के तहत बात कर रहा है। आपका टिकट नंबर ${ticket} है और ${sla} कार्यदिवसों में पैसा बैंक खाते में आना तय है।`,
                    mr: `काळजी करू नका—VakeelVoice तुमच्या ₹${amt} रिफंडसाठी ${extraction.merchantName} सोबत RBI ज्येष्ठ नागरिक प्राधान्य नियमांनुसार पाठपुरावा करत आहे. तुमचा तिकीट क्रमांक ${ticket} असून ${sla} कामकाजाच्या दिवसांत पैसे जमा होतील.`,
                    ta: `கவலைப்பட வேண்டாம்—உங்கள் ₹${amt} ரீஃபண்டிற்காக ${extraction.merchantName} நிறுவனத்துடன் RBI மூத்த குடிமக்கள் முன்னுரிமை விதியின் கீழ் VakeelVoice பேசுகிறது. உங்கள் டிக்கெட் எண் ${ticket}; ${sla} வேலை நாட்களில் பணம் திரும்ப வரும்.`,
                  };
                  void speakTextAsync(summaryByLang[language] || summaryByLang.en, "VAKEEL_AI");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
              >
                <Volume2 className="h-3.5 w-3.5 text-emerald-700" />
                {t(language, "s2PlainSummarySpeak")}
              </button>
            </div>
            <p className="text-sm font-medium leading-relaxed text-slate-800">
              {language === "hi"
                ? `चिंता न करें—VakeelVoice आपके ₹${(terms.confirmedRefundAmountInr ?? extraction.disputedAmountInr).toLocaleString("en-IN")} के रिफंड के लिए ${extraction.merchantName} से RBI वरिष्ठ नागरिक प्राथमिकता के तहत बात कर रहा है। आपका टिकट नंबर ${terms.ticketId || "दर्ज किया जा रहा है"} है और ${terms.slaDays ?? 5} कार्यदिवसों में पैसा मूल खाते में वापस आना चाहिए।`
                : language === "mr"
                ? `काळजी करू नका—VakeelVoice तुमच्या ₹${(terms.confirmedRefundAmountInr ?? extraction.disputedAmountInr).toLocaleString("en-IN")} रिफंडसाठी ${extraction.merchantName} सोबत RBI ज्येष्ठ नागरिक प्राधान्याने चर्चा करत आहे. तुमचा तिकीट क्रमांक ${terms.ticketId || "नोंदवला जात आहे"} असून ${terms.slaDays ?? 5} कामकाजाच्या दिवसांत रक्कम मूळ खात्यात जमा होईल.`
                : language === "ta"
                ? `கவலைப்பட வேண்டாம்—உங்கள் ₹${(terms.confirmedRefundAmountInr ?? extraction.disputedAmountInr).toLocaleString("en-IN")} ரீஃபண்டிற்காக ${extraction.merchantName} நிறுவனத்துடன் RBI மூத்த குடிமக்கள் முன்னுரிமை விதியின் கீழ் VakeelVoice பேசுகிறது. உங்கள் டிக்கெட் எண் ${terms.ticketId || "பதிவு செய்யப்படுகிறது"}; ${terms.slaDays ?? 5} வேலை நாட்களில் பணம் திரும்ப வரும்.`
                : `Do not worry—VakeelVoice is handling your ₹${(terms.confirmedRefundAmountInr ?? extraction.disputedAmountInr).toLocaleString("en-IN")} refund with ${extraction.merchantName} under RBI Senior Citizen Priority rules. Your reference ticket is ${terms.ticketId || "being locked now"}, and your bank refund is protected under a ${terms.slaDays ?? 5}-working-day SLA.`}
            </p>
          </div>
        ) : null}

        {/* 5. Simulate Support Desk Response + Streamlined Voice/Text Bar */}
        <div className="space-y-3">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t(language, "s2SimulateDesk")} ({BCP47_LOCALE[language]}):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {objectionChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={isCallingGemini}
                  onClick={() => void sendSupportUtterance(chip.text)}
                  className="rounded-lg border border-amber-200 bg-amber-50/50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-amber-400 hover:bg-amber-100/70 disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendSupportUtterance(inputText);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              onClick={() => void toggleMicrophone()}
              disabled={isCallingGemini || isTranscribingMic}
              className={
                isListening
                  ? "inline-flex animate-pulse items-center gap-1.5 rounded-xl border border-rose-400 bg-rose-600 px-3.5 py-2.5 text-xs font-bold text-white transition"
                  : "inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50"
              }
            >
              {isTranscribingMic ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
                  Transcribing...
                </>
              ) : isListening ? (
                <>
                  <MicOff className="h-3.5 w-3.5" />
                  {micWarmingUp ? "Mic Ready — Speak Now" : "Listening... Tap to Stop"}
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5 text-amber-600" />
                  {speechSupported
                    ? `${t(language, "s2SpeakBtn")} (${BCP47_LOCALE[language]})`
                    : t(language, "s2SpeakBtn")}
                </>
              )}
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isCallingGemini}
              placeholder={t(language, "s2InputPlaceholder")}
              className="min-w-[200px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />

            <button
              type="submit"
              disabled={!inputText.trim() || isCallingGemini}
              className="vv-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs disabled:opacity-50"
            >
              {isCallingGemini ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {t(language, "s2SendBtn")}
            </button>
          </form>
        </div>

        {errorMsg ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  void startLiveAiCall(false);
                }}
                className="rounded-lg border border-amber-400 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-100"
              >
                Retry Call
              </button>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-100"
              >
                Dismiss
              </button>
            </div>
          </div>
        ) : null}

        {/* Manual / Regenerate Nodal Officer Email Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3.5">
          <p className="text-xs text-slate-600">{t(language, "s2NodalHint")}</p>
          <button
            type="button"
            disabled={isDraftingEmail || isCallingGemini}
            onClick={() => void draftNodalEmail(terms, transcript)}
            className="vv-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs disabled:opacity-50"
          >
            {isDraftingEmail ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t(language, "s2DraftingNodal")}
              </>
            ) : (
              <>
                <Mail className="h-3.5 w-3.5" />
                {nodalEmail
                  ? t(language, "s2RegenNodal")
                  : t(language, "s2DraftNodal")}
              </>
            )}
          </button>
        </div>
        </div>
      </div>

      {/* Statutory Nodal Officer Confirmation Email Card */}
      {nodalEmail ? (
        <div className="rounded-2xl border border-amber-300 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {t(language, "s2NodalDispatched")}
                </h3>
                <p className="text-xs text-slate-600">
                  To:{" "}
                  <span className="font-mono font-semibold text-slate-900">
                    {nodalEmail.toEmail}
                  </span>{" "}
                  • Subject:{" "}
                  <span className="font-semibold text-slate-800">
                    {nodalEmail.subject}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {guardianEmail.trim() ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-800">
                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                  Auto-CC Active: {guardianEmail.trim()}
                </span>
              ) : null}
              <button
                type="button"
                onClick={openInGmail}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950 transition hover:bg-amber-100"
              >
                <Mail className="h-3.5 w-3.5 text-amber-700" />
                {t(language, "s2OpenGmail")}
              </button>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-amber-50"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedEmail
                  ? t(language, "s2Copied")
                  : t(language, "s2CopyEmail")}
              </button>
              <button
                type="button"
                onClick={onProceedStage3}
                className="vv-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
              >
                {t(language, "s2ProceedStage3")}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <pre className="mt-4 whitespace-pre-wrap rounded-xl border border-slate-200 bg-amber-50/40 p-4 font-sans text-xs leading-relaxed text-slate-800">
            {formattedEmailBody}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
