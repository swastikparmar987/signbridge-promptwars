import { describe, test } from "node:test"
import assert from "node:assert/strict"

import {
  filterGlossSuggestions,
  normalizeCustomGloss,
  packHandsFrame,
  parseTestPrediction,
  QUICK_GLOSSES,
  sampleSavedMessage,
  summarizeTraining,
  toPercent
} from "../lib/custom-signs.ts"

describe("normalizeCustomGloss", () => {
  test("upper-cases and joins words with underscores", () => {
    assert.equal(normalizeCustomGloss("  my name "), "MY_NAME")
    assert.equal(normalizeCustomGloss("coffee-time!!"), "COFFEE_TIME")
  })

  test("drops leading and trailing separators and empty input", () => {
    assert.equal(normalizeCustomGloss("__hi__"), "HI")
    assert.equal(normalizeCustomGloss("   "), "")
    assert.equal(normalizeCustomGloss("!!!"), "")
  })

  test("caps the length at 40 characters", () => {
    assert.equal(normalizeCustomGloss("a".repeat(60)).length, 40)
  })
})

describe("toPercent", () => {
  test("scales 0..1 values to percentages", () => {
    assert.equal(toPercent(0.5), 50)
    assert.equal(toPercent(1), 100)
  })

  test("keeps values that are already percentages", () => {
    assert.equal(toPercent(87), 87)
    assert.equal(toPercent(0), 0)
  })

  test("treats missing values as zero", () => {
    assert.equal(toPercent(undefined), 0)
    assert.equal(toPercent(null), 0)
  })
})

describe("filterGlossSuggestions", () => {
  test("shows trained signs then popular signs when the query is empty", () => {
    const out = filterGlossSuggestions("", ["APPLE"], ["coffee", "HELLO"])
    assert.deepEqual(out.slice(0, 2), ["COFFEE", "HELLO"])
    for (const g of QUICK_GLOSSES) assert.ok(out.includes(g))
    assert.equal(new Set(out).size, out.length)
  })

  test("searches the vocabulary and trained signs, case-insensitively", () => {
    const out = filterGlossSuggestions("app", ["APPLE", "APPOINTMENT", "BANANA"], ["APPLAUSE"])
    assert.deepEqual(out, ["APPLAUSE", "APPLE", "APPOINTMENT"])
  })

  test("falls back to popular signs before the vocabulary has loaded", () => {
    assert.deepEqual(filterGlossSuggestions("hel", [], []), ["HELLO", "HELP"])
  })

  test("returns at most 12 matches", () => {
    const vocab = Array.from({ length: 30 }, (_, i) => `SIGN${i}`)
    assert.equal(filterGlossSuggestions("sign", vocab, []).length, 12)
  })
})

describe("packHandsFrame", () => {
  const hand = (offset: number) => Array.from({ length: 21 }, (_, i) => ({ x: offset + i, y: i, z: -i }))

  test("returns 42 zero points when no hand is visible", () => {
    const frame = packHandsFrame([])
    assert.equal(frame.length, 42)
    assert.ok(frame.every((p) => p[0] === 0 && p[1] === 0 && p[2] === 0))
  })

  test("puts the first hand in slots 0-20 and leaves the second empty", () => {
    const frame = packHandsFrame([hand(100)])
    assert.deepEqual(frame[0], [100, 0, -0])
    assert.deepEqual(frame[20], [120, 20, -20])
    assert.deepEqual(frame[21], [0, 0, 0])
  })

  test("puts the second hand in slots 21-41 and ignores a third", () => {
    const frame = packHandsFrame([hand(0), hand(200), hand(900)])
    assert.deepEqual(frame[21], [200, 0, -0])
    assert.deepEqual(frame[41], [220, 20, -20])
    assert.equal(frame.length, 42)
  })

  test("uses 0 when z is missing", () => {
    const frame = packHandsFrame([[{ x: 0.5, y: 0.25 }]])
    assert.deepEqual(frame[0], [0.5, 0.25, 0])
  })
})

describe("parseTestPrediction", () => {
  test("reads a personalised match", () => {
    const { predictedGloss, result } = parseTestPrediction({
      predicted_gloss: "COFFEE",
      confidence: 0.82,
      personalization: { matched: true, personalized_similarity: 0.91 },
      top_k: [
        { gloss: "COFFEE", confidence: 0.82 },
        { gloss: "TEA", confidence: 0.1 }
      ]
    })
    assert.equal(predictedGloss, "COFFEE")
    assert.equal(result.gloss, "COFFEE")
    assert.ok(Math.abs(result.confidence - 82) < 1e-9)
    assert.equal(result.matchedCustom, true)
    assert.equal(result.similarity, 0.91)
    assert.deepEqual(result.topK.map((c) => c.gloss), ["COFFEE", "TEA"])
  })

  test("keeps at most four candidates", () => {
    const top_k = Array.from({ length: 6 }, (_, i) => ({ gloss: `G${i}`, confidence: 10 }))
    assert.equal(parseTestPrediction({ gloss: "G0", top_k }).result.topK.length, 4)
  })

  test("shows NO_SIGN when the response has no gloss", () => {
    const { predictedGloss, result } = parseTestPrediction({})
    assert.equal(predictedGloss, "")
    assert.equal(result.gloss, "NO_SIGN")
    assert.equal(result.confidence, 0)
    assert.equal(result.matchedCustom, false)
    assert.equal(result.similarity, null)
    assert.deepEqual(result.topK, [])
  })

  test("treats is_custom_sign as a custom match", () => {
    assert.equal(parseTestPrediction({ gloss: "X", is_custom_sign: true }).result.matchedCustom, true)
  })
})

describe("summarizeTraining", () => {
  test("lists trained signs and samples", () => {
    const s = summarizeTraining({
      enabled: true,
      trained_signs: ["COFFEE", { gloss: "TEA" }],
      total_signs: 2,
      total_samples: 6
    })
    assert.equal(s.trained, true)
    assert.equal(s.enabled, true)
    assert.match(s.message, /COFFEE, TEA · 6 samples/)
  })

  test("counts trained signs when total_signs is missing", () => {
    assert.equal(summarizeTraining({ trained_signs: ["A"] }).trained, true)
  })

  test("asks for samples when nothing was trained", () => {
    const s = summarizeTraining({ enabled: false, trained_signs: [] })
    assert.equal(s.trained, false)
    assert.equal(s.enabled, false)
    assert.match(s.message, /Record samples/)
  })

  test("defaults to enabled when the flag is missing", () => {
    assert.equal(summarizeTraining(null).enabled, true)
  })
})

describe("sampleSavedMessage", () => {
  test("reports quality and progress for a new sample", () => {
    const s = sampleSavedMessage("COFFEE", { sample: { total_samples: 2 }, quality: { score: 87.4 } })
    assert.equal(s.duplicate, false)
    assert.equal(s.total, 2)
    assert.equal(s.message, "Sample saved for COFFEE · Quality 87% (2/3)")
  })

  test("reports duplicates without counting them", () => {
    const s = sampleSavedMessage("COFFEE", { sample: { duplicate: true, total_samples: 3 } })
    assert.equal(s.duplicate, true)
    assert.equal(s.message, "Duplicate motion ignored for COFFEE (3 saved)")
  })

  test("assumes full quality and zero samples when fields are missing", () => {
    assert.equal(sampleSavedMessage("A", {}).message, "Sample saved for A · Quality 100% (0/3)")
  })
})
