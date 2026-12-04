import { Check } from "lucide-react"
import type { WizardStep } from "@/lib/custom-signs"

export interface StepInfo {
  id: WizardStep
  label: string
  hint: string
  done: boolean
}

interface WizardStepperProps {
  steps: StepInfo[]
  current: WizardStep
  hasSelection: boolean
  busy: boolean
  onSelect: (step: WizardStep) => void
}

/** The three-step "Pick, Record, Test" navigation. */
export function WizardStepper({ steps, current, hasSelection, busy, onSelect }: WizardStepperProps) {
  return (
    <nav data-tour="custom-guide" aria-label="Steps" className="grid grid-cols-3 gap-2">
      {steps.map((s, i) => {
        const active = current === s.id
        const reachable = s.id === "pick" || hasSelection
        return (
          <button
            key={s.id}
            type="button"
            disabled={!reachable || busy}
            onClick={() => onSelect(s.id)}
            aria-current={active ? "step" : undefined}
            className={`flex items-center gap-3 rounded-2xl border px-3 sm:px-4 py-3 text-left transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
              active
                ? "border-amber-400/60 bg-amber-400/10"
                : "border-white/10 bg-[#1B1628]/85 hover:border-white/25"
            }`}
          >
            <span
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                s.done && !active
                  ? "bg-emerald-500/20 text-emerald-300"
                  : active
                    ? "sb-orange-pill text-white"
                    : "bg-white/8 text-[#ACA5BC]"
              }`}
            >
              {s.done && !active ? <Check className="w-4 h-4" /> : i + 1}
            </span>
            <span className="min-w-0">
              <span className={`block text-sm font-bold ${active ? "text-[#FAF6F0]" : "text-[#D6D0E2]"}`}>{s.label}</span>
              <span className="hidden sm:block truncate text-[11px] text-[#ACA5BC]">{s.hint}</span>
            </span>
          </button>
        )
      })}
    </nav>
  )
}
