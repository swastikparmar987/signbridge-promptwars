"use client"

import * as React from "react"
import { motion } from "framer-motion"
import { Camera, CameraOff, Hand, Loader2 } from "lucide-react"

interface CameraStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>
  canvasRef: React.RefObject<HTMLCanvasElement | null>
  isCameraOn: boolean
  cameraBlocked: boolean
  cameraError: string | null
  isHandTracked: boolean
  countdown: number | null
  recordingState: "idle" | "recording" | "uploading"
  recordProgress: number
  captureKind: "sample" | "test"
  selectedGloss: string
  prefersReduced: boolean | null
  onToggleCamera: () => void
}

/** Mirrored webcam preview with hand overlay, countdown and recording progress. */
export function CameraStage({
  videoRef,
  canvasRef,
  isCameraOn,
  cameraBlocked,
  cameraError,
  isHandTracked,
  countdown,
  recordingState,
  recordProgress,
  captureKind,
  selectedGloss,
  prefersReduced,
  onToggleCamera
}: CameraStageProps) {
  return (
    <div
      data-tour="custom-camera-stage"
      className="relative aspect-video w-full rounded-[22px] bg-[#120F1B] border border-white/10 overflow-hidden flex items-center justify-center"
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`w-full h-full object-cover scale-x-[-1] ${cameraBlocked ? "opacity-0" : "opacity-100"}`}
      />
      <canvas
        ref={canvasRef}
        className={`pointer-events-none absolute inset-0 w-full h-full object-cover scale-x-[-1] ${cameraBlocked ? "opacity-0" : "opacity-100"}`}
      />

      <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md text-white text-xs font-bold border border-white/15">
        <Hand className={`w-3.5 h-3.5 ${isHandTracked ? "text-[#1FA968]" : "text-white/50"}`} />
        <span>{isHandTracked ? "Hands detected" : "Show your hands"}</span>
      </div>

      <button
        type="button"
        data-tour="custom-pause-camera"
        onClick={onToggleCamera}
        aria-label={isCameraOn ? "Pause camera" : "Resume camera"}
        className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-white/85 hover:text-white cursor-pointer"
      >
        {isCameraOn ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
      </button>

      {cameraBlocked && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white">
          <CameraOff className="w-8 h-8 text-amber-300 mb-2" />
          <p className="text-sm text-white/80">{cameraError || "Camera paused"}</p>
        </div>
      )}

      {countdown !== null && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/35">
          <motion.span
            key={countdown}
            initial={prefersReduced ? false : { scale: 1.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-7xl sm:text-8xl font-extrabold text-white drop-shadow-lg tabular-nums"
          >
            {countdown}
          </motion.span>
          <span className="mt-2 text-sm font-bold text-white/85">Get ready…</span>
        </div>
      )}

      {recordingState === "recording" && (
        <div className="absolute bottom-4 inset-x-6 z-20 p-3 rounded-2xl bg-black/80 backdrop-blur-md border border-amber-400 text-white space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#EF4444] animate-pulse" />
              {captureKind === "test" ? "Sign it now…" : `Sign “${selectedGloss}” now…`}
            </span>
            <span className="font-mono tabular-nums">{recordProgress}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
            <div className="h-full bg-[#E5560B] transition-all duration-75" style={{ width: `${recordProgress}%` }} />
          </div>
        </div>
      )}

      {recordingState === "uploading" && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/80 text-white text-xs font-bold border border-white/15">
          <Loader2 className="w-4 h-4 animate-spin" />
          {captureKind === "test" ? "Checking your sign…" : "Checking clip quality…"}
        </div>
      )}
    </div>
  )
}
