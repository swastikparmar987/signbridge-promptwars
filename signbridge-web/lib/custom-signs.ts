/**
 * Pure helpers for the "Teach a sign" (custom signs) view: gloss names,
 * suggestion filtering, frame packing and parsing of backend responses.
 */

export const QUICK_GLOSSES = ["HELLO", "THANKYOU", "HELP", "NAME", "FRIEND", "WATER", "YES", "NO"]

/** Clips a user must record before their own model is trained. */
export const REQUIRED_CLIPS = 3

export type WizardStep = "pick" | "record" | "test"

export interface SampleFeedback {
  accepted: boolean
  score?: number
  message: string
}

export interface LiveTestResult {
  gloss: string
  confidence: number
  matchedCustom: boolean
  similarity?: number | null
  topK: Array<{ gloss: string; confidence: number }>
}

/** Fields read from /api/predict/sequence; every field may be missing. */
export interface PredictionResponse {
  predicted_gloss?: string
  gloss?: string
  confidence?: number
  is_custom_sign?: boolean
  top_k?: Array<{ gloss?: string; confidence?: number }>
  personalization?: { matched?: boolean; personalized?: boolean; personalized_similarity?: number }
}

/** Fields read from /api/personalization/train. */
export interface TrainResponse {
  enabled?: boolean
  trained_signs?: Array<string | { gloss?: string }>
  total_signs?: number
  total_samples?: number
}

/** Fields read from /api/personalization/sample. */
export interface SampleResponse {
  sample?: { duplicate?: boolean; total_samples?: number }
  quality?: { score?: number; feedback?: string }
  detail?: string
}

interface LandmarkLike {
  x: number
  y: number
  z?: number
}

/** Upper-case, underscore-separated, at most 40 characters ("my name" -> "MY_NAME"). */
export function normalizeCustomGloss(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40)
}

/** Confidence from the API can be 0..1 or 0..100; always return a percentage. */
export function toPercent(value: unknown): number {
  const n = Number(value ?? 0)
  return n > 0 && n <= 1 ? n * 100 : n
}

/**
 * Suggestions for the sign picker: trained signs first, then popular signs
 * when the query is empty, otherwise up to 12 matches from the vocabulary.
 */
export function filterGlossSuggestions(query: string, vocabulary: string[], trainedGlosses: string[]): string[] {
  const q = query.trim().toUpperCase()
  const trainedNames = trainedGlosses.map((g) => g.toUpperCase())
  const mergedQuick = Array.from(new Set([...trainedNames, ...QUICK_GLOSSES]))
  const source = vocabulary.length > 0 ? Array.from(new Set([...trainedNames, ...vocabulary])) : mergedQuick
  if (!q) return mergedQuick
  return source.filter((g) => g.includes(q)).slice(0, 12)
}

/** Pack up to two hands of 21 landmarks into one (42, 3) frame, zero-filled. */
export function packHandsFrame(hands: LandmarkLike[][]): number[][] {
  const frame: number[][] = Array.from({ length: 42 }, () => [0, 0, 0])
  for (let h = 0; h < Math.min(2, hands.length); h++) {
    const lm = hands[h]
    const offset = h * 21
    for (let i = 0; i < Math.min(21, lm.length); i++) {
      frame[offset + i] = [lm[i].x, lm[i].y, lm[i].z ?? 0]
    }
  }
  return frame
}

/** Turn a /api/predict/sequence response into the test-step result. */
export function parseTestPrediction(data: PredictionResponse | null | undefined): {
  predictedGloss: string
  result: LiveTestResult
} {
  const d = data ?? {}
  const pers = d?.personalization || {}
  const topK = Array.isArray(d?.top_k)
    ? d.top_k.slice(0, 4).map((item) => ({
        gloss: String(item?.gloss || ""),
        confidence: toPercent(item?.confidence)
      }))
    : []
  const predictedGloss = String(d?.predicted_gloss || d?.gloss || "")
  return {
    predictedGloss,
    result: {
      gloss: predictedGloss || "NO_SIGN",
      confidence: toPercent(d?.confidence),
      matchedCustom: Boolean(d?.is_custom_sign || pers?.matched || pers?.personalized),
      similarity: typeof pers?.personalized_similarity === "number" ? pers.personalized_similarity : null,
      topK
    }
  }
}

/** Summarise a /api/personalization/train response for the user. */
export function summarizeTraining(data: TrainResponse | null | undefined): {
  enabled: boolean
  trained: boolean
  message: string
} {
  const d = data ?? {}
  const rawTrained = Array.isArray(d?.trained_signs) ? d.trained_signs : []
  const trainedNames: string[] = rawTrained
    .map((item) => (typeof item === "string" ? item : String(item?.gloss || "")))
    .filter(Boolean)
  const totalSigns = Number(d?.total_signs ?? trainedNames.length)
  const totalSamples = Number(d?.total_samples ?? 0)
  const trained = totalSigns > 0
  return {
    enabled: Boolean(d?.enabled ?? true),
    trained,
    message: trained
      ? `Custom model trained (${trainedNames.join(", ")} · ${totalSamples} samples) — active in Live Studio!`
      : "Record samples for at least one custom sign first."
  }
}

/** Message shown after a sample upload succeeds. */
export function sampleSavedMessage(
  gloss: string,
  data: SampleResponse | null | undefined
): { duplicate: boolean; total: number; message: string } {
  const d = data ?? {}
  const duplicate = Boolean(d?.sample?.duplicate)
  const total = d?.sample?.total_samples ?? 0
  return {
    duplicate,
    total,
    message: duplicate
      ? `Duplicate motion ignored for ${gloss} (${total} saved)`
      : `Sample saved for ${gloss} · Quality ${Math.round(d?.quality?.score ?? 100)}% (${total}/3)`
  }
}
