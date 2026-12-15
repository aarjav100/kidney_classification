import { z } from "zod";
import { config } from "@/shared/config";
import type { PredictionResponse } from "../types/analysis";
import { randomProbabilities } from "../utils/resultRules";
import { prepareDicom } from "../utils/dicom";

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------
const probability = z.number().min(0).max(1);
const png = z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/);
const responseSchema = z.object({
  predicted_class: z.union([
    z.enum(["Cyst", "Normal", "Stone", "Tumor"]),
    z.literal("Uncertain - needs clinician review"),
    z.literal("Not a kidney CT scan"),
    z.string(),
  ]),
  label: z.string().optional(),
  top_class: z.string().optional(),
  confidence: probability,
  probabilities: z.object({
    Cyst: probability,
    Normal: probability,
    Stone: probability,
    Tumor: probability,
  }),
  uncertain: z.boolean().optional(),
  rejected: z.boolean().optional(),
  rejection_reason: z.string().nullable().optional(),
  mask_coverage_percent: z.number().min(0).max(100),
  mask_png: png,
  overlay_png: png,
  lesion_center: z
    .object({
      x_pct: z.number(),
      y_pct: z.number(),
    })
    .nullable()
    .optional(),
});

const perClassSchema = z.object({
  precision: z.number(),
  recall: z.number(),
  f1: z.number(),
  support: z.number(),
});

export const metricsSchema = z.object({
  accuracy: z.number(),
  macro_f1: z.number(),
  confusion_matrix: z.array(z.array(z.number())),
  classes: z.array(z.string()),
  per_class: z.record(perClassSchema),
  total_samples: z.number(),
});

export type ModelMetrics = z.infer<typeof metricsSchema>;
export function parsePrediction(data: unknown): PredictionResponse {
  const parsed = responseSchema.safeParse(data);
  if (!parsed.success)
    throw new Error("The analysis service returned an incomplete result. Please try again.");
  return parsed.data as PredictionResponse;
}
export async function checkHealth(signal: AbortSignal, mock = config.useMock): Promise<boolean> {
  if (mock) return true;
  try {
    const response = await fetch(`${config.apiUrl}/health`, { signal });
    if (!response.ok) return false;
    const data: unknown = await response.json();
    return z.object({ status: z.literal("ok") }).safeParse(data).success;
  } catch {
    return false;
  }
}
async function mockPrediction(file: File, signal: AbortSignal): Promise<PredictionResponse> {
  await new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, 2000);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
  });
  const bitmap = await createImageBitmap(file);
  if (signal.aborted) {
    bitmap.close();
    throw new DOMException("Aborted", "AbortError");
  }
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Image preview is unavailable in this browser.");
  }
  // A random demo cannot locate anatomy. Do not fabricate a detected region.
  context.fillStyle = "black";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const mask_png = canvas.toDataURL("image/png");
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const probabilities = randomProbabilities();
  const predicted_class = (Object.keys(probabilities) as Array<keyof typeof probabilities>).reduce((best, key) => probabilities[key] > probabilities[best] ? key : best, "Normal");
  return {
    predicted_class,
    confidence: probabilities[predicted_class],
    probabilities,
    mask_coverage_percent: 0,
    mask_png,
    overlay_png: canvas.toDataURL("image/png"),
  };
}
export async function predict(
  file: File,
  signal?: AbortSignal,
  mock = config.useMock,
): Promise<PredictionResponse> {
  const effectiveSignal = signal || new AbortController().signal;
  if (/\.(dcm|dicom)$/i.test(file.name)) file = await prepareDicom(file);
  if (mock) return mockPrediction(file, effectiveSignal);
  const body = new FormData();
  body.append("file", file);
  let response: Response;
  const timeout = AbortSignal.timeout(120000);
  const requestSignal = typeof AbortSignal.any === "function" ? AbortSignal.any([effectiveSignal, timeout]) : effectiveSignal;
  const headers: Record<string, string> = {};
  if (config.apiKey) headers["x-api-key"] = config.apiKey;
  try {
    response = await fetch(`${config.apiUrl}/predict`, {
      method: "POST",
      body,
      signal: requestSignal,
      headers,
    });
  } catch (error) {
    if (effectiveSignal.aborted) throw error;
    if (timeout.aborted) throw new Error("The analysis service took too long. Please try again.");
    throw new Error("Cannot reach the analysis service. Check your connection and try again.");
  }
    if (!response.ok) {
      const errorBody = await response.json().catch(() => null);
      const serverMsg = errorBody?.error?.message || errorBody?.detail;
      throw new Error(
        serverMsg ||
        (response.status === 400
          ? "The service could not read this image. Choose a valid CT image."
          : response.status === 413
            ? "This file is too large for the service. Choose an image no larger than 10 MB."
            : "The analysis service is unavailable. Please try again."),
      );
    }
  try {
    return parsePrediction(await response.json());
  } catch (error) {
    if (error instanceof Error && error.message.includes("incomplete")) throw error;
    throw new Error("The service returned an unreadable result. Please try again.");
  }
}

// ---------------------------------------------------------------------------
// Model metrics (confusion matrix, accuracy, per-class stats)
// ---------------------------------------------------------------------------
export async function getMetrics(signal?: AbortSignal): Promise<ModelMetrics | null> {
  if (config.useMock) return null;
  try {
    const headers: Record<string, string> = {};
    if (config.apiKey) headers["x-api-key"] = config.apiKey;
    const response = await fetch(`${config.apiUrl}/metrics`, {
      signal: signal ?? null,
      headers,
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    const parsed = metricsSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Multimodal LLM CT Scan Analysis Endpoint
// ---------------------------------------------------------------------------
export const llmAnalysisSchema = z.object({
  findings: z.string(),
  impression: z.string(),
  confidence_notes: z.string(),
  disclaimer: z.string(),
  file_type_detected: z.string(),
  processing_time_ms: z.number(),
});

export type LLMAnalysisResponse = z.infer<typeof llmAnalysisSchema>;

export async function analyzeWithLLM(
  file: File,
  signal?: AbortSignal,
): Promise<LLMAnalysisResponse> {
  const body = new FormData();
  body.append("file", file);

  const headers: Record<string, string> = {};
  if (config.apiKey) headers["x-api-key"] = config.apiKey;

  const timeout = AbortSignal.timeout(65000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch(`${config.apiUrl}/api/analyze`, {
      method: "POST",
      body,
      signal: requestSignal,
      headers,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    if (timeout.aborted) throw new Error("The analysis service took too long. Please try again.");
    throw new Error("Cannot reach the analysis service. Check your connection and try again.");
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    throw new Error(
      errorBody?.error?.message ||
      (response.status === 413
        ? "This file is too large for the service. Choose an image under 10 MB."
        : response.status === 400
          ? "The service could not read this image. Choose a valid CT image."
          : "The CT analysis service is unavailable. Please try again.")
    );
  }

  const data: unknown = await response.json();
  const parsed = llmAnalysisSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error("The analysis service returned an unexpected format.");
  }
  return parsed.data;
}
