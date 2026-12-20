import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getGeminiApiKey } from "@/lib/gemini";

export const maxDuration = 30;

type LangCode = "en" | "hi" | "mr" | "ta";
type SpeakerRole = "VAKEEL_AI" | "SUPPORT_AGENT";

const LANG_META: Record<LangCode, { locale: string; label: string }> = {
  en: { locale: "en-IN", label: "Indian English (en-IN)" },
  hi: { locale: "hi-IN", label: "Hindi (hi-IN)" },
  mr: { locale: "mr-IN", label: "Marathi (mr-IN)" },
  ta: { locale: "ta-IN", label: "Tamil (ta-IN)" },
};

const TTS_MODEL = "gemini-2.5-flash-preview-tts";

/**
 * Wraps raw 16-bit signed mono Linear PCM bytes in a standard 44-byte RIFF/WAV header
 * so browsers can play Gemini's native audio/pcm output directly via <audio>.
 */
function wrapPcmAsWavBase64(
  pcmBase64: string,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16
): string {
  const pcmBuffer = Buffer.from(pcmBase64, "base64");
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;

  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 = Linear PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]).toString("base64");
}

function parseSampleRate(mimeType: string): number {
  const match = mimeType.match(/rate=(\d+)/i);
  if (match && match[1]) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed >= 8000 && parsed <= 96000) {
      return parsed;
    }
  }
  return 24000;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string;
      language?: string;
      speaker?: string;
    };

    const text = String(body.text || "").trim();
    if (!text) {
      return NextResponse.json({ fallback: true });
    }

    const rawLang = String(body.language || "en").toLowerCase();
    const lang: LangCode =
      rawLang === "hi" || rawLang === "mr" || rawLang === "ta" ? rawLang : "en";
    const speaker: SpeakerRole =
      body.speaker === "SUPPORT_AGENT" ? "SUPPORT_AGENT" : "VAKEEL_AI";

    let apiKey: string;
    try {
      apiKey = getGeminiApiKey();
    } catch {
      return NextResponse.json({ fallback: true });
    }

    const ai = new GoogleGenAI({ apiKey });
    const voiceName = speaker === "VAKEEL_AI" ? "Kore" : "Puck";
    const langMeta = LANG_META[lang];
    const toneHint =
      speaker === "VAKEEL_AI"
        ? "in a calm, authoritative Indian legal advocate voice"
        : "in a brisk customer support executive voice";

    const ttsPrompt = `Read the following exact text aloud naturally in ${langMeta.label} ${toneHint}. Speak every word faithfully with zero extra commentary, no prefix, and no translation:\n\n${text}`;

    const response = await Promise.race([
      ai.models.generateContent({
        model: TTS_MODEL,
        contents: [{ role: "user", parts: [{ text: ttsPrompt }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("TTS_TIMEOUT")), 6000)
      ),
    ]);

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const audioPart = parts.find(
      (p: { inlineData?: { data?: string; mimeType?: string } }) =>
        p.inlineData?.data
    );

    if (audioPart?.inlineData?.data) {
      const rawBase64 = audioPart.inlineData.data;
      const rawMime = (audioPart.inlineData.mimeType || "audio/pcm;rate=24000").toLowerCase();

      if (
        rawMime.includes("wav") ||
        rawMime.includes("mp3") ||
        rawMime.includes("mpeg") ||
        rawMime.includes("ogg")
      ) {
        return NextResponse.json({
          audioContent: rawBase64,
          mimeType: rawMime.split(";")[0],
          voice: voiceName,
          languageCode: langMeta.locale,
          model: TTS_MODEL,
          fallback: false,
        });
      }

      const sampleRate = parseSampleRate(rawMime);
      const wavBase64 = wrapPcmAsWavBase64(rawBase64, sampleRate);
      return NextResponse.json({
        audioContent: wavBase64,
        mimeType: "audio/wav",
        voice: voiceName,
        languageCode: langMeta.locale,
        model: TTS_MODEL,
        fallback: false,
      });
    }

    return NextResponse.json({ fallback: true });
  } catch {
    return NextResponse.json({ fallback: true });
  }
}
