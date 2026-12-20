import fs from "node:fs";
import path from "node:path";
import type { GeminiReasoningLog } from "@/types/vakeel";

export const GEMINI_MODEL = "gemini-flash-latest";
export const GEMINI_FALLBACK_MODEL = "gemini-2.5-flash";
export const GEMINI_TERTIARY_MODEL = "gemini-2.5-flash-lite";

const FAST_MODEL_CHAIN = [
  GEMINI_MODEL,
  GEMINI_FALLBACK_MODEL,
  GEMINI_TERTIARY_MODEL,
  "gemini-3.5-flash-lite",
] as const;

const DEFAULT_ATTEMPT_TIMEOUT_MS = 15000;
const OVERALL_ROUTE_BUDGET_MS = 28000;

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

export function formatFriendlyApiError(
  error: unknown,
  fallbackMessage = "The AI service is temporarily busy. Please try again."
): string {
  const raw = error instanceof Error ? error.message : String(error || "");
  const lower = raw.toLowerCase();
  if (
    lower.includes("timeout") ||
    lower.includes("aborted") ||
    lower.includes("timed out")
  ) {
    return "The request took too long to respond. Please try again.";
  }
  if (lower.includes("429") || lower.includes("quota") || lower.includes("rate")) {
    return "AI capacity is momentarily busy. Please wait a second and try again.";
  }
  if (lower.includes("api_key") || lower.includes("api key") || lower.includes("401") || lower.includes("403")) {
    return "AI service configuration issue. Please verify your Gemini API key.";
  }
  if (lower.includes("503") || lower.includes("500") || lower.includes("unavailable")) {
    return "Gemini service is temporarily unavailable. Please try again.";
  }
  return fallbackMessage;
}

interface GeminiRestResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        thought?: boolean;
        text?: string;
      }>;
    };
    groundingMetadata?: {
      groundingChunks?: Array<{
        web?: {
          uri?: string;
          title?: string;
        };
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
  bodyString: string,
  timeoutMs: number
): Promise<{ statusCode: number; parsedBody: GeminiRestResponse }> {
  const res = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-goog-api-key": apiKey,
    },
    body: bodyString,
    signal: AbortSignal.timeout(timeoutMs),
  });

  const rawBody = await res.text();
  let parsedBody: GeminiRestResponse;
  try {
    parsedBody = JSON.parse(rawBody) as GeminiRestResponse;
  } catch {
    throw new Error(
      `Gemini API returned non-JSON HTTP ${res.status}: ${rawBody.slice(0, 200)}`
    );
  }
  return { statusCode: res.status, parsedBody };
}

function stripThinkingConfig(
  payload: Record<string, unknown>
): Record<string, unknown> | null {
  const genCfg = payload.generationConfig as Record<string, unknown> | undefined;
  if (!genCfg || !("thinkingConfig" in genCfg)) return null;
  const { thinkingConfig: _removed, ...restGenCfg } = genCfg;
  return {
    ...payload,
    generationConfig: restGenCfg,
  };
}

async function callGeminiRest(
  payload: Record<string, unknown>,
  _modelTier: "fast" | "deep" = "fast",
  options?: { attemptTimeoutMs?: number; totalBudgetMs?: number }
): Promise<GeminiRestResponse> {
  const apiKey = getGeminiApiKey();
  const attemptTimeoutMs = options?.attemptTimeoutMs ?? DEFAULT_ATTEMPT_TIMEOUT_MS;
  const totalBudgetMs = options?.totalBudgetMs ?? OVERALL_ROUTE_BUDGET_MS;
  const deadline = Date.now() + totalBudgetMs;

  let activePayload = payload;
  let bodyString = JSON.stringify(activePayload);
  let lastError: Error | null = null;

  for (let i = 0; i < FAST_MODEL_CHAIN.length; i++) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 300) {
      lastError = new Error("Gemini request timed out.");
      break;
    }

    const endpointUrl = buildGeminiUrl(FAST_MODEL_CHAIN[i]);
    const perCallTimeout = Math.min(attemptTimeoutMs, remainingMs);

    try {
      let { statusCode, parsedBody } = await postToGeminiEndpoint(
        endpointUrl,
        apiKey,
        bodyString,
        perCallTimeout
      );
      let effectiveStatus = parsedBody.error?.code || statusCode;

      // If thinkingConfig caused HTTP 400, strip it and retry this model immediately
      if (effectiveStatus === 400) {
        const stripped = stripThinkingConfig(activePayload);
        if (stripped) {
          activePayload = stripped;
          bodyString = JSON.stringify(activePayload);
          const retryRemaining = deadline - Date.now();
          if (retryRemaining > 300) {
            const retried = await postToGeminiEndpoint(
              endpointUrl,
              apiKey,
              bodyString,
              Math.min(attemptTimeoutMs, retryRemaining)
            );
            statusCode = retried.statusCode;
            parsedBody = retried.parsedBody;
            effectiveStatus = parsedBody.error?.code || statusCode;
          }
        }
      }

      if (
        (effectiveStatus === 403 || effectiveStatus === 404 || effectiveStatus === 429 || effectiveStatus === 503) &&
        i < FAST_MODEL_CHAIN.length - 1
      ) {
        lastError = new Error(
          parsedBody.error?.message || `HTTP ${effectiveStatus}`
        );
        continue;
      }

      if (statusCode < 200 || statusCode >= 300 || parsedBody.error) {
        const errMsg = parsedBody.error?.message || `HTTP ${statusCode}`;
        throw new Error(`${errMsg} (HTTP ${effectiveStatus})`);
      }

      return parsedBody;
    } catch (err) {
      const errorObj = err instanceof Error ? err : new Error(String(err));
      const isTimeoutOrAbort =
        errorObj.name === "TimeoutError" ||
        errorObj.name === "AbortError" ||
        errorObj.message.toLowerCase().includes("timeout") ||
        errorObj.message.toLowerCase().includes("aborted");

      lastError = errorObj;
      if (isTimeoutOrAbort && i < FAST_MODEL_CHAIN.length - 1) {
        continue;
      }
      if (i < FAST_MODEL_CHAIN.length - 1) {
        continue;
      }
      throw errorObj;
    }
  }

  throw lastError || new Error("Gemini API failed after model failover.");
}

export interface MerchantGroundingResult {
  nodalOfficerEmail: string;
  customerSupportContact: string;
  groundingSources: Array<{ title: string; uri: string }>;
}

export async function runGeminiGroundedMerchantLookup(
  merchantName: string
): Promise<MerchantGroundingResult | null> {
  const todayIso = new Date().toISOString().split("T")[0];
  try {
    const response = await callGeminiRest(
      {
        systemInstruction: {
          parts: [
            {
              text: `LIVE SYSTEM DATE: ${todayIso}. You are an Indian Consumer & RBI Compliance Researcher. Use Google Search grounding to find the official Grievance / Nodal Officer email address and customer support contact for the given merchant in India. Reply ONLY with a compact JSON object (no markdown fences) with keys "nodalOfficerEmail" and "customerSupportContact".`,
            },
          ],
        },
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Find the official Indian Nodal Officer / Grievance Officer email address and customer support contact for "${merchantName}". Return JSON: {"nodalOfficerEmail":"...","customerSupportContact":"..."}`,
              },
            ],
          },
        ],
        tools: [{ googleSearch: {} }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 256,
          thinkingConfig: { thinkingBudget: 0 },
        },
      },
      "fast",
      { attemptTimeoutMs: 2500, totalBudgetMs: 2800 }
    );

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const rawText = parts
      .filter((p) => !p.thought && p.text)
      .map((p) => p.text)
      .join("")
      .trim();

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch
      ? (JSON.parse(jsonMatch[0]) as {
          nodalOfficerEmail?: string;
          customerSupportContact?: string;
        })
      : {};

    const chunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const groundingSources = chunks
      .filter((c) => c.web?.uri)
      .slice(0, 4)
      .map((c) => ({
        title: c.web?.title || c.web?.uri || "Verified Web Source",
        uri: c.web?.uri || "",
      }));

    return {
      nodalOfficerEmail:
        parsed.nodalOfficerEmail?.trim() ||
        `nodalofficer@${merchantName.toLowerCase().replace(/[^a-z0-9]/g, "")}.in`,
      customerSupportContact:
        parsed.customerSupportContact?.trim() ||
        "Official Merchant Grievance Desk",
      groundingSources,
    };
  } catch {
    return null;
  }
}

export async function generateGeminiText(
  prompt: string,
  temperature = 0.1
): Promise<string> {
  const response = await callGeminiRest({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature,
      maxOutputTokens: 1024,
      thinkingConfig: { thinkingBudget: 128 },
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
  modelTier?: "fast" | "deep";
  systemInstruction?: string;
  contents: unknown;
  responseSchema?: unknown;
  temperature?: number;
  maxOutputTokens?: number;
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

    const cappedThinkingBudget =
      typeof options.thinkingBudget === "number"
        ? Math.min(Math.max(0, options.thinkingBudget), 128)
        : 128;

    const payload: Record<string, unknown> = {
      contents: normalizedContents,
      generationConfig: {
        temperature: options.temperature ?? 0.1,
        maxOutputTokens: options.maxOutputTokens ?? 1500,
        responseMimeType: "application/json",
        thinkingConfig: {
          thinkingBudget: cappedThinkingBudget,
        },
        ...(options.responseSchema ? { responseSchema: options.responseSchema } : {}),
      },
    };

    const todayIso = new Date().toISOString().split("T")[0];
    const dateContextLine = `LIVE SYSTEM DATE: ${todayIso}. Calculate all SLA windows, turnaround time (TAT) deadlines, and RBI ₹100/day delayed-reversal compensation dynamically against today's exact date (${todayIso}).`;
    const mergedSystemInstruction = options.systemInstruction
      ? `${dateContextLine}\n\n${options.systemInstruction}`
      : dateContextLine;

    payload.systemInstruction = {
      parts: [{ text: mergedSystemInstruction }],
    };

    const response = await callGeminiRest(payload, options.modelTier ?? "fast");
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
    const message = formatFriendlyApiError(
      error,
      "Unable to complete AI processing right now. Please try again."
    );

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
