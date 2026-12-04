import { Check, RefreshCw, X } from "lucide-react"
import type { CustomSignItem } from "@/lib/signbridge-store"

interface MySignsPanelProps {
  signs: CustomSignItem[]
  selectedGloss: string
  busy: boolean
  onRefresh: () => void
  onResetAll: () => void
  onSelect: (gloss: string) => void
  onForget: (gloss: string) => void
}

/** List of the user's taught signs with their progress and delete buttons. */
export function MySignsPanel({ signs, selectedGloss, busy, onRefresh, onResetAll, onSelect, onForget }: MySignsPanelProps) {
  return (
    <section data-tour="custom-saved-panel" className="rounded-[22px] border border-white/10 bg-[#1B1628]/85 px-4 sm:px-5 py-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-extrabold text-[#FAF6F0]">My signs</h2>
          <span className="text-[11px] text-[#7E7890]">{signs.length} saved</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            data-tour="custom-refresh"
            onClick={onRefresh}
            aria-label="Refresh my signs"
            className="p-1.5 rounded-full text-[#ACA5BC] hover:text-amber-400 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          {signs.length > 0 && (
            <button
              type="button"
              onClick={onResetAll}
              className="text-xs font-bold text-[#EF4444]/85 hover:text-[#EF4444] hover:underline cursor-pointer"
            >
              Reset all
            </button>
          )}
        </div>
      </div>

      {signs.length === 0 ? (
        <p className="text-xs text-[#ACA5BC]">Signs you teach will show up here.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {signs.map((sign) => {
            const learned = sign.active_samples >= 3 && sign.has_prototype
            const selected = selectedGloss === sign.gloss
            return (
              <div
                key={sign.gloss}
                className={`group inline-flex items-center gap-2 rounded-full border pl-3.5 pr-1.5 py-1 transition ${
                  selected ? "border-amber-400/60 bg-amber-400/10" : "border-white/10 bg-[#161221] hover:border-white/25"
                }`}
              >
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onSelect(sign.gloss)}
                  className="inline-flex items-center gap-2 text-left cursor-pointer disabled:cursor-not-allowed"
                >
                  <span className="font-mono text-xs font-extrabold text-[#FAF6F0]">{sign.gloss}</span>
                  {learned ? (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-300">
                      <Check className="w-3 h-3" /> Ready
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-amber-300">{sign.active_samples}/3</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onForget(sign.gloss)}
                  aria-label={`Delete custom sign ${sign.gloss}`}
                  className="p-1 rounded-full text-[#7E7890] opacity-60 group-hover:opacity-100 hover:text-[#EF4444] hover:bg-white/5 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
