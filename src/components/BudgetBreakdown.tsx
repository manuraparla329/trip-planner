import { Download, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { CostBreakdown, TripPlanResponse } from '../types';
import { formatINR } from '../utils/format';

interface BudgetBreakdownProps {
  plan: TripPlanResponse;
  onFoodModeChange: (mode: 'standard' | 'budget') => void;
  onTogglePaidAttractions: (includePaid: boolean) => void;
  onDownload: () => void;
  onOpenApproval: () => void;
  onApplyMinimumBudget: () => void;
}

const SEGMENTS: Array<{
  key: keyof Pick<CostBreakdown, 'transport' | 'hotel' | 'food' | 'attractions' | 'localCommute'>;
  label: string;
  barClass: string;
  note: string;
}> = [
  { key: 'transport', label: 'Transport', barClass: 'bg-indigo-600', note: 'Round trip' },
  { key: 'hotel', label: 'Hotel', barClass: 'bg-sky-500', note: '1 night stay' },
  { key: 'food', label: 'Food', barClass: 'bg-emerald-500', note: '2 days meals' },
  { key: 'attractions', label: 'Attractions', barClass: 'bg-amber-500', note: 'Entry tickets' },
  { key: 'localCommute', label: 'Local Commute', barClass: 'bg-rose-400', note: 'Autos & buses' },
];

export function BudgetBreakdown({
  plan,
  onFoodModeChange,
  onTogglePaidAttractions,
  onDownload,
  onOpenApproval,
  onApplyMinimumBudget,
}: BudgetBreakdownProps) {
  const { breakdown, memory, minimumPossibleTotal } = plan;
  const totalBase = Math.max(breakdown.total, 1);

  return (
    <aside
      id="cost-breakdown"
      className="bg-white/95 backdrop-blur-sm border border-white/90 shadow-md shadow-indigo-950/5 rounded-2xl overflow-hidden lg:sticky lg:top-24"
    >
      <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-600 px-6 py-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">
              Budget breakdown
            </h2>
            <p className="text-xs text-white/85 mt-0.5">
              2 days, 1 night · {plan.destination.name}
            </p>
          </div>
          {breakdown.fitsBudget ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-100 whitespace-nowrap shrink-0">
              <CheckCircle2 className="h-4 w-4 text-emerald-200" />
              Fits budget
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-100 whitespace-nowrap shrink-0">
              <AlertCircle className="h-4 w-4 text-amber-200" />
              Over budget
            </span>
          )}
        </div>
        <div className="mt-4 flex items-baseline justify-between">
          <span className="text-xs text-white/80">Total estimated cost</span>
          <span className="font-mono text-2xl font-semibold text-white tabular-nums">
            {formatINR(breakdown.total)}
          </span>
        </div>
      </div>

      <div className="p-6">
        {/* Stacked proportional bar */}
        <div
          className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex mb-5"
          role="img"
          aria-label="Expense distribution across transport, hotel, food, attractions, and local commute"
        >
          {SEGMENTS.map((seg) => {
            const val = breakdown[seg.key];
            if (val <= 0) return null;
            const pct = Math.max((val / totalBase) * 100, 3);
            return (
              <div
                key={seg.key}
                className={`${seg.barClass} h-full transition-all duration-200`}
                style={{ width: `${pct}%` }}
                title={`${seg.label}: ${formatINR(val)}`}
              />
            );
          })}
        </div>

        {/* Cost ledger table */}
        <div className="divide-y divide-slate-100 text-sm">
          {SEGMENTS.map((seg) => (
            <div key={seg.key} className="flex items-center justify-between py-2.5 gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-sm shrink-0 ${seg.barClass}`}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-slate-800">{seg.label}</span>
                </div>
                <span className="text-[11px] text-slate-500 pl-4.5 block">{seg.note}</span>
              </div>
              <span className="font-mono text-sm font-medium text-slate-900 tabular-nums shrink-0">
                {formatINR(breakdown[seg.key])}
              </span>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="mt-2 pt-3 border-t border-slate-200 space-y-2">
          <div className="flex items-baseline justify-between text-xs text-slate-600">
            <span>Your travel budget</span>
            <span className="font-mono font-medium tabular-nums">{formatINR(breakdown.budget)}</span>
          </div>
          {breakdown.fitsBudget ? (
            <div className="flex items-baseline justify-between pt-2.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-900">
              <span>Remaining balance</span>
              <span className="font-mono tabular-nums">{formatINR(breakdown.remaining)}</span>
            </div>
          ) : (
            <div className="flex items-baseline justify-between pt-2.5 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-sm font-semibold text-rose-900">
              <span>Budget shortfall</span>
              <span className="font-mono tabular-nums">−{formatINR(breakdown.shortfall)}</span>
            </div>
          )}
        </div>

        {/* Interactive preference tuning */}
        <div className="mt-5 pt-5 border-t border-slate-100 space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-2">
              Meal preference (2 days)
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-indigo-50/70 rounded-lg">
              <button
                type="button"
                onClick={() => onFoodModeChange('budget')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  memory.foodMode === 'budget'
                    ? 'bg-white text-indigo-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Budget meals
              </button>
              <button
                type="button"
                onClick={() => onFoodModeChange('standard')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  memory.foodMode === 'standard'
                    ? 'bg-white text-indigo-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Standard meals
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 cursor-pointer select-none py-1">
            <span className="text-xs font-medium text-slate-700">
              Include paid attraction tickets
            </span>
            <input
              type="checkbox"
              checked={memory.includePaidAttractions}
              onChange={(e) => onTogglePaidAttractions(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
            />
          </label>
        </div>

        {/* Action buttons */}
        <div className="mt-5 space-y-2.5 no-print">
          {breakdown.fitsBudget ? (
            <button
              type="button"
              onClick={onOpenApproval}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-opacity cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              Review &amp; approve booking
            </button>
          ) : (
            <button
              type="button"
              onClick={onApplyMinimumBudget}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 transition-opacity cursor-pointer"
            >
              Test with {formatINR(minimumPossibleTotal)} budget
            </button>
          )}

          <button
            type="button"
            onClick={onDownload}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/40 px-4 py-2.5 text-sm font-medium text-indigo-900 hover:bg-indigo-50 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4 text-indigo-700" />
            Download itinerary (.txt)
          </button>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          Mock pricing for demonstration. Final transport and hotel bookings always require explicit human approval.
        </p>
      </div>
    </aside>
  );
}
