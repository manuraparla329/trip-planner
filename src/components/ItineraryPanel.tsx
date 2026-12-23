import { useState } from 'react';
import {
  AlertTriangle,
  Bus,
  Check,
  Clock,
  Hotel,
  MapPin,
  Plane,
  TrainFront,
  Utensils,
  ArrowRight,
  Star,
} from 'lucide-react';
import type { AlternativePlan, TransportOption, TripPlanResponse } from '../types';
import { formatINR } from '../utils/format';
import { DestinationImage } from './DestinationImage';

export type PlannerTab = 'itinerary' | 'stay-transport' | 'attractions' | 'alternatives';

interface ItineraryPanelProps {
  plan: TripPlanResponse;
  activeTab: PlannerTab;
  onTabChange: (tab: PlannerTab) => void;
  onSelectTransport: (transportId: string) => void;
  onSelectHotel: (hotelId: string) => void;
  onApplyAlternative: (alt: AlternativePlan) => void;
  onSelectDestination: (destinationId: string) => void;
}

function getTransportIcon(mode: TransportOption['mode']) {
  switch (mode) {
    case 'Flight':
      return Plane;
    case 'Train':
      return TrainFront;
    default:
      return Bus;
  }
}

export function ItineraryPanel({
  plan,
  activeTab,
  onTabChange,
  onSelectTransport,
  onSelectHotel,
  onApplyAlternative,
  onSelectDestination,
}: ItineraryPanelProps) {
  const [selectedDay, setSelectedDay] = useState<'all' | 1 | 2>('all');
  const [attractionFilter, setAttractionFilter] = useState<'all' | 'free'>('all');

  const tabs: Array<{ id: PlannerTab; label: string }> = [
    { id: 'itinerary', label: 'Day-wise itinerary' },
    { id: 'attractions', label: 'Places & photos' },
    { id: 'stay-transport', label: 'Transport & hotels' },
    { id: 'alternatives', label: 'Alternative plans' },
  ];

  const visibleDays =
    selectedDay === 'all' ? plan.itinerary : plan.itinerary.filter((d) => d.day === selectedDay);

  const cheapestTransportId = plan.allTransportOptions[0]?.id;
  const cheapestHotelId = plan.allHotelOptions[0]?.id;

  const filteredAttractions =
    attractionFilter === 'free'
      ? plan.attractions.filter((a) => a.entryFee === 0)
      : plan.attractions;

  const affordableSuggestions = plan.suggestedDestinations.filter(
    (d) => d.fitsBudget && d.id !== plan.destination.id
  );

  return (
    <div id="itinerary" className="space-y-6">
      <div className="bg-white/95 backdrop-blur-sm border border-white/90 shadow-md shadow-indigo-950/5 rounded-2xl overflow-hidden">
        <div className="border-b border-slate-200 bg-gradient-to-r from-sky-50/80 via-white to-amber-50/70 px-4 sm:px-6 pt-3 overflow-x-auto">
          <div className="flex items-center gap-6 min-w-max" role="tablist" aria-label="Trip details">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onTabChange(tab.id)}
                  className={`pb-3.5 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-indigo-600 text-indigo-800'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* TAB 1: Day-wise Itinerary with Photos */}
          {activeTab === 'itinerary' && (
            <div className="space-y-6">
              {!plan.breakdown.fitsBudget && (
                <div className="rounded-xl border border-rose-200 bg-gradient-to-br from-rose-50 to-amber-50/70 p-5">
                  <div className="flex items-start gap-3 mb-3">
                    <AlertTriangle className="h-5 w-5 text-rose-700 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-base font-semibold text-rose-950">
                        Why a 2-day trip is not possible at {formatINR(plan.breakdown.budget)}
                      </h3>
                      <p className="text-sm text-rose-900/90 mt-1 leading-relaxed">
                        {plan.verdictMessage}
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-rose-200/70 mt-4">
                    {plan.shortfallReasons.map((reason) => (
                      <div
                        key={reason.title}
                        className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 py-2.5 text-sm"
                      >
                        <div className="pr-4">
                          <span className="font-semibold text-rose-950">{reason.title}</span>
                          <p className="text-xs text-rose-900/80 mt-0.5 leading-relaxed">
                            {reason.detail}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-rose-900 tabular-nums shrink-0">
                          {formatINR(reason.amount)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {affordableSuggestions.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-rose-200/70 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                      <span className="font-medium text-rose-950">Try a destination that fits:</span>
                      {affordableSuggestions.slice(0, 3).map((dest) => (
                        <button
                          key={dest.id}
                          type="button"
                          onClick={() => onSelectDestination(dest.id)}
                          className="inline-flex items-center gap-1 font-semibold text-indigo-800 underline underline-offset-4 hover:text-indigo-900 cursor-pointer whitespace-nowrap"
                        >
                          {dest.name} (from {formatINR(dest.minTotalCost)})
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Day Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-semibold text-slate-900">
                    {plan.breakdown.fitsBudget
                      ? `2-day itinerary for ${plan.destination.name}`
                      : `Reference 2-day draft (${formatINR(plan.breakdown.total)} needed)`}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {plan.selectedTransport.mode} · {plan.selectedHotel.name} ·{' '}
                    {plan.activeAttractions.length} sightseeing stops
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-indigo-50/70 rounded-lg w-fit">
                  {(['all', 1, 2] as const).map((day) => (
                    <button
                      key={String(day)}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        selectedDay === day
                          ? 'bg-white text-indigo-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {day === 'all' ? 'Both days' : `Day ${day}`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Day sections */}
              <div className="space-y-8">
                {visibleDays.map((day) => {
                  const isDayOne = day.day === 1;
                  return (
                    <div key={day.day}>
                      <div
                        className={`flex items-baseline justify-between gap-4 rounded-xl px-4 py-3 mb-2 border ${
                          isDayOne
                            ? 'bg-gradient-to-r from-amber-50 to-rose-50/70 border-amber-200/80'
                            : 'bg-gradient-to-r from-teal-50 to-sky-50/80 border-teal-200/80'
                        }`}
                      >
                        <div>
                          <span
                            className={`text-xs font-semibold ${
                              isDayOne ? 'text-amber-800' : 'text-teal-800'
                            }`}
                          >
                            Day {day.day} · {day.theme}
                          </span>
                          <h4 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                            {day.title}
                          </h4>
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums whitespace-nowrap shrink-0">
                          Est. {formatINR(day.dayTotal)}
                        </span>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {day.items.map((item, idx) => (
                          <div
                            key={`${day.day}-${idx}-${item.title}`}
                            className="flex flex-col sm:flex-row sm:items-start gap-4 py-4"
                          >
                            {item.image ? (
                              <div className="w-full sm:w-32 aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 shrink-0 shadow-xs">
                                <DestinationImage
                                  src={item.image}
                                  alt={item.title}
                                  title={item.title}
                                  className="w-full h-full hover:scale-105 transition-transform duration-300"
                                />
                              </div>
                            ) : (
                              <div className="hidden sm:flex w-32 items-center gap-1.5 font-mono text-xs text-slate-500 tabular-nums pt-1 shrink-0">
                                <Clock className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                                <span>{item.time}</span>
                              </div>
                            )}

                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                {item.image && (
                                  <span className="inline-flex items-center gap-1 font-mono text-xs text-indigo-700 font-medium tabular-nums">
                                    <Clock className="h-3 w-3 shrink-0" />
                                    {item.time}
                                  </span>
                                )}
                                {item.image && <span className="text-xs text-slate-300">·</span>}
                                <span className="sm:hidden font-mono text-xs text-slate-500">
                                  {!item.image ? `${item.time} · ` : ''}
                                </span>
                                <span className="text-xs font-medium text-slate-500">
                                  {item.kind}
                                </span>
                              </div>
                              <h5 className="text-sm font-semibold text-slate-900 mt-0.5">
                                {item.title}
                              </h5>
                              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                                {item.detail}
                              </p>
                              {item.transitTip && (
                                <p className="text-xs text-slate-500 mt-1.5">
                                  Getting there: {item.transitTip}
                                </p>
                              )}
                            </div>

                            <div className="sm:text-right font-mono text-xs font-semibold tabular-nums pt-0.5 whitespace-nowrap shrink-0">
                              {item.cost > 0 ? (
                                <span className="text-slate-900">{formatINR(item.cost)}</span>
                              ) : (
                                <span className="text-emerald-700">Free</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: Attractions Photo Grid */}
          {activeTab === 'attractions' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-semibold text-slate-900">
                    Tourist places in {plan.destination.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {plan.attractions.length} curated places with photos &amp; entry fees
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-indigo-50/70 rounded-lg w-fit">
                  <button
                    type="button"
                    onClick={() => setAttractionFilter('all')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      attractionFilter === 'all'
                        ? 'bg-white text-indigo-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All ({plan.attractions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttractionFilter('free')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      attractionFilter === 'free'
                        ? 'bg-white text-indigo-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Free only ({plan.attractions.filter((a) => a.entryFee === 0).length})
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredAttractions.map((spot) => {
                  const excludedByToggle =
                    !plan.memory.includePaidAttractions && spot.entryFee > 0;
                  return (
                    <article
                      key={spot.id}
                      className={`group rounded-2xl border border-slate-200 overflow-hidden bg-white flex flex-col transition-shadow hover:shadow-md ${
                        excludedByToggle ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                        <DestinationImage
                          src={spot.image || plan.destination.image}
                          alt={spot.name}
                          title={spot.name}
                          className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent p-4 flex items-end justify-between gap-2">
                          <span className="text-xs font-semibold text-white">
                            Day {spot.day} · {spot.category}
                          </span>
                          <span className="font-mono text-xs font-semibold text-amber-200 tabular-nums">
                            {spot.entryFee === 0 ? 'Free entry' : formatINR(spot.entryFee)}
                          </span>
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                            <span>{spot.name}</span>
                          </h4>
                          <p className="text-xs text-slate-500 mt-1">
                            {spot.timeSlot} · {spot.duration}
                          </p>
                          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                            {spot.description}
                          </p>
                        </div>
                        <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                          Tip: {spot.transitTip}
                          {excludedByToggle ? ' · Skipped to save budget' : ''}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: Transport & Hotels */}
          {activeTab === 'stay-transport' && (
            <div className="space-y-8">
              <div>
                <div className="flex items-baseline justify-between gap-4 mb-4">
                  <div>
                    <h3 className="font-display text-xl font-semibold text-slate-900">
                      Available transport
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Round-trip options from {plan.memory.originCity} to {plan.destination.name} (sorted cheapest first)
                    </p>
                  </div>
                  <span className="text-xs text-indigo-700 font-mono font-medium">search_transport()</span>
                </div>

                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {plan.allTransportOptions.map((option) => {
                    const Icon = getTransportIcon(option.mode);
                    const isSelected = option.id === plan.selectedTransport.id;
                    const isCheapest = option.id === cheapestTransportId;

                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => onSelectTransport(option.id)}
                        className={`w-full text-left p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-gradient-to-r from-indigo-50/90 to-sky-50/70'
                            : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div
                            className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-gradient-to-br from-indigo-600 to-sky-500 text-white'
                                : 'bg-sky-50 text-sky-700'
                            }`}
                          >
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="text-sm font-semibold text-slate-900">
                                {option.provider}
                              </span>
                              <span className="text-xs text-slate-400">·</span>
                              <span className="text-xs text-slate-600">{option.mode}</span>
                              {isCheapest && (
                                <>
                                  <span className="text-xs text-slate-400">·</span>
                                  <span className="text-xs font-semibold text-emerald-700">
                                    Lowest fare
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                              {option.route} · {option.duration} · {option.departureNote}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-13 sm:pl-0">
                          <div className="sm:text-right">
                            <span className="font-mono text-base font-semibold text-slate-900 tabular-nums block">
                              {formatINR(option.roundTripCost)}
                            </span>
                            <span className="text-[11px] text-slate-500">round trip</span>
                          </div>
                          <span
                            className={`inline-flex items-center justify-center h-6 w-6 rounded-full border shrink-0 ${
                              isSelected
                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                            aria-hidden="true"
                          >
                            {isSelected && <Check className="h-3.5 w-3.5" />}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-4 mb-4">
                  <div>
                    <h3 className="font-display text-xl font-semibold text-slate-900">
                      Suitable hotels &amp; stays
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      1-night stay options in {plan.destination.name} (sorted cheapest first)
                    </p>
                  </div>
                  <span className="text-xs text-amber-700 font-mono font-medium">search_hotels()</span>
                </div>

                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {plan.allHotelOptions.map((hotel) => {
                    const isSelected = hotel.id === plan.selectedHotel.id;
                    const isCheapest = hotel.id === cheapestHotelId;

                    return (
                      <button
                        key={hotel.id}
                        type="button"
                        onClick={() => onSelectHotel(hotel.id)}
                        className={`w-full text-left p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-gradient-to-r from-amber-50/90 to-rose-50/60'
                            : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div
                            className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-gradient-to-br from-amber-500 to-rose-500 text-white'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            <Hotel className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="text-sm font-semibold text-slate-900">
                                {hotel.name}
                              </span>
                              <span className="text-xs text-slate-400">·</span>
                              <span className="text-xs text-slate-600">{hotel.type}</span>
                              {isCheapest && (
                                <>
                                  <span className="text-xs text-slate-400">·</span>
                                  <span className="text-xs font-semibold text-emerald-700">
                                    Most affordable
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2">
                              <span className="inline-flex items-center gap-1">
                                <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                                {hotel.rating.toFixed(1)}
                              </span>
                              <span>·</span>
                              <span>{hotel.neighborhood}</span>
                              <span>·</span>
                              <span>{hotel.distanceToCenter}</span>
                            </p>
                            <p className="text-[11px] text-slate-500 mt-1">
                              {hotel.amenities.join(' · ')}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-13 sm:pl-0">
                          <div className="sm:text-right">
                            <span className="font-mono text-base font-semibold text-slate-900 tabular-nums block">
                              {formatINR(hotel.pricePerNight)}
                            </span>
                            <span className="text-[11px] text-slate-500">per night</span>
                          </div>
                          <span
                            className={`inline-flex items-center justify-center h-6 w-6 rounded-full border shrink-0 ${
                              isSelected
                                ? 'bg-amber-600 border-amber-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                            aria-hidden="true"
                          >
                            {isSelected && <Check className="h-3.5 w-3.5" />}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Alternative Plans */}
          {activeTab === 'alternatives' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  Alternative cost plans
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Compare cheaper transport, stay, meal, and ticket combinations in one click
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {plan.alternativePlans.map((alt, i) => {
                  const savesMoney = alt.savingsVsCurrent > 0;
                  const costsMore = alt.savingsVsCurrent < 0;
                  const tint = [
                    'bg-gradient-to-br from-emerald-50/70 to-teal-50/50 border-emerald-200/80',
                    'bg-gradient-to-br from-sky-50/70 to-indigo-50/50 border-sky-200/80',
                    'bg-gradient-to-br from-amber-50/70 to-orange-50/40 border-amber-200/80',
                    'bg-gradient-to-br from-violet-50/70 to-rose-50/40 border-violet-200/80',
                  ][i % 4];

                  return (
                    <div
                      key={alt.id}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-4 ${tint}`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h4 className="text-sm font-semibold text-slate-900">{alt.label}</h4>
                          <span className="font-mono text-base font-semibold text-slate-900 tabular-nums shrink-0">
                            {formatINR(alt.totalCost)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                          {alt.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-3 text-xs">
                          <span
                            className={`font-semibold ${
                              alt.fitsBudget ? 'text-emerald-800' : 'text-rose-700'
                            }`}
                          >
                            {alt.fitsBudget
                              ? `Fits ${formatINR(plan.breakdown.budget)}`
                              : `Short by ${formatINR(alt.totalCost - plan.breakdown.budget)}`}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-700 font-mono tabular-nums">
                            {savesMoney
                              ? `Saves ${formatINR(alt.savingsVsCurrent)}`
                              : costsMore
                                ? `+${formatINR(Math.abs(alt.savingsVsCurrent))} upgrade`
                                : 'Current selection'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onApplyAlternative(alt)}
                        className="w-full rounded-lg bg-white border border-slate-200/90 px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-indigo-700 hover:border-indigo-700 hover:text-white transition-colors cursor-pointer"
                      >
                        Apply this plan
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl bg-sky-50/80 border border-sky-200/80 p-4 flex items-start gap-3">
                <Utensils className="h-4 w-4 text-sky-700 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-700 leading-relaxed">
                  Meal mode adjusts daily food allocation between local thalis/street snacks (budget)
                  and sit-down cafes (standard). Local commute stays constant for essential autos and buses.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
