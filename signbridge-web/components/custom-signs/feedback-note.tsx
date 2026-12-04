import { AlertCircle, CheckCircle2 } from "lucide-react"
import type { SampleFeedback } from "@/lib/custom-signs"

/** Green or red note with the result of the last recording or training step. */
export function FeedbackNote({ feedback }: { feedback: SampleFeedback | null }) {
  if (!feedback) return null
  return (
    <div
      className={`p-3 rounded-2xl border text-xs flex items-start gap-2.5 ${
        feedback.accepted
          ? "bg-emerald-500/12 border-emerald-400/30 text-emerald-300"
          : "bg-rose-500/12 border-rose-400/30 text-rose-300"
      }`}
    >
      {feedback.accepted ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
      <span className="font-semibold leading-relaxed">{feedback.message}</span>
    </div>
  )
}
