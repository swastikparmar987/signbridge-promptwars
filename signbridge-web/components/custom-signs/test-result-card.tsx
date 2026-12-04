import { AlertCircle, CheckCircle2 } from "lucide-react"
import type { LiveTestResult } from "@/lib/custom-signs"

/** Result of signing the taught sign once more in the Test step. */
export function TestResultCard({ result, expectedGloss }: { result: LiveTestResult; expectedGloss: string }) {
  const matches = result.gloss === expectedGloss
  return (
    <div
      className={`p-4 rounded-2xl border space-y-3 ${
        matches ? "bg-emerald-500/10 border-emerald-400/35" : "bg-[#161221] border-amber-400/30"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {matches ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-400" />
          ) : (
            <AlertCircle className="w-6 h-6 text-amber-300" />
          )}
          <div>
            <div className="font-mono text-lg font-extrabold text-white">{result.gloss}</div>
            <div className="text-xs text-[#ACA5BC]">
              {matches
                ? "Got it! That matches the sign you taught."
                : `Expected ${expectedGloss}. Try again, or record another clip.`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {result.matchedCustom && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
              Your model ✓
            </span>
          )}
          <span className="font-mono text-sm font-bold text-amber-300">{Math.round(result.confidence)}%</span>
        </div>
      </div>
      {result.topK.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          <span className="text-[11px] text-[#7E7890] mr-1">Also considered:</span>
          {result.topK.slice(1).map((cand) => (
            <span key={cand.gloss} className="rounded-full bg-[#221C31] px-2.5 py-0.5 text-[11px] font-medium text-[#C8C2D6]">
              {cand.gloss} · {Math.round(cand.confidence)}%
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
