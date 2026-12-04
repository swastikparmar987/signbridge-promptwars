"use client"

import * as React from "react"
import { motion, useReducedMotion } from "framer-motion"
import { ArrowRight, Search, Loader2, Play, Cpu, Plus, HelpCircle } from "lucide-react"
import { toast } from "sonner"
import {
  clearMediaPipeHandsListener,
  getSharedMediaPipeHands,
  MediaPipeHandsResults,
  sendVideoFrameToSharedHands,
  setMediaPipeHandsListener
} from "@/lib/mediapipe-hands"
import { useSignBridgeStore } from "@/lib/signbridge-store"
import { resampleTo32Frames } from "@/lib/frame-sampling"
import { ensureVideoStream } from "@/lib/video-stream"
import { SignBridgeMascot } from "@/components/brand/signbridge-mascot"
import { CameraStage } from "@/components/custom-signs/camera-stage"
import { FeedbackNote } from "@/components/custom-signs/feedback-note"
import { MySignsPanel } from "@/components/custom-signs/my-signs-panel"
import { TestResultCard } from "@/components/custom-signs/test-result-card"
import { WizardStepper, type StepInfo } from "@/components/custom-signs/wizard-stepper"
import {
  filterGlossSuggestions,
  normalizeCustomGloss,
  packHandsFrame,
  parseTestPrediction,
  sampleSavedMessage,
  summarizeTraining,
  type LiveTestResult,
  type PredictionResponse,
  type SampleFeedback,
  type SampleResponse,
  type TrainResponse,
  type WizardStep
} from "@/lib/custom-signs"

export function CustomSignsView({
  initialGloss,
  onStartTour,
  onTrySigningLive,
}: {
  initialGloss?: string | null
  onStartTour?: () => void
  onTrySigningLive?: () => void
}) {
  const prefersReduced = useReducedMotion()
  const {
    customSigns,
    personalizationEnabled,
    preferences,
    setPersonalizationEnabled,
    refreshPersonalization
  } = useSignBridgeStore()

  const isRoutingActive = Boolean(
    personalizationEnabled || preferences.personalizationEnabled
  )

  const [vocabList, setVocabList] = React.useState<string[]>([])
  const [glossQuery, setGlossQuery] = React.useState("")
  const [selectedGloss, setSelectedGloss] = React.useState(
    normalizeCustomGloss(initialGloss || "FRIEND") || "FRIEND"
  )
  const [prevInitialGloss, setPrevInitialGloss] = React.useState(initialGloss)
  const [step, setStep] = React.useState<WizardStep>(initialGloss ? "record" : "pick")
  const [countdown, setCountdown] = React.useState<number | null>(null)
  const countdownTimerRef = React.useRef<number | null>(null)

  if (initialGloss !== prevInitialGloss) {
    setPrevInitialGloss(initialGloss)
    if (initialGloss) {
      const normalized = normalizeCustomGloss(initialGloss)
      if (normalized) {
        setSelectedGloss(normalized)
        setStep("record")
      }
    }
  }

  const [isCameraOn, setIsCameraOn] = React.useState(true)
  const [cameraError, setCameraError] = React.useState<string | null>(null)
  const [isHandTracked, setIsHandTracked] = React.useState(false)
  const [captureKind, setCaptureKind] = React.useState<"sample" | "test">("sample")
  const [recordingState, setRecordingState] = React.useState<
    "idle" | "recording" | "uploading"
  >("idle")
  const [recordProgress, setRecordProgress] = React.useState(0)
  const [isTraining, setIsTraining] = React.useState(false)
  const [lastFeedback, setLastFeedback] = React.useState<SampleFeedback | null>(null)
  const [liveTestResult, setLiveTestResult] = React.useState<LiveTestResult | null>(null)

  const videoRef = React.useRef<HTMLVideoElement | null>(null)
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const streamRef = React.useRef<MediaStream | null>(null)
  const rafRef = React.useRef<number | null>(null)
  const isMountedRef = React.useRef(true)
  const isProcessingRef = React.useRef(false)
  const handsReadyRef = React.useRef(false)
  const recordingRef = React.useRef(false)
  const capturedFramesRef = React.useRef<number[][][]>([])
  const lastFrameTimeRef = React.useRef(0)

  React.useEffect(() => {
    const t = window.setTimeout(() => {
      fetch("/api/vocabulary?limit=2731")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (Array.isArray(data?.items)) {
            setVocabList(
              data.items
                .map((item: { gloss?: string }) => String(item.gloss || "").toUpperCase())
                .filter(Boolean)
            )
          }
        })
        .catch(() => {})
    }, 0)
    return () => window.clearTimeout(t)
  }, [])

  const drawOverlayAndCollect = React.useCallback((results: MediaPipeHandsResults) => {
    const canvas = canvasRef.current
    const video = videoRef.current
    if (canvas && video && video.videoWidth > 0 && video.videoHeight > 0) {
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
      }
      const ctx = canvas.getContext("2d")
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        const hands = results.multiHandLandmarks || []
        hands.forEach((landmarks) => {
          landmarks.forEach((pt, idx) => {
            const px = pt.x * canvas.width
            const py = pt.y * canvas.height
            const isTip = [4, 8, 12, 16, 20].includes(idx)
            ctx.beginPath()
            ctx.arc(px, py, isTip ? 4.5 : 3, 0, Math.PI * 2)
            ctx.fillStyle = isTip ? "#FF7900" : "#FFFFFF"
            ctx.fill()
          })
        })
      }
    }

    const hands = results.multiHandLandmarks || []
    setIsHandTracked(hands.length > 0)

    const frameLandmarks = packHandsFrame(hands)

    if (recordingRef.current) {
      capturedFramesRef.current.push(frameLandmarks)
    }
  }, [])

  const onResultsRef = React.useRef(drawOverlayAndCollect)
  React.useEffect(() => {
    onResultsRef.current = drawOverlayAndCollect
  }, [drawOverlayAndCollect])

  const stableListener = React.useCallback((results: MediaPipeHandsResults) => {
    onResultsRef.current(results)
  }, [])

  React.useEffect(() => {
    isMountedRef.current = true
    if (!isCameraOn) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      clearMediaPipeHandsListener(stableListener)
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
      return
    }

    const init = async () => {
      try {
        setCameraError(null)
        setMediaPipeHandsListener(stableListener)
        await getSharedMediaPipeHands({
          maxNumHands: 2,
          modelComplexity: 1,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5
        })
        handsReadyRef.current = true

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
          audio: false
        })
        if (!isMountedRef.current) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }

        const loop = async () => {
          if (!isMountedRef.current || !isCameraOn) return
          ensureVideoStream(videoRef.current, streamRef.current)
          const now = performance.now()
          if (
            now - lastFrameTimeRef.current >= 34 &&
            videoRef.current &&
            videoRef.current.readyState >= 2 &&
            handsReadyRef.current &&
            !isProcessingRef.current
          ) {
            isProcessingRef.current = true
            lastFrameTimeRef.current = now
            try {
              await sendVideoFrameToSharedHands(videoRef.current, {
                maxNumHands: 2,
                modelComplexity: 1,
                minDetectionConfidence: 0.5,
                minTrackingConfidence: 0.5
              })
            } catch {
              // Skip frame cleanly
            } finally {
              isProcessingRef.current = false
            }
          }
          rafRef.current = requestAnimationFrame(loop)
        }
        rafRef.current = requestAnimationFrame(loop)
      } catch (err) {
        setCameraError(err instanceof Error ? err.message : "Camera unavailable")
      }
    }

    void init()

    return () => {
      isMountedRef.current = false
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      clearMediaPipeHandsListener(stableListener)
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [isCameraOn, stableListener])

  const finalizeCapture = async (kind: "sample" | "test") => {
    recordingRef.current = false
    setRecordingState("uploading")

    const raw = [...capturedFramesRef.current]
    if (raw.length < 10) {
      setRecordingState("idle")
      setRecordProgress(0)
      setLastFeedback({
        accepted: false,
        message: "Not enough frames recorded. Keep your hands visible and sign clearly."
      })
      toast.error("Recording too short — keep hands in view and retry")
      return
    }

    const sampled32 = resampleTo32Frames(raw)
    const userId = preferences.userId
    if (!userId) {
      toast.info("Initializing profile — please retry in a moment")
      return
    }
    const modelVariant = preferences.modelVariant || "production_exp13"

    try {
      if (kind === "test") {
        const res = await fetch("/api/predict/sequence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sequence: sampled32,
            model_variant: modelVariant,
            user_id: userId,
            personalization_enabled: true,
            top_k: 5
          })
        })
        const data: PredictionResponse & { detail?: string } = await res.json().catch(() => ({}))
        if (!res.ok) {
          toast.error(data?.detail || `Test prediction failed (${res.status})`)
          return
        }
        const { predictedGloss, result } = parseTestPrediction(data)
        const confPct = result.confidence
        setLiveTestResult(result)
        if (result.matchedCustom) {
          toast.success(`Custom Model recognized "${predictedGloss}" (${Math.round(confPct)}%)`)
        } else {
          toast.info(`Predicted "${predictedGloss}" (${Math.round(confPct)}%)`)
        }
        return
      }

      const targetGloss = normalizeCustomGloss(selectedGloss)
      if (!targetGloss) {
        toast.info("Enter a valid custom sign name first")
        return
      }
      const res = await fetch("/api/personalization/sample", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gloss: targetGloss,
          sequence: sampled32,
          user_id: userId,
          model_variant: modelVariant
        })
      })

      const data: SampleResponse = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg =
          data?.quality?.feedback ||
          data?.detail ||
          `Sample rejected (${res.status})`
        setLastFeedback({
          accepted: false,
          score: data?.quality?.score,
          message: msg
        })
        toast.error(msg)
        return
      }

      const { duplicate, total, message: msg } = sampleSavedMessage(targetGloss, data)

      setLastFeedback({
        accepted: true,
        score: data?.quality?.score,
        message: msg
      })
      toast.success(msg)
      await setPersonalizationEnabled(true)
      if (!duplicate && total >= 3) {
        // Third good clip: train straight away and move on to testing.
        await handleTrainCustomModel()
        if (isMountedRef.current) setStep("test")
      }
    } catch {
      toast.error(
        kind === "test"
          ? "Failed to run custom model test prediction"
          : "Failed to upload sample to personalization backend"
      )
    } finally {
      setRecordingState("idle")
      setRecordProgress(0)
    }
  }

  const startTimedCapture = (kind: "sample" | "test") => {
    if (!isCameraOn || recordingState !== "idle") return
    if (kind === "sample" && !normalizeCustomGloss(selectedGloss)) {
      toast.info("Enter or choose a custom sign name first")
      return
    }
    setCaptureKind(kind)
    capturedFramesRef.current = []
    recordingRef.current = true
    setRecordingState("recording")
    setRecordProgress(0)

    const durationMs = 2200
    let start: number | null = null
    const tick = window.setInterval(() => {
      const now = performance.now()
      if (start === null) start = now
      const pct = Math.min(100, Math.round(((now - start) / durationMs) * 100))
      setRecordProgress(pct)
      if (pct >= 100) {
        window.clearInterval(tick)
        void finalizeCapture(kind)
      }
    }, 80)
  }

  const startWithCountdown = (kind: "sample" | "test") => {
    if (!isCameraOn || recordingState !== "idle" || countdown !== null) return
    if (kind === "sample" && !normalizeCustomGloss(selectedGloss)) {
      toast.info("Enter or choose a custom sign name first")
      return
    }
    if (kind === "test") setLiveTestResult(null)
    setLastFeedback(null)
    let n = 3
    setCountdown(n)
    countdownTimerRef.current = window.setInterval(() => {
      n -= 1
      if (n <= 0) {
        if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current)
        countdownTimerRef.current = null
        setCountdown(null)
        startTimedCapture(kind)
      } else {
        setCountdown(n)
      }
    }, 700)
  }

  React.useEffect(
    () => () => {
      if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current)
    },
    []
  )

  const handleTrainCustomModel = async () => {
    if (isTraining || !preferences.userId) return
    setIsTraining(true)
    try {
      const res = await fetch("/api/personalization/train", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: preferences.userId })
      })
      const data: TrainResponse & { detail?: string } = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.detail || `Training failed (${res.status})`)
        return
      }
      const summary = summarizeTraining(data)
      await setPersonalizationEnabled(summary.enabled)
      const msg = summary.message
      setLastFeedback({ accepted: summary.trained, message: msg })
      if (summary.trained) {
        toast.success(msg)
      } else {
        toast.info(msg)
      }
    } catch {
      toast.error("Backend unreachable while training custom model")
    } finally {
      setIsTraining(false)
    }
  }

  const handleTogglePersonalization = async (next: boolean) => {
    await setPersonalizationEnabled(next)
    toast.success(
      next
        ? "Custom sign prediction enabled in Live Studio"
        : "Custom sign prediction paused"
    )
  }

  const handleForgetSign = async (gloss: string) => {
    if (!preferences.userId) return
    try {
      const res = await fetch(
        `/api/personalization/sign/${encodeURIComponent(gloss)}?user_id=${encodeURIComponent(
          preferences.userId
        )}`,
        { method: "DELETE" }
      )
      if (!res.ok) throw new Error("Delete failed")
      toast.success(`Removed custom samples for ${gloss}`)
      await refreshPersonalization()
    } catch {
      toast.error(`Unable to remove ${gloss}`)
    }
  }

  const handleResetAll = async () => {
    if (!preferences.userId) return
    try {
      const res = await fetch(
        `/api/personalization?user_id=${encodeURIComponent(preferences.userId)}`,
        { method: "DELETE" }
      )
      if (!res.ok) throw new Error("Reset failed")
      await setPersonalizationEnabled(false)
      setLiveTestResult(null)
      toast.success("Cleared all custom sign prototypes")
    } catch {
      toast.error("Unable to reset custom signs")
    }
  }

  const customQueryNormalized = React.useMemo(
    () => normalizeCustomGloss(glossQuery),
    [glossQuery]
  )

  const filteredGlosses = React.useMemo(
    () => filterGlossSuggestions(glossQuery, vocabList, customSigns.map((s) => s.gloss)),
    [glossQuery, vocabList, customSigns]
  )

  const selectedSign = customSigns.find((s) => s.gloss === selectedGloss)
  const savedCount = selectedSign?.active_samples ?? 0
  const isSelectedLearned = Boolean(selectedSign && selectedSign.active_samples >= 3 && selectedSign.has_prototype)
  const busy = recordingState !== "idle" || countdown !== null || isTraining
  const cameraBlocked = !isCameraOn || Boolean(cameraError)
  const nextClip = Math.min(3, savedCount + 1)

  const goToSign = (gloss: string) => {
    setSelectedGloss(gloss)
    setLiveTestResult(null)
    setLastFeedback(null)
    const sign = customSigns.find((s) => s.gloss === gloss)
    setStep(sign && sign.active_samples >= 3 && sign.has_prototype ? "test" : "record")
  }

  const steps: StepInfo[] = [
    { id: "pick", label: "Pick a sign", hint: selectedGloss || "Choose a word", done: step !== "pick" },
    {
      id: "record",
      label: "Record 3 clips",
      hint: isSelectedLearned ? "Done" : `${Math.min(savedCount, 3)} of 3 saved`,
      done: isSelectedLearned
    },
    { id: "test", label: "Test it", hint: liveTestResult ? "Tested" : "Try your sign", done: Boolean(liveTestResult?.matchedCustom) }
  ]

  const cameraStage = (
    <CameraStage
      videoRef={videoRef}
      canvasRef={canvasRef}
      isCameraOn={isCameraOn}
      cameraBlocked={cameraBlocked}
      cameraError={cameraError}
      isHandTracked={isHandTracked}
      countdown={countdown}
      recordingState={recordingState}
      recordProgress={recordProgress}
      captureKind={captureKind}
      selectedGloss={selectedGloss}
      prefersReduced={prefersReduced}
      onToggleCamera={() => setIsCameraOn((v) => !v)}
    />
  )

  const feedbackNote = <FeedbackNote feedback={lastFeedback} />

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-5 pb-12">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div className="flex items-center gap-3.5">
          <SignBridgeMascot
            variant="wave"
            size="sm"
            state={recordingState === "recording" ? "detected" : isHandTracked ? "listening" : "idle"}
          />
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#FAF6F0]">Teach a sign</h1>
            <p className="text-sm font-medium text-[#ACA5BC] mt-0.5">
              Record yourself 3 times and SignBridge learns your version.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {onStartTour && (
            <button
              type="button"
              onClick={onStartTour}
              aria-label="Take the tour"
              className="p-2 rounded-full bg-[#1D1829] border border-white/10 text-[#ACA5BC] hover:text-amber-300 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            data-tour="custom-prediction-toggle"
            role="switch"
            aria-checked={isRoutingActive}
            onClick={() => void handleTogglePersonalization(!isRoutingActive)}
            className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-xs font-bold border border-white/10 bg-[#1D1829] text-[#FAF6F0] hover:bg-[#251F35] transition cursor-pointer"
          >
            <span>Use my signs in Live</span>
            <span
              aria-hidden="true"
              className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${isRoutingActive ? "bg-amber-500" : "bg-white/15"}`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${isRoutingActive ? "left-[18px]" : "left-0.5"}`}
              />
            </span>
          </button>
        </div>
      </section>

      {/* Stepper */}
      <WizardStepper
        steps={steps}
        current={step}
        hasSelection={Boolean(selectedGloss)}
        busy={busy}
        onSelect={setStep}
      />

      {/* Step body */}
      <section className="sb-surface-card rounded-[26px] p-5 sm:p-6">
        {step === "pick" && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-extrabold text-[#FAF6F0]">Which sign do you want to teach?</h2>
              <p className="text-sm text-[#ACA5BC]">
                Search any of the {vocabList.length || 2731} ASL words, or type your own name for a new sign.
              </p>
            </div>

            <div data-tour="custom-gloss-input" className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-5 h-5 text-[#7E7890] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  value={glossQuery}
                  aria-label="Search for a sign to teach"
                  onChange={(e) => setGlossQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && customQueryNormalized) {
                      setSelectedGloss(customQueryNormalized)
                      setGlossQuery("")
                    }
                  }}
                  placeholder="e.g. HELLO, COFFEE, MY_NAME"
                  className="w-full rounded-2xl bg-[#161221] border border-white/10 pl-12 pr-4 py-3.5 text-base font-semibold text-[#FAF6F0] placeholder:text-[#7E7890] focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              {customQueryNormalized && customQueryNormalized !== selectedGloss && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGloss(customQueryNormalized)
                    setGlossQuery("")
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-sm font-bold text-amber-200 hover:bg-amber-400/25 shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Use &ldquo;{customQueryNormalized}&rdquo;</span>
                </button>
              )}
            </div>

            <div data-tour="custom-gloss-pills" className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#7E7890]">
                {glossQuery.trim() ? "Matches" : "Popular"}
              </div>
              <div className="flex flex-wrap gap-2">
                {filteredGlosses.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGloss(g)}
                    className={`px-4 py-2 rounded-full text-sm font-bold border transition cursor-pointer ${
                      selectedGloss === g
                        ? "sb-orange-pill border-transparent text-white"
                        : "bg-[#1D1829] border-white/10 text-[#FAF6F0] hover:bg-[#251F35]"
                    }`}
                  >
                    {g}
                  </button>
                ))}
                {filteredGlosses.length === 0 && (
                  <span className="text-sm text-[#ACA5BC]">No ASL match. Press Enter to create it as a new sign.</span>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-white/10">
              <span className="text-sm text-[#ACA5BC]">
                Selected: <strong className="font-mono text-amber-300">{selectedGloss || "—"}</strong>
              </span>
              <button
                type="button"
                disabled={!selectedGloss}
                onClick={() => goToSign(selectedGloss)}
                className="sb-orange-pill inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-sm font-bold text-white disabled:opacity-45 cursor-pointer"
              >
                <span>{isSelectedLearned ? "Next: test it" : "Next: record clips"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === "record" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[#FAF6F0]">
                  Teaching <span className="font-mono text-amber-300">{selectedGloss}</span>
                </h2>
                <p className="text-sm text-[#ACA5BC]">
                  Keep your hands in frame and sign it once, the way you normally would. Each clip is 2.2 seconds.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setStep("pick")}
                className="text-xs font-bold text-[#ACA5BC] hover:text-amber-300 disabled:opacity-45 cursor-pointer"
              >
                Change sign
              </button>
            </div>

            {cameraStage}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-label={`${Math.min(savedCount, 3)} of 3 clips saved`}>
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className={`h-3.5 w-3.5 rounded-full border-2 transition ${
                        i < savedCount ? "bg-[#1FA968] border-[#1FA968]" : "border-white/25 bg-transparent"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-sm font-bold text-[#FAF6F0]">
                  {isTraining
                    ? "Training your model…"
                    : savedCount >= 3
                      ? "All 3 clips saved"
                      : `Clip ${nextClip} of 3`}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {savedCount >= 3 && !isTraining && (
                  <button
                    type="button"
                    data-tour="custom-train-model"
                    disabled={busy}
                    onClick={() => void handleTrainCustomModel().then(() => setStep("test"))}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#241E34] border border-white/15 text-sm font-bold text-[#FAF6F0] hover:bg-[#2E2642] disabled:opacity-45 cursor-pointer"
                  >
                    <Cpu className="w-4 h-4" />
                    <span>Retrain</span>
                  </button>
                )}
                <motion.button
                  type="button"
                  data-tour="custom-record-sample"
                  whileTap={prefersReduced ? undefined : { scale: 0.97 }}
                  disabled={cameraBlocked || busy}
                  onClick={() => startWithCountdown("sample")}
                  className="sb-orange-pill inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-bold text-white disabled:opacity-45 cursor-pointer"
                >
                  {isTraining || recordingState === "uploading" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <span className="h-2.5 w-2.5 rounded-full bg-white" />
                  )}
                  <span>{savedCount >= 3 ? "Record an extra clip" : `Record clip ${nextClip}`}</span>
                </motion.button>
              </div>
            </div>

            {feedbackNote}
          </div>
        )}

        {step === "test" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[#FAF6F0]">
                  Test <span className="font-mono text-amber-300">{selectedGloss}</span>
                </h2>
                <p className="text-sm text-[#ACA5BC]">Sign it once more and see whether SignBridge recognises it.</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setStep("record")}
                className="text-xs font-bold text-[#ACA5BC] hover:text-amber-300 disabled:opacity-45 cursor-pointer"
              >
                Record more clips
              </button>
            </div>

            {cameraStage}

            <div className="flex justify-center">
              <motion.button
                type="button"
                data-tour="custom-test-sign"
                whileTap={prefersReduced ? undefined : { scale: 0.97 }}
                disabled={cameraBlocked || busy}
                onClick={() => startWithCountdown("test")}
                className="sb-orange-pill inline-flex items-center gap-2 px-7 py-3 rounded-full text-sm font-bold text-white disabled:opacity-45 cursor-pointer"
              >
                {recordingState === "uploading" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                <span>{liveTestResult ? "Test again" : "Test my sign"}</span>
              </motion.button>
            </div>

            {liveTestResult && <TestResultCard result={liveTestResult} expectedGloss={selectedGloss} />}

            {feedbackNote}

            <div className="flex flex-col sm:flex-row justify-between gap-2 pt-4 border-t border-white/10">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setLiveTestResult(null)
                  setLastFeedback(null)
                  setStep("pick")
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1D1829] border border-white/10 text-sm font-bold text-[#FAF6F0] hover:bg-[#251F35] disabled:opacity-45 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Teach another sign</span>
              </button>
              {onTrySigningLive && (
                <button
                  type="button"
                  onClick={onTrySigningLive}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-sm font-bold text-amber-200 hover:bg-amber-400/25 cursor-pointer"
                >
                  <span>Use it in Live Studio</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* My signs */}
      <MySignsPanel
        signs={customSigns}
        selectedGloss={selectedGloss}
        busy={busy}
        onRefresh={() => void refreshPersonalization()}
        onResetAll={() => void handleResetAll()}
        onSelect={goToSign}
        onForget={(gloss) => void handleForgetSign(gloss)}
      />
    </div>
  )
}
