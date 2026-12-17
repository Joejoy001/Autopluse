"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  MessageSquareWarning,
  ShieldCheck,
  X,
} from "lucide-react";

interface RoutingRulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RoutingRulesModal({ open, onClose }: RoutingRulesModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="routing-rules-title"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5 dark:border-slate-800">
          <div>
            <h2
              id="routing-rules-title"
              className="text-lg font-semibold text-slate-900 dark:text-white"
            >
              Scoring & Routing Rules
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              AI scoring runs externally in n8n. This dashboard displays scored routes and never
              scores using keywords.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5 text-sm">
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-800/70">
            <div>
              <div className="font-medium text-slate-500 dark:text-slate-400">Sentiment Scale</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 dark:text-white">
                -100 to +100
              </div>
            </div>
            <div>
              <div className="font-medium text-slate-500 dark:text-slate-400">Severity Scale</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 dark:text-white">
                1 (mild) to 5 (critical)
              </div>
            </div>
            <div className="col-span-2 border-t border-slate-200/70 pt-2.5 dark:border-slate-700/70">
              <div className="font-medium text-slate-500 dark:text-slate-400">
                Complaint Reasons
              </div>
              <div className="mt-1 flex flex-wrap gap-1.5 text-slate-700 dark:text-slate-200">
                {["Delay", "Botched Job", "Staff Attitude", "Price", "Customer Service"].map(
                  (r) => (
                    <span
                      key={r}
                      className="rounded-md bg-white px-2 py-0.5 font-medium ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"
                    >
                      {r}
                    </span>
                  )
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/60 p-3.5 dark:border-rose-900/70 dark:bg-rose-950/30">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <div>
                <div className="font-semibold text-rose-900 dark:text-rose-200">Manager Alert</div>
                <p className="mt-0.5 text-xs leading-relaxed text-rose-800/90 dark:text-rose-300/90">
                  Triggered if <strong>severity is 4 or 5</strong>, OR reason is{" "}
                  <strong>botched job</strong> (even if mildly worded), OR{" "}
                  <strong>this phone number has left negative feedback before</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                  Ready to Post
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-emerald-800/90 dark:text-emerald-300/90">
                  Confident positive feedback ready to copy to Google Reviews or social media.
                  Negative replies are <strong>never</strong> placed here.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/25">
              <MessageSquareWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <div className="font-semibold text-amber-900 dark:text-amber-200">Private Queue</div>
                <p className="mt-0.5 text-xs leading-relaxed text-amber-800/90 dark:text-amber-300/90">
                  First-time mild complaints (severity 1–3, non-botched) paired with an editable AI
                  draft reply for manual follow-up.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-violet-200 bg-violet-50/50 p-3.5 dark:border-violet-900/60 dark:bg-violet-950/25">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
              <div>
                <div className="font-semibold text-violet-900 dark:text-violet-200">
                  Needs Human Review
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-violet-800/90 dark:text-violet-300/90">
                  Low-confidence replies (&lt; 65% confidence — e.g. mixed Pidgin, ambiguity, or
                  sarcasm). A staff member chooses the final route.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Waiting for score
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  New submissions from the public customer form stay here until n8n posts structured
                  AI scores to <code className="font-mono text-[11px]">/api/webhooks/n8n/score</code>.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 shrink-0 text-slate-500" />
            <span>
              <strong>Human-in-the-loop safety:</strong> This app never emails, texts, or messages
              customers automatically.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
