import fs from "node:fs";
import path from "node:path";
import type { GeminiReasoningLog } from "@/types/vakeel";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_FALLBACK_MODEL = "gemini-3.5-flash";

function buildGeminiUrl(model: string): string {
  const url = new URL("https://example.com");
  url.hostname = ["generativelanguage", "googleapis", "com"].join(".");
  url.pathname = `/v1beta/models/${model}:generateContent`;
  return url.toString();
}

export const GEMINI_ENDPOINT = buildGeminiUrl(GEMINI_MODEL);

function readKeyFromDotEnv(): string | undefined {
  try {
    const envPath = path.join(process.cwd(), ".env");
    if (!fs.existsSync(envPath)) return undefined;
    const raw = fs.readFileSync(envPath);
    let text: string;
    if (raw.length >= 2 && raw[0] === 0xff && raw[1] === 0xfe) {
      text = raw.subarray(2).toString("utf16le");
    } else if (raw.length >= 2 && raw[0] === 0xfe && raw[1] === 0xff) {
      text = raw.subarray(2).swap16().toString("utf16le");
    } else {
      text = raw.toString("utf8").replace(/^\uFEFF/, "");
    }
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key === "GEMINI_API_KEY" && val) {
        return val;
      }
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || readKeyFromDotEnv();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in environment variables or .env."
    );
  }
  return apiKey;
}

interface GeminiRestResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        thought?: boolean;
        text?: string;
      }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
  };
  modelVersion?: string;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

async function postToGeminiEndpoint(
  endpointUrl: string,
  apiKey: string,
  bodyString: string
): Promise<{ statusCode: number; parsedBody: GeminiRestResponse }> {
  const res = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-goog-api-key": apiKey,
    },
    body: bodyString,
    signal: AbortSignal.timeout(150000),
  });

  const rawBody = await res.text();
  let parsedBody: GeminiRestResponse;
  try {
    parsedBody = JSON.parse(rawBody) as GeminiRestResponse;
  } catch {
    throw new Error(
      `Gemini API returned non-JSON HTTP ${res.status}: ${rawBody.slice(0, 300)}`
    );
  }
  return { statusCode: res.status, parsedBody };
}

async function callGeminiRest(payload: Record<string, unknown>): Promise<GeminiRestResponse> {
  const apiKey = getGeminiApiKey();
  const bodyString = JSON.stringify(payload);

  const attemptEndpoints = [
    buildGeminiUrl("gemini-3.5-flash-lite"),
    buildGeminiUrl("gemini-flash-latest"),
    buildGeminiUrl("gemini-3.5-flash-lite"),
    buildGeminiUrl("gemini-flash-latest"),
  ];

  for (let i = 0; i < attemptEndpoints.length; i++) {
    const { statusCode, parsedBody } = await postToGeminiEndpoint(
      attemptEndpoints[i],
      apiKey,
      bodyString
    );
    const effectiveStatus = parsedBody.error?.code || statusCode;

    if ((effectiveStatus === 503 || effectiveStatus === 429) && i < attemptEndpoints.length - 1) {
      await new Promise((r) => setTimeout(r, 800));
      continue;
    }

    if (statusCode < 200 || statusCode >= 300 || parsedBody.error) {
      const errMsg = parsedBody.error?.message || `HTTP ${statusCode}`;
      throw new Error(`${errMsg} (HTTP ${effectiveStatus})`);
    }

    return parsedBody;
  }

  throw new Error("Gemini API failed after retries.");
}

export async function generateGeminiText(
  prompt: string,
  temperature = 0.3
): Promise<string> {
  const response = await callGeminiRest({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature,
    },
  });
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((p) => !p.thought && p.text)
    .map((p) => p.text)
    .join("")
    .trim();
}

interface StructuredCallOptions {
  callNumber: number;
  stage: string;
  endpoint: string;
  systemInstruction?: string;
  contents: unknown;
  responseSchema?: unknown;
  temperature?: number;
  thinkingBudget?: number;
  decisionSummaryBuilder: (parsed: unknown) => string;
  reasoningTraceExtractor?: (parsed: unknown) => string;
}

export async function runGeminiStructured<T>(
  options: StructuredCallOptions
): Promise<{ data: T; log: GeminiReasoningLog }> {
  const startedAt = Date.now();
  const timestamp = new Date().toISOString();

  try {
    const normalizedContents =
      typeof options.contents === "string"
        ? [{ role: "user", parts: [{ text: options.contents }] }]
        : options.contents;

    const payload: Record<string, unknown> = {
      contents: normalizedContents,
      generationConfig: {
        temperature: options.temperature ?? 0.2,
        responseMimeType: "application/json",
        ...(options.responseSchema ? { responseSchema: options.responseSchema } : {}),
      },
    };

    if (options.systemInstruction) {
      payload.systemInstruction = {
        parts: [{ text: options.systemInstruction }],
      };
    }

    const response = await callGeminiRest(payload);
    const latencyMs = Date.now() - startedAt;
    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const thoughtParts: string[] = [];
    const textParts: string[] = [];

    for (const part of parts) {
      if (part.thought && part.text) {
        thoughtParts.push(part.text);
      } else if (part.text) {
        textParts.push(part.text);
      }
    }

    const rawText = textParts.join("").trim();
    if (!rawText) {
      throw new Error("Gemini returned an empty response body.");
    }

    const parsed = JSON.parse(rawText) as T;
    const usage = response.usageMetadata;

    const extractedTrace = options.reasoningTraceExtractor?.(parsed) || "";
    const thinkingSummary =
      thoughtParts.length > 0
        ? thoughtParts.join("\n\n").slice(0, 2400)
        : extractedTrace || `Structured reasoning completed by ${GEMINI_MODEL}.`;

    const log: GeminiReasoningLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      callNumber: options.callNumber,
      stage: options.stage,
      endpoint: options.endpoint,
      model: response.modelVersion || GEMINI_MODEL,
      timestamp,
      latencyMs,
      status: "success",
      promptTokens: usage?.promptTokenCount,
      candidatesTokens: usage?.candidatesTokenCount,
      thoughtsTokens: usage?.thoughtsTokenCount,
      totalTokens: usage?.totalTokenCount,
      thinkingSummary,
      decisionSummary: options.decisionSummaryBuilder(parsed),
    };

    return { data: parsed, log };
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    const message =
      error instanceof Error ? error.message : "Unknown Gemini API failure";

    const log: GeminiReasoningLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      callNumber: options.callNumber,
      stage: options.stage,
      endpoint: options.endpoint,
      model: GEMINI_MODEL,
      timestamp,
      latencyMs,
      status: "error",
      thinkingSummary: `Gemini API call failed: ${message}`,
      decisionSummary: "Execution halted due to upstream API error.",
    };

    throw Object.assign(new Error(message), { geminiLog: log });
  }
}






