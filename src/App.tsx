import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Download,
  IndianRupee,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import type { AlternativePlan, DestinationSummary, TripPlanRequest, TripPlanResponse } from './types';
import { DestinationImage } from './components/DestinationImage';
import { WorkflowStrip } from './components/WorkflowStrip';
import { BudgetBreakdown } from './components/BudgetBreakdown';
import { ItineraryPanel, type PlannerTab } from './components/ItineraryPanel';
import { ApprovalModal } from './components/ApprovalModal';
import { downloadItineraryFile, formatINR } from './utils/format';

const STORAGE_KEY = 'tripwise_agent_memory_v1';

interface SavedMemory {
  destinationId: string;
  originCity: string;
  budget: number;
  travelDate: string;
  foodMode: 'standard' | 'budget';
  includePaidAttractions: boolean;
}

const DESTINATION_CARD_ACCENTS: Record<string, string> = {
  jaipur: 'bg-gradient-to-r from-rose-500 via-orange-400 to-amber-400',
  rishikesh: 'bg-gradient-to-r from-teal-500 via-emerald-500 to-cyan-400',
  goa: 'bg-gradient-to-r from-sky-500 via-cyan-500 to-amber-400',
  ooty: 'bg-gradient-to-r from-emerald-600 via-teal-500 to-sky-400',
  pondicherry: 'bg-gradient-to-r from-amber-400 via-yellow-500 to-cyan-500',
  udaipur: 'bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-400',
};

function getDefaultWeekendDate(): string {
  const date = new Date();
  const day = date.getDay();
  const daysUntilSaturday = (6 - day + 7) % 7 || 7;
  date.setDate(date.getDate() + daysUntilSaturday);
  return date.toISOString().split('T')[0];
}

function loadSavedMemory(): SavedMemory {
  const fallback: SavedMemory = {
    destinationId: 'jaipur',
    originCity: 'New Delhi',
    budget: 8000,
    travelDate: getDefaultWeekendDate(),
    foodMode: 'standard',
    includePaidAttractions: true,
  };

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedMemory>;
    return {
      destinationId: typeof parsed.destinationId === 'string' ? parsed.destinationId : fallback.destinationId,
      originCity: typeof parsed.originCity === 'string' ? parsed.originCity : fallback.originCity,
      budget: typeof parsed.budget === 'number' && Number.isFinite(parsed.budget) ? parsed.budget : fallback.budget,
      travelDate: typeof parsed.travelDate === 'string' ? parsed.travelDate : fallback.travelDate,
      foodMode: parsed.foodMode === 'budget' ? 'budget' : 'standard',
      includePaidAttractions:
        typeof parsed.includePaidAttractions === 'boolean' ? parsed.includePaidAttractions : true,
    };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [initialMemory] = useState<SavedMemory>(() => loadSavedMemory());

  const [destinations, setDestinations] = useState<DestinationSummary[]>([]);
  const [destinationId, setDestinationId] = useState(initialMemory.destinationId);
  const [originCity, setOriginCity] = useState(initialMemory.originCity);
  const [budgetInput, setBudgetInput] = useState(String(initialMemory.budget));
  const [travelDate, setTravelDate] = useState(initialMemory.travelDate);

  const [plan, setPlan] = useState<TripPlanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PlannerTab>('itinerary');
  const [approvalOpen, setApprovalOpen] = useState(false);

  const persistMemory = useCallback((next: TripPlanResponse['memory']) => {
    try {
      const toSave: SavedMemory = {
        destinationId: next.destinationId,
        originCity: next.originCity,
        budget: next.budget,
        travelDate: next.travelDate,
        foodMode: next.foodMode,
        includePaidAttractions: next.includePaidAttractions,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const fetchPlan = useCallback(
    async (req: TripPlanRequest, scrollToResults = false) => {
      setLoading(true);
      setError(null);

      try {
        const res = await fetch('/api/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(req),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not generate a trip plan.');
        }

        const typed = data as TripPlanResponse;
        setPlan(typed);
        setDestinations(typed.suggestedDestinations);
        setDestinationId(typed.memory.destinationId);
        setOriginCity(typed.memory.originCity);
        setBudgetInput(String(typed.memory.budget));
        setTravelDate(typed.memory.travelDate);
        persistMemory(typed.memory);

        if (scrollToResults) {
          document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to reach planner API.');
      } finally {
        setLoading(false);
      }
    },
    [persistMemory]
  );

  useEffect(() => {
    fetchPlan({
      destinationId: initialMemory.destinationId,
      originCity: initialMemory.originCity,
      budget: initialMemory.budget,
      travelDate: initialMemory.travelDate,
      foodMode: initialMemory.foodMode,
      includePaidAttractions: initialMemory.includePaidAttractions,
    });
  }, [fetchPlan, initialMemory]);

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    const parsedBudget = Number(budgetInput);
    if (!Number.isFinite(parsedBudget) || parsedBudget < 0) {
      setError('Enter a valid numeric travel budget in ₹.');
      return;
    }
    fetchPlan(
      {
        destinationId,
        originCity: originCity.trim() || undefined,
        budget: parsedBudget,
        travelDate,
        foodMode: plan?.memory.foodMode ?? 'standard',
        includePaidAttractions: plan?.memory.includePaidAttractions ?? true,
      },
      true
    );
  }

  function handleQuickBudget(amount: number) {
    setBudgetInput(String(amount));
    fetchPlan(
      {
        destinationId,
        originCity: originCity.trim() || undefined,
        budget: amount,
        travelDate,
        selectedTransportId: plan?.selectedTransport.id,
        selectedHotelId: plan?.selectedHotel.id,
        foodMode: plan?.memory.foodMode ?? 'standard',
        includePaidAttractions: plan?.memory.includePaidAttractions ?? true,
      },
      true
    );
  }

  function handleSelectDestination(nextId: string) {
    const summary = destinations.find((d) => d.id === nextId);
    const nextOrigin = summary?.defaultOrigin ?? originCity;
    const parsedBudget = Number(budgetInput) >= 0 ? Number(budgetInput) : 8000;
    setDestinationId(nextId);
    setOriginCity(nextOrigin);
    setActiveTab('itinerary');
    fetchPlan(
      {
        destinationId: nextId,
        originCity: nextOrigin,
        budget: parsedBudget,
        travelDate,
        foodMode: 'standard',
        includePaidAttractions: true,
      },
      true
    );
  }

  function handleSelectTransport(transportId: string) {
    if (!plan) return;
    fetchPlan({
      destinationId: plan.destination.id,
      originCity: plan.memory.originCity,
      budget: plan.memory.budget,
      travelDate: plan.memory.travelDate,
      selectedTransportId: transportId,
      selectedHotelId: plan.selectedHotel.id,
      foodMode: plan.memory.foodMode,
      includePaidAttractions: plan.memory.includePaidAttractions,
    });
  }

  function handleSelectHotel(hotelId: string) {
    if (!plan) return;
    fetchPlan({
      destinationId: plan.destination.id,
      originCity: plan.memory.originCity,
      budget: plan.memory.budget,
      travelDate: plan.memory.travelDate,
      selectedTransportId: plan.selectedTransport.id,
      selectedHotelId: hotelId,
      foodMode: plan.memory.foodMode,
      includePaidAttractions: plan.memory.includePaidAttractions,
    });
  }

  function handleFoodModeChange(foodMode: 'standard' | 'budget') {
    if (!plan) return;
    fetchPlan({
      destinationId: plan.destination.id,
      originCity: plan.memory.originCity,
      budget: plan.memory.budget,
      travelDate: plan.memory.travelDate,
      selectedTransportId: plan.selectedTransport.id,
      selectedHotelId: plan.selectedHotel.id,
      foodMode,
      includePaidAttractions: plan.memory.includePaidAttractions,
    });
  }

  function handleTogglePaidAttractions(includePaidAttractions: boolean) {
    if (!plan) return;
    fetchPlan({
      destinationId: plan.destination.id,
      originCity: plan.memory.originCity,
      budget: plan.memory.budget,
      travelDate: plan.memory.travelDate,
      selectedTransportId: plan.selectedTransport.id,
      selectedHotelId: plan.selectedHotel.id,
      foodMode: plan.memory.foodMode,
      includePaidAttractions,
    });
  }

  function handleApplyAlternative(alt: AlternativePlan) {
    if (!plan) return;
    fetchPlan({
      destinationId: plan.destination.id,
      originCity: plan.memory.originCity,
      budget: plan.memory.budget,
      travelDate: plan.memory.travelDate,
      selectedTransportId: alt.transportId,
      selectedHotelId: alt.hotelId,
      foodMode: alt.foodMode,
      includePaidAttractions: alt.includePaidAttractions,
    });
    setActiveTab('itinerary');
  }

  function handleResetDefault() {
    setDestinationId('jaipur');
    setOriginCity('New Delhi');
    setBudgetInput('8000');
    const weekend = getDefaultWeekendDate();
    setTravelDate(weekend);
    setActiveTab('itinerary');
    fetchPlan({
      destinationId: 'jaipur',
      originCity: 'New Delhi',
      budget: 8000,
      travelDate: weekend,
      foodMode: 'standard',
      includePaidAttractions: true,
    });
  }

  const activeDestSummary = destinations.find((d) => d.id === destinationId);
  const heroImage = plan?.destination.image ?? activeDestSummary?.image ?? '';
  const heroName = plan?.destination.name ?? 'Jaipur';
  const heroTagline =
    plan?.destination.tagline ??
    'Sandstone palaces, bazaars, and hilltop forts built for a crisp weekend.';

  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      {/* Subtle colorful top stripe */}
      <div
        className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-rose-500 to-teal-400 no-print"
        aria-hidden="true"
      />

      {/* Top Bar Contract: strictly 3 zones, gap-8, single-line controls */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-white/80 shadow-xs no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-2xl font-semibold tracking-tight bg-gradient-to-r from-indigo-700 via-blue-700 to-teal-600 bg-clip-text text-transparent whitespace-nowrap shrink-0"
          >
            TripWise
          </a>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-700"
            aria-label="Primary navigation"
          >
            <a
              href="#planner"
              className="hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              Planner
            </a>
            <a
              href="#places-gallery"
              className="hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              Places
            </a>
            <a
              href="#itinerary"
              className="hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              Itinerary
            </a>
            <a
              href="#destinations"
              className="hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              Destinations
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#planner"
              className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              Plan trip
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Vibrant Hero Section */}
        <section className="relative overflow-hidden border-b border-white/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-center">
                <p className="text-xs font-semibold text-indigo-800 mb-3">
                  dreamtravelyaari.com · 2-Day Trip Planner Agent
                </p>
                <h1 className="font-display text-[clamp(2.25rem,3.6vw,3.4rem)] leading-[1.08] font-semibold tracking-tight text-slate-900">
                  Plan a colorful 2-day escape inside your budget.
                </h1>
                <p className="mt-4 text-[15px] leading-relaxed text-slate-700 max-w-md">
                  Enter your destination and budget in rupees. TripWise checks round-trip transport,
                  1-night stays, attractions, and food—then maps out every photo stop or explains
                  any shortfall clearly.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href="#planner"
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap"
                  >
                    Start planning
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleQuickBudget(500)}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white/90 px-4 py-3 text-sm font-semibold text-rose-800 hover:bg-rose-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Test ₹500 low budget
                  </button>
                </div>

                <p className="mt-6 text-xs text-slate-600">
                  Mock pricing data · 6 Indian destinations · Photo-rich 2-day itineraries
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="relative h-full min-h-[270px] sm:min-h-[350px] lg:min-h-[420px] rounded-3xl overflow-hidden bg-slate-200 shadow-lg shadow-indigo-950/10 ring-1 ring-white/80">
                  <DestinationImage
                    src={heroImage}
                    alt={`${heroName} weekend travel landscape`}
                    title={heroName}
                    className="w-full h-full lg:h-full"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-6 sm:p-7">
                    <p className="text-xs font-medium text-amber-200">
                      Featured escape · {plan?.destination.state ?? 'Rajasthan'} · Best{' '}
                      {plan?.destination.bestSeason ?? 'Oct – Mar'}
                    </p>
                    <p className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
                      {heroName}
                    </p>
                    <p className="text-sm text-white/90 mt-1 max-w-lg">{heroTagline}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-width Planner Form Row below Hero Split */}
            <form
              id="planner"
              onSubmit={handleFormSubmit}
              className="mt-10 rounded-2xl border border-white/90 bg-white/90 backdrop-blur-md shadow-md shadow-indigo-950/5 p-4 sm:p-5 no-print"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
                <div className="lg:col-span-3">
                  <label
                    htmlFor="destination-select"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    <MapPin className="h-3.5 w-3.5 text-rose-600" />
                    Destination
                  </label>
                  <select
                    id="destination-select"
                    value={destinationId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setDestinationId(nextId);
                      const found = destinations.find((d) => d.id === nextId);
                      if (found) setOriginCity(found.defaultOrigin);
                    }}
                    className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                  >
                    {destinations.length === 0 ? (
                      <option value="jaipur">Jaipur, Rajasthan</option>
                    ) : (
                      destinations.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}, {d.state} (min {formatINR(d.minTotalCost)})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <label
                    htmlFor="origin-input"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Starting city
                  </label>
                  <input
                    id="origin-input"
                    type="text"
                    value={originCity}
                    onChange={(e) => setOriginCity(e.target.value)}
                    placeholder="New Delhi"
                    className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label
                    htmlFor="date-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    <Calendar className="h-3.5 w-3.5 text-teal-600" />
                    Weekend start
                  </label>
                  <input
                    id="date-input"
                    type="date"
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                  />
                </div>

                <div className="lg:col-span-3">
                  <label
                    htmlFor="budget-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    <IndianRupee className="h-3.5 w-3.5 text-amber-600" />
                    Travel budget (₹)
                  </label>
                  <input
                    id="budget-input"
                    type="number"
                    min={0}
                    step={50}
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                    required
                  />
                </div>

                <div className="lg:col-span-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-600 px-4 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition-opacity whitespace-nowrap cursor-pointer"
                  >
                    {loading ? 'Planning…' : 'Check budget'}
                  </button>
                </div>
              </div>

              <div className="mt-3.5 pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-slate-600 font-medium">Quick tests:</span>
                  {[
                    { label: '₹8,000 Default', amount: 8000 },
                    { label: '₹5,000 Tight', amount: 5000 },
                    { label: '₹500 Low-budget', amount: 500 },
                  ].map((preset) => (
                    <button
                      key={preset.amount}
                      type="button"
                      onClick={() => handleQuickBudget(preset.amount)}
                      className={`rounded-lg border px-2.5 py-1 font-mono font-medium transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                        Number(budgetInput) === preset.amount
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-indigo-50/40'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="inline-flex items-center gap-1.5 text-slate-600 hover:text-indigo-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset defaults
                </button>
              </div>
            </form>

            {error && (
              <div
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 flex items-center gap-2"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 text-rose-700 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </section>

        {/* Main Results Workspace */}
        <section id="results" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
          {!plan && loading ? (
            <div className="space-y-6" aria-busy="true">
              <div className="h-28 rounded-2xl bg-white/80 border border-white animate-pulse" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 h-96 rounded-2xl bg-white/80 border border-white animate-pulse" />
                <div className="lg:col-span-4 h-96 rounded-2xl bg-white/80 border border-white animate-pulse" />
              </div>
            </div>
          ) : plan ? (
            <>
              {/* Live 5-Step Agent Workflow */}
              <WorkflowStrip steps={plan.workflowSteps} loading={loading} />

              {/* Budget Verdict Banner */}
              <div
                className={`rounded-2xl border p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  plan.status === 'success'
                    ? 'bg-gradient-to-r from-emerald-50 via-teal-50/90 to-sky-50/80 border-emerald-200'
                    : 'bg-gradient-to-r from-rose-50 via-orange-50/80 to-amber-50/80 border-rose-200'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  {plan.status === 'success' ? (
                    <CheckCircle2 className="h-6 w-6 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-6 w-6 text-rose-700 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <h2
                      className={`font-display text-xl sm:text-2xl font-semibold ${
                        plan.status === 'success' ? 'text-emerald-950' : 'text-rose-950'
                      }`}
                    >
                      {plan.verdictTitle}
                    </h2>
                    <p
                      className={`text-sm mt-1 leading-relaxed max-w-2xl ${
                        plan.status === 'success' ? 'text-emerald-900' : 'text-rose-900'
                      }`}
                    >
                      {plan.verdictMessage}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
                  {plan.status === 'success' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => downloadItineraryFile(plan)}
                        className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Save itinerary
                      </button>
                      <button
                        type="button"
                        onClick={() => setApprovalOpen(true)}
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Approve booking
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveTab('alternatives')}
                      className="inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      View cheaper alternatives
                    </button>
                  )}
                </div>
              </div>

              {/* Photo Gallery Strip of Places in the Selected Destination */}
              <div
                id="places-gallery"
                className="rounded-2xl bg-white/90 backdrop-blur-sm border border-white/90 shadow-md shadow-indigo-950/5 p-5 sm:p-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-4">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-slate-900">
                      Places you&apos;ll see in {plan.destination.name}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Top highlights across Day 1 and Day 2
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('attractions');
                      document.getElementById('itinerary')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  >
                    Open full photo guide
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {plan.attractions.map((spot) => (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => {
                        setActiveTab('attractions');
                        document.getElementById('itinerary')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 text-left shadow-xs cursor-pointer"
                    >
                      <DestinationImage
                        src={spot.image || plan.destination.image}
                        alt={spot.name}
                        title={spot.name}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent p-2.5">
                        <span className="block text-[10px] font-medium text-amber-200">
                          Day {spot.day} · {spot.entryFee === 0 ? 'Free' : formatINR(spot.entryFee)}
                        </span>
                        <span className="block text-xs font-semibold text-white leading-tight line-clamp-2">
                          {spot.name}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Two-Column Workspace */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8">
                  <ItineraryPanel
                    plan={plan}
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                    onSelectTransport={handleSelectTransport}
                    onSelectHotel={handleSelectHotel}
                    onApplyAlternative={handleApplyAlternative}
                    onSelectDestination={handleSelectDestination}
                  />
                </div>
                <div className="lg:col-span-4">
                  <BudgetBreakdown
                    plan={plan}
                    onFoodModeChange={handleFoodModeChange}
                    onTogglePaidAttractions={handleTogglePaidAttractions}
                    onDownload={() => downloadItineraryFile(plan)}
                    onOpenApproval={() => setApprovalOpen(true)}
                    onApplyMinimumBudget={() => handleQuickBudget(plan.minimumPossibleTotal)}
                  />
                </div>
              </div>
            </>
          ) : null}
        </section>

        {/* Smart Destination Suggestions Grid */}
        <section
          id="destinations"
          className="border-t border-white/80 bg-white/65 backdrop-blur-sm py-14"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
                  Smart destination suggestions
                </h2>
                <p className="text-sm text-slate-700 mt-1">
                  Sorted by lowest 2-day cost against your current{' '}
                  <span className="font-mono font-semibold tabular-nums text-indigo-800">
                    {formatINR(plan?.breakdown.budget ?? (Number(budgetInput) || 8000))}
                  </span>{' '}
                  budget
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {destinations.map((dest) => {
                const isActive = dest.id === plan?.destination.id;
                const accentBar =
                  DESTINATION_CARD_ACCENTS[dest.id] ??
                  'bg-gradient-to-r from-indigo-500 to-teal-400';

                return (
                  <article
                    key={dest.id}
                    className={`group rounded-2xl border overflow-hidden flex flex-col bg-white shadow-sm transition-all hover:shadow-md ${
                      isActive ? 'border-indigo-600 ring-1 ring-indigo-600/20' : 'border-white'
                    }`}
                  >
                    <div className={`h-1.5 w-full ${accentBar}`} aria-hidden="true" />
                    <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
                      <DestinationImage
                        src={dest.image}
                        alt={`${dest.name}, ${dest.state}`}
                        title={dest.name}
                        className="w-full h-full group-hover:scale-[1.04] transition-transform duration-300"
                      />
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                          <span>
                            {dest.state} · {dest.bestSeason}
                          </span>
                          <span
                            className={`font-semibold whitespace-nowrap ${
                              dest.fitsBudget ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {dest.fitsBudget
                              ? 'Fits budget'
                              : `Needs ${formatINR(Math.abs(dest.difference))} more`}
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-semibold text-slate-900">
                          {dest.name}
                        </h3>
                        <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                          {dest.tagline}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                        <div>
                          <span className="text-[11px] text-slate-500 block">
                            2-day min cost
                          </span>
                          <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                            {formatINR(dest.minTotalCost)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectDestination(dest.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                            isActive
                              ? 'bg-gradient-to-r from-indigo-600 to-teal-600 text-white'
                              : 'bg-indigo-50 text-indigo-900 hover:bg-indigo-700 hover:text-white'
                          }`}
                        >
                          {isActive ? 'Currently viewing' : 'Plan 2 days'}
                          {!isActive && <ArrowRight className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Clean Project Summary Table for Presentation */}
        <section className="border-t border-white/80 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl font-semibold text-slate-900 mb-6">
              How TripWise works
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="rounded-2xl bg-white/85 backdrop-blur-sm border border-sky-200/80 p-5">
                <h3 className="text-sm font-semibold text-sky-900">Goal</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Create affordable 2-day travel plans within the user&apos;s rupee budget using mock
                  pricing data.
                </p>
              </div>
              <div className="rounded-2xl bg-white/85 backdrop-blur-sm border border-amber-200/80 p-5">
                <h3 className="text-sm font-semibold text-amber-900">Backend tools</h3>
                <p className="text-xs font-mono text-slate-700 mt-1.5 leading-relaxed">
                  search_transport(), search_hotels(), get_attractions(), calculate_total()
                </p>
              </div>
              <div className="rounded-2xl bg-white/85 backdrop-blur-sm border border-emerald-200/80 p-5">
                <h3 className="text-sm font-semibold text-emerald-900">Planning memory</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Remembers destination, budget, travel date, meal preference, and previous choices
                  between updates.
                </p>
              </div>
              <div className="rounded-2xl bg-white/85 backdrop-blur-sm border border-rose-200/80 p-5">
                <h3 className="text-sm font-semibold text-rose-900">Human approval</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Final booking and payment for round-trip transport and hotel stay require explicit
                  user approval.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Colorful Footer */}
      <footer className="border-t border-white/80 bg-white/85 backdrop-blur-sm py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="font-display text-base font-semibold bg-gradient-to-r from-indigo-700 to-teal-600 bg-clip-text text-transparent">
              TripWise
            </span>
            <span aria-hidden="true">·</span>
            <span>dreamtravelyaari.com</span>
          </div>
          <p>Demo full-stack project powered by Node.js, Express, and mock JSON travel data.</p>
        </div>
      </footer>

      {approvalOpen && plan && (
        <ApprovalModal plan={plan} onClose={() => setApprovalOpen(false)} />
      )}
    </div>
  );
}
