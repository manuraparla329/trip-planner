import { ArrowRight, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { AgentToolStep } from '../types';

interface WorkflowStripProps {
  steps: AgentToolStep[];
  loading?: boolean;
}

const STEP_PALETTES = [
  { card: 'bg-sky-50/90 border-sky-200', label: 'text-sky-800', icon: 'text-sky-700' },
  { card: 'bg-amber-50/90 border-amber-200', label: 'text-amber-800', icon: 'text-amber-700' },
  { card: 'bg-emerald-50/90 border-emerald-200', label: 'text-emerald-800', icon: 'text-emerald-700' },
  { card: 'bg-indigo-50/90 border-indigo-200', label: 'text-indigo-800', icon: 'text-indigo-700' },
  { card: 'bg-teal-50/90 border-teal-200', label: 'text-teal-800', icon: 'text-teal-700' },
];

export function WorkflowStrip({ steps, loading = false }: WorkflowStripProps) {
  return (
    <section
      aria-label="Trip Planner Agent Workflow"
      className="bg-white/90 backdrop-blur-sm border border-white/80 shadow-sm rounded-2xl p-5 md:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-5">
        <h2 className="text-sm font-semibold text-slate-900">
          Agent planning sequence
        </h2>
        <p className="text-xs text-slate-600">
          Live outputs from the four backend tools for your current query
        </p>
      </div>

      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 lg:gap-2">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const isWarn = step.status === 'warning';
          const palette = STEP_PALETTES[index % STEP_PALETTES.length];

          return (
            <li key={step.toolName} className="relative flex items-stretch gap-2">
              <div
                className={`flex-1 rounded-xl border px-3.5 py-3 transition-colors ${
                  loading
                    ? 'border-slate-200 bg-slate-50 opacity-60'
                    : isWarn
                      ? 'border-rose-200 bg-rose-50/90'
                      : palette.card
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span
                    className={`font-mono text-[11px] font-semibold truncate ${
                      isWarn ? 'text-rose-800' : palette.label
                    }`}
                  >
                    {step.step}. {step.toolName === 'decision' ? 'Total <= Budget?' : step.toolName}
                  </span>
                  {isWarn ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-rose-700 shrink-0" />
                  ) : (
                    <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${palette.icon}`} />
                  )}
                </div>
                <p
                  className={`text-xs font-semibold tabular-nums truncate ${
                    isWarn ? 'text-rose-950' : 'text-slate-900'
                  }`}
                  title={step.resultSummary}
                >
                  {step.resultSummary}
                </p>
              </div>
              {!isLast && (
                <div
                  className="hidden lg:flex items-center justify-center shrink-0 text-slate-400"
                  aria-hidden="true"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
