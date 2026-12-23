import { useState } from 'react';
import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import type { BookingApprovalResponse, TripPlanResponse } from '../types';
import { formatINR, formatShortDate } from '../utils/format';

interface ApprovalModalProps {
  plan: TripPlanResponse;
  onClose: () => void;
}

export function ApprovalModal({ plan, onClose }: ApprovalModalProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<BookingApprovalResponse | null>(null);

  async function handleApprove() {
    if (!confirmed) {
      setError('Please check the confirmation box to approve these bookings.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/approve-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinationId: plan.destination.id,
          selectedTransportId: plan.selectedTransport.id,
          selectedHotelId: plan.selectedHotel.id,
          travelDate: plan.memory.travelDate,
          approved: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not record booking approval.');
      }
      setReceipt(data as BookingApprovalResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approval-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-100">
          <div>
            <h3
              id="approval-modal-title"
              className="font-display text-xl font-semibold text-slate-900"
            >
              {receipt ? 'Demo approval confirmed' : 'Approve transport & hotel'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Human-in-the-loop step before any final reservation or payment
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {receipt ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl bg-emerald-50 border border-emerald-200 p-4">
                <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-emerald-950">
                    Reference ID: <span className="font-mono">{receipt.referenceId}</span>
                  </p>
                  <p className="text-xs text-emerald-900 mt-1 leading-relaxed">
                    {receipt.message}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 text-sm">
                <div className="flex justify-between py-2.5 gap-3">
                  <span className="text-slate-500">Destination</span>
                  <span className="font-medium text-slate-900">{receipt.destinationName}</span>
                </div>
                <div className="flex justify-between py-2.5 gap-3">
                  <span className="text-slate-500">Travel date</span>
                  <span className="font-medium text-slate-900">
                    {formatShortDate(receipt.travelDate)}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 gap-3">
                  <span className="text-slate-500">Transport</span>
                  <span className="font-medium text-slate-900 text-right">
                    {receipt.transportProvider}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 gap-3">
                  <span className="text-slate-500">Stay</span>
                  <span className="font-medium text-slate-900 text-right">{receipt.hotelName}</span>
                </div>
                <div className="flex justify-between py-2.5 gap-3 font-semibold">
                  <span className="text-slate-900">Approved booking total</span>
                  <span className="font-mono text-slate-900 tabular-nums">
                    {formatINR(receipt.totalAmount)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              <p className="text-sm text-slate-600 leading-relaxed">
                TripWise planned your {plan.destination.name} trip automatically. Because real
                travel bookings involve money, please review and approve these two items explicitly:
              </p>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                {plan.approvalRequired.items.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm"
                  >
                    <div>
                      <span className="font-semibold text-slate-900 block">{item.label}</span>
                      <span className="text-xs text-slate-500">{item.provider}</span>
                    </div>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(item.cost)}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-4 px-4 py-3 bg-slate-50 text-sm">
                  <span className="font-semibold text-slate-900">Booking subtotal (mock)</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(
                      plan.selectedTransport.roundTripCost + plan.selectedHotel.pricePerNight
                    )}
                  </span>
                </div>
              </div>

              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => {
                    setConfirmed(e.target.checked);
                    if (e.target.checked) setError(null);
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  I approve this round-trip transport and 1-night hotel selection for{' '}
                  <strong>{plan.destination.name}</strong> ({formatShortDate(plan.memory.travelDate)}
                  ). I understand this is a mock demo and no real payment occurs.
                </span>
              </label>

              {error && (
                <p className="text-xs font-medium text-red-700" role="alert">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {submitting ? 'Confirming…' : 'Confirm demo approval'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
