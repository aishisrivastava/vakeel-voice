"use client";
import React, { useState, useRef, useEffect } from "react";
import { t, type SupportedLang } from "@/lib/i18n";

interface ChatTurn {
  role: "User" | "Vakeel";
  text: string;
}

export default function GeminiVisionAgent({
  caseContext,
  mode = "invoice",
  language = "en",
}: {
  caseContext?: any;
  mode?: "invoice" | "call";
  language?: SupportedLang;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [liveSessionActive, setLiveSessionActive] = useState(false);
  const [listening, setListening] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [status, setStatus] = useState(
    mode === "invoice"
      ? "Show any physical bill, receipt, or warranty card to camera & speak to analyze clauses or draft a notice."
      : "Turn on camera during your support call to show live evidence & auto-draft statutory notices."
  );
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [activeToolData, setActiveToolData] = useState<any>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const latestFrameRef = useRef<string | null>(null);
  const liveActiveRef = useRef<boolean>(false);
  const recognitionRef = useRef<any>(null);
  const turnsRef = useRef<ChatTurn[]>([]);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  const BCP47_MAP: Record<SupportedLang, string> = {
    en: "en-IN",
    hi: "hi-IN",
    mr: "mr-IN",
    ta: "ta-IN",
  };

  const stopVoiceOutput = () => {
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.src = "";
      } catch {}
      activeAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  const speakVisionReply = async (replyText: string, onDone: () => void) => {
    stopVoiceOutput();
    const targetLocale = BCP47_MAP[language] || "en-IN";

    try {
      const ttsRes = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: replyText,
          language,
          speaker: "VAKEEL_AI",
        }),
      });
      if (ttsRes.ok) {
        const ttsData = (await ttsRes.json()) as {
          audioContent?: string;
          mimeType?: string;
          fallback?: boolean;
        };
        if (ttsData.audioContent && !ttsData.fallback) {
          const audio = new Audio(
            `data:${ttsData.mimeType || "audio/wav"};base64,${ttsData.audioContent}`
          );
          activeAudioRef.current = audio;
          audio.onended = () => {
            activeAudioRef.current = null;
            onDone();
          };
          audio.onerror = () => {
            activeAudioRef.current = null;
            onDone();
          };
          await audio.play();
          return;
        }
      }
    } catch {
      // Fall through to Web Speech fallback
    }

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onDone();
      return;
    }

    const voices = window.speechSynthesis.getVoices();
    const nativeMatches = voices.filter((v) =>
      v.lang.toLowerCase().startsWith(language)
    );
    if (language !== "en" && nativeMatches.length === 0) {
      onDone();
      return;
    }

    const targetLower = targetLocale.toLowerCase();
    const exactMatch = nativeMatches.find(
      (v) => v.lang.toLowerCase() === targetLower || v.lang.toLowerCase().includes(targetLower)
    );
    const chosen = exactMatch || nativeMatches[0] || voices[0];

    const utterance = new SpeechSynthesisUtterance(replyText);
    utterance.lang = targetLocale;
    utterance.rate = 0.98;
    if (chosen) utterance.voice = chosen;

    utterance.onend = onDone;
    utterance.onerror = onDone;
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  useEffect(() => {
    if (isOpen && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {}
      );
    }
  }, [isOpen]);

  useEffect(() => {
    if (!cameraOn) {
      latestFrameRef.current = null;
      return;
    }
    const interval = setInterval(() => {
      if (!videoRef.current || videoRef.current.readyState < 2) return;
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = (videoRef.current.videoHeight / videoRef.current.videoWidth) * 640 || 480;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      latestFrameRef.current = canvas.toDataURL("image/jpeg", 0.7).split(",")[1];
    }, 1500);

    return () => clearInterval(interval);
  }, [cameraOn]);

  const toggleCamera = async () => {
    if (cameraOn) {
      const stream = videoRef.current?.srcObject as MediaStream;
      stream?.getTracks().forEach((t) => t.stop());
      setCameraOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
    } catch {
      setStatus("Camera permission denied or unavailable.");
    }
  };

  const captureImmediateFrame = (): string | null => {
    if (!cameraOn || !videoRef.current || videoRef.current.readyState < 2) {
      return latestFrameRef.current;
    }
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = (videoRef.current.videoHeight / videoRef.current.videoWidth) * 640 || 480;
    const ctx = canvas.getContext("2d");
    ctx?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const frame = canvas.toDataURL("image/jpeg", 0.75).split(",")[1];
    latestFrameRef.current = frame;
    return frame;
  };

  const listenNextTurn = () => {
    if (!liveActiveRef.current) return;

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatus("SpeechRecognition not supported in this browser. Use Chrome or Edge.");
      return;
    }

    stopVoiceOutput();

    const recognition = new SpeechRec();
    recognition.lang = BCP47_MAP[language] || "en-IN";
    recognition.interimResults = true;
    recognitionRef.current = recognition;

    setListening(true);
    setStatus("Listening in real time... Speak now");

    let finalTranscript = "";

    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += piece;
        } else {
          interim += piece;
        }
      }
      if (interim) {
        setStatus("Hearing: " + interim);
      }
    };

    recognition.onend = async () => {
      setListening(false);
      const query = finalTranscript.trim();

      if (!query) {
        if (liveActiveRef.current) {
          setTimeout(() => listenNextTurn(), 300);
        }
        return;
      }

      setThinking(true);
      setStatus("You: " + query);
      const updatedTurns: ChatTurn[] = [...turnsRef.current, { role: "User", text: query }];
      setTurns(updatedTurns);

      const imageBase64 = captureImmediateFrame();

      try {
        const res = await fetch("/api/gemini-vision-agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: query,
            imageBase64,
            history: updatedTurns,
            userCoords,
            caseContext,
            language,
          }),
        });

        const data = await res.json();
        setThinking(false);

        if (data.error) {
          setStatus("Error: " + data.error);
          if (liveActiveRef.current) setTimeout(() => listenNextTurn(), 1000);
          return;
        }

        setStatus(data.reply);
        setTurns((prev) => [...prev, { role: "Vakeel", text: data.reply }]);

        if (data.toolCall) {
          setActiveToolData(data.toolCall);
        }

        await speakVisionReply(data.reply, () => {
          if (liveActiveRef.current) {
            listenNextTurn();
          }
        });
      } catch {
        setThinking(false);
        setStatus("Network interrupted. Reconnecting...");
        if (liveActiveRef.current) setTimeout(() => listenNextTurn(), 1000);
      }
    };

    recognition.onerror = () => {
      setListening(false);
      if (liveActiveRef.current) {
        setTimeout(() => listenNextTurn(), 500);
      }
    };

    recognition.start();
  };

  const toggleLiveSession = () => {
    if (liveSessionActive) {
      liveActiveRef.current = false;
      setLiveSessionActive(false);
      setListening(false);
      recognitionRef.current?.stop();
      stopVoiceOutput();
      setStatus("Live session paused.");
    } else {
      liveActiveRef.current = true;
      setLiveSessionActive(true);
      listenNextTurn();
    }
  };

  const openNearestMaps = (authority: string, area: string) => {
    const q = encodeURIComponent(authority + " near " + area);
    window.open(
      "https://www.google.com/maps/search/?api=1&query=" + q,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return React.createElement(
    "div",
    { className: "w-full my-4" },
    React.createElement(
      "div",
      {
        className:
          "w-full rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-white to-amber-100/70 p-4 shadow-sm",
      },
      React.createElement(
        "div",
        { className: "flex flex-wrap items-center justify-between gap-3" },
        React.createElement(
          "div",
          { className: "flex min-w-0 flex-1 items-center gap-3" },
          React.createElement(
            "div",
            {
              className:
                "w-11 h-11 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center text-xl font-bold shadow-sm shrink-0",
            },
            "📷"
          ),
          React.createElement(
            "div",
            { className: "min-w-0 flex-1" },
            React.createElement(
              "div",
              { className: "flex flex-wrap items-center gap-1.5" },
              React.createElement(
                "span",
                { className: "font-bold text-xs sm:text-sm leading-snug text-slate-900 break-words" },
                t(language, "visionTitle")
              ),
              React.createElement(
                "span",
                {
                  className:
                    "text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0",
                },
                t(language, "visionRealtime")
              )
            ),
            React.createElement(
              "p",
              { className: "text-xs leading-snug text-slate-600 mt-0.5 break-words" },
              t(language, "visionDesc")
            )
          )
        ),
        React.createElement(
          "button",
          {
            onClick: () => setIsOpen(!isOpen),
            className:
              "px-4 py-2.5 rounded-xl font-bold text-xs shrink-0 transition shadow-sm " +
              (isOpen ? "bg-slate-900 text-white" : "bg-amber-500 hover:bg-amber-600 text-slate-950"),
          },
          isOpen ? t(language, "visionHideBtn") : t(language, "visionOpenBtn")
        )
      ),
      isOpen &&
        React.createElement(
          "div",
          { className: "mt-4 pt-4 border-t border-amber-200 space-y-3" },
          React.createElement(
            "div",
            { className: "flex items-center justify-between" },
            React.createElement(
              "span",
              { className: "text-xs font-bold uppercase tracking-wider text-slate-700" },
              liveSessionActive
                ? `🔴 ${t(language, "visionLiveActive")}`
                : `⚪ ${t(language, "visionCamReady")}`
            ),
            React.createElement(
              "button",
              {
                onClick: toggleCamera,
                className:
                  "text-xs font-semibold px-3 py-1.5 rounded-lg border " +
(cameraOn
? "bg-red-50 text-red-700 border-red-200"
: "bg-white text-slate-800 border-slate-300 hover:bg-slate-50"),
},
cameraOn ? t(language, "visionCamOff") : t(language, "visionCamOn")
)
),
React.createElement("video", {
ref: videoRef,
className:
"w-full h-56 object-cover rounded-xl bg-slate-950 border border-slate-300 " +
(cameraOn ? "block" : "hidden"),
muted: true,
playsInline: true,
}),
React.createElement(
"div",
{
className:
"bg-white border border-amber-200 rounded-xl p-3 text-xs leading-relaxed text-slate-800 max-h-28 overflow-y-auto",
},
status
),
React.createElement(
"div",
{ className: "flex gap-2" },
React.createElement(
"button",
{
onClick: toggleLiveSession,
className:
"flex-1 py-3 rounded-xl font-bold text-xs shadow-sm transition " +
(liveSessionActive
? "bg-red-600 hover:bg-red-700 text-white"
: "bg-slate-900 hover:bg-slate-800 text-white"),
},
liveSessionActive
? listening
? `⏹ ${t(language, "visionStopSession")}...`
: thinking
? `⏳ ${t(language, "s1VerifyingBtn")}`
: `⏹ ${t(language, "visionStopSession")}`
: `🎙️ ${t(language, "visionStartSession")}`
),
liveSessionActive &&
!listening &&
React.createElement(
"button",
{
onClick: listenNextTurn,
className:
"px-4 py-3 rounded-xl font-bold text-xs bg-amber-500 hover:bg-amber-600 text-slate-950",
},
t(language, "visionInterrupt")
)
)
)
),
activeToolData &&
React.createElement(
"div",
{
style: {
position: "fixed",
inset: 0,
zIndex: 10000,
backgroundColor: "rgba(15, 23, 42, 0.72)",
display: "flex",
alignItems: "center",
justifyContent: "center",
padding: "16px",
},
className: "backdrop-blur-sm",
},
React.createElement(
"div",
{
className:
"w-full max-w-2xl bg-[#FFFDF7] text-slate-900 rounded-2xl shadow-2xl border-2 border-amber-300 p-6 max-h-[90vh] overflow-y-auto",
},
React.createElement(
"div",
{ className: "flex justify-between items-center border-b border-amber-200 pb-3 mb-4" },
React.createElement(
"div",
null,
React.createElement(
"span",
{ className: "text-[10px] font-bold uppercase tracking-widest text-amber-700 block" },
"VAKEELVOICE STATUTORY FILING"
),
React.createElement(
"h3",
{ className: "font-bold text-lg text-slate-900" },
activeToolData.name === "draft_legal_action"
? activeToolData.args.document_title
: "Legal Aid: " + activeToolData.args.authority_type
)
),
React.createElement(
"button",
{
onClick: () => setActiveToolData(null),
className:
"px-3 py-1.5 bg-amber-100 hover:bg-amber-200 rounded-lg font-bold text-xs text-slate-800",
},
"✕ Close"
)
),
activeToolData.name === "draft_legal_action"
? React.createElement(
"div",
{ className: "space-y-4" },
React.createElement(
"div",
{ className: "bg-amber-50 border border-amber-200 p-3 rounded-xl text-xs text-amber-950" },
"⚖️ Applicable Law: " + activeToolData.args.applicable_sections
),
activeToolData.args.risk_flags &&
activeToolData.args.risk_flags.length > 0 &&
React.createElement(
"div",
{ className: "bg-red-50 border border-red-200 p-3 rounded-xl text-xs text-red-900" },
"🚩 Red Flags Detected: " + activeToolData.args.risk_flags.join(" • ")
),
React.createElement("textarea", {
className:
"w-full h-72 p-4 text-sm leading-relaxed font-serif border border-slate-300 rounded-xl bg-white shadow-inner text-slate-900",
defaultValue: activeToolData.args.formal_draft,
}),
React.createElement(
"button",
{
onClick: () => window.print(),
className:
"w-full bg-amber-500 hover:bg-amber-600 text-slate-950 py-3 rounded-xl font-bold text-sm shadow-md",
},
"🖨️ Print / Save Legal Filing as PDF"
)
)
: React.createElement(
"div",
{ className: "space-y-4 text-sm" },
React.createElement("p", null, "📍 Location: " + activeToolData.args.city_or_area),
React.createElement(
"button",
{
onClick: () =>
openNearestMaps(activeToolData.args.authority_type, activeToolData.args.city_or_area),
className:
"w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-bold text-sm",
},
"📍 Open Nearest " + activeToolData.args.authority_type + " in Google Maps"
)
)
)
)
);
}
