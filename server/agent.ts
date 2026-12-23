import fs from 'fs';
import path from 'path';
import type {
  AgentToolStep,
  AlternativePlan,
  Attraction,
  CostBreakdown,
  DayItinerary,
  DestinationData,
  DestinationSummary,
  HotelOption,
  ItineraryItem,
  ShortfallReason,
  TransportOption,
  TripPlanRequest,
  TripPlanResponse,
} from '../src/types';

const DATA_PATH = path.resolve(process.cwd(), 'server/data/destinations.json');

export function loadDestinations(): DestinationData[] {
  const raw = fs.readFileSync(DATA_PATH, 'utf-8');
  return JSON.parse(raw) as DestinationData[];
}

/**
 * Required Backend Agent Tool 1: search_transport()
 * Finds available transport options sorted cheapest-first and returns the cheapest match.
 */
export function search_transport(
  destination: DestinationData,
  preferredTransportId?: string
): { cheapest: TransportOption; selected: TransportOption; options: TransportOption[] } {
  const sorted = [...destination.transportOptions].sort(
    (a, b) => a.roundTripCost - b.roundTripCost
  );
  const cheapest = sorted[0];
  const selected =
    (preferredTransportId && sorted.find((t) => t.id === preferredTransportId)) || cheapest;
  return { cheapest, selected, options: sorted };
}

/**
 * Required Backend Agent Tool 2: search_hotels()
 * Finds suitable hotels for the 2-day trip (1 night) sorted cheapest-first.
 */
export function search_hotels(
  destination: DestinationData,
  preferredHotelId?: string
): { cheapest: HotelOption; selected: HotelOption; options: HotelOption[] } {
  const sorted = [...destination.hotelOptions].sort(
    (a, b) => a.pricePerNight - b.pricePerNight
  );
  const cheapest = sorted[0];
  const selected =
    (preferredHotelId && sorted.find((h) => h.id === preferredHotelId)) || cheapest;
  return { cheapest, selected, options: sorted };
}

/**
 * Required Backend Agent Tool 3: get_attractions()
 * Returns tourist attractions for Day 1 and Day 2, with optional filter for free-only spots.
 */
export function get_attractions(
  destination: DestinationData,
  includePaidAttractions = true
): { all: Attraction[]; active: Attraction[]; totalEntryFees: number } {
  const all = destination.attractions;
  const active = includePaidAttractions ? all : all.filter((a) => a.entryFee === 0);
  const totalEntryFees = active.reduce((sum, a) => sum + a.entryFee, 0);
  return { all, active, totalEntryFees };
}

/**
 * Required Backend Agent Tool 4: calculate_total()
 * Calculates transport, hotel (1 night), food (2 days), attractions, and local commute.
 */
export function calculate_total(params: {
  transport: TransportOption;
  hotel: HotelOption;
  attractions: Attraction[];
  foodPerDay: number;
  localCommute: number;
  budget: number;
  nights?: number;
  days?: number;
}): CostBreakdown {
  const nights = params.nights ?? 1;
  const days = params.days ?? 2;
  const transportCost = params.transport.roundTripCost;
  const hotelCost = params.hotel.pricePerNight * nights;
  const foodCost = params.foodPerDay * days;
  const attractionsCost = params.attractions.reduce((sum, a) => sum + a.entryFee, 0);
  const localCommuteCost = params.localCommute;

  const total = transportCost + hotelCost + foodCost + attractionsCost + localCommuteCost;
  const remaining = Math.max(0, params.budget - total);
  const shortfall = Math.max(0, total - params.budget);

  return {
    transport: transportCost,
    hotel: hotelCost,
    food: foodCost,
    attractions: attractionsCost,
    localCommute: localCommuteCost,
    total,
    budget: params.budget,
    remaining,
    shortfall,
    fitsBudget: total <= params.budget,
  };
}

function formatINR(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function getDestinationSummaries(budget: number): DestinationSummary[] {
  const destinations = loadDestinations();
  return destinations
    .map((dest) => {
      const transportRes = search_transport(dest);
      const hotelRes = search_hotels(dest);
      const attrFree = get_attractions(dest, false);
      const attrAll = get_attractions(dest, true);

      const minBreakdown = calculate_total({
        transport: transportRes.cheapest,
        hotel: hotelRes.cheapest,
        attractions: attrFree.active,
        foodPerDay: dest.budgetFoodPerDay,
        localCommute: dest.localCommuteTwoDays,
        budget,
      });

      const stdBreakdown = calculate_total({
        transport: transportRes.cheapest,
        hotel: hotelRes.cheapest,
        attractions: attrAll.active,
        foodPerDay: dest.dailyFoodBudget,
        localCommute: dest.localCommuteTwoDays,
        budget,
      });

      return {
        id: dest.id,
        name: dest.name,
        state: dest.state,
        region: dest.region,
        tagline: dest.tagline,
        image: dest.image,
        defaultOrigin: dest.defaultOrigin,
        bestSeason: dest.bestSeason,
        minTotalCost: minBreakdown.total,
        standardTotalCost: stdBreakdown.total,
        cheapestTransportCost: transportRes.cheapest.roundTripCost,
        cheapestHotelCost: hotelRes.cheapest.pricePerNight,
        attractionsCount: attrAll.all.length,
        fitsBudget: minBreakdown.total <= budget,
        difference: budget - minBreakdown.total,
      };
    })
    .sort((a, b) => a.minTotalCost - b.minTotalCost);
}

function buildDayWiseItinerary(
  destination: DestinationData,
  transport: TransportOption,
  hotel: HotelOption,
  activeAttractions: Attraction[],
  foodPerDay: number,
  originCity: string
): DayItinerary[] {
  const halfTransport = Math.round(transport.roundTripCost / 2);
  const mealShare = Math.round(foodPerDay / 2);

  const day1Attr = activeAttractions.filter((a) => a.day === 1);
  const day2Attr = activeAttractions.filter((a) => a.day === 2);

  const day1Items: ItineraryItem[] = [
    {
      time: '06:00 AM',
      title: `Depart ${originCity} to ${destination.name}`,
      kind: 'Arrival',
      detail: `${transport.mode} · ${transport.provider} (${transport.duration})`,
      cost: halfTransport,
    },
    {
      time: '09:00 AM',
      title: `Bag Drop at ${hotel.name}`,
      kind: 'Hotel',
      detail: `${hotel.type} in ${hotel.neighborhood} · ${hotel.distanceToCenter}`,
      cost: hotel.pricePerNight,
    },
    ...day1Attr.map((a) => ({
      time: a.timeSlot.split('–')[0].trim(),
      title: a.name,
      kind: 'Attraction' as const,
      detail: `${a.description} (${a.duration})`,
      cost: a.entryFee,
      transitTip: a.transitTip,
      image: a.image,
    })),
    {
      time: '01:00 PM & 07:30 PM',
      title: 'Day 1 Meals & Local Refreshments',
      kind: 'Meal',
      detail: 'Lunch & dinner budgeted across local favorites near the sightseeing loop.',
      cost: foodPerDay,
    },
  ];

  const day2Items: ItineraryItem[] = [
    {
      time: '07:30 AM',
      title: 'Morning Tea & Breakfast',
      kind: 'Meal',
      detail: 'Quick local breakfast before heading out for Day 2 stops.',
      cost: mealShare,
    },
    ...day2Attr.map((a) => ({
      time: a.timeSlot.split('–')[0].trim(),
      title: a.name,
      kind: 'Attraction' as const,
      detail: `${a.description} (${a.duration})`,
      cost: a.entryFee,
      transitTip: a.transitTip,
      image: a.image,
    })),
    {
      time: '02:00 PM',
      title: 'Day 2 Lunch & Snacks',
      kind: 'Meal',
      detail: 'Final meal and travel snacks before evening departure.',
      cost: foodPerDay - mealShare,
    },
    {
      time: '05:30 PM',
      title: `Return Journey to ${originCity}`,
      kind: 'Departure',
      detail: `${transport.mode} · ${transport.provider} (${transport.duration})`,
      cost: transport.roundTripCost - halfTransport,
    },
  ];

  return [
    {
      day: 1,
      title: `Arrival, Heritage & Sunset in ${destination.name}`,
      theme: `${destination.state} Highlights`,
      items: day1Items,
      dayTotal: day1Items.reduce((sum, item) => sum + item.cost, 0),
    },
    {
      day: 2,
      title: `Morning Exploration, Local Flavors & Return`,
      theme: 'Day 2 Slow Pace',
      items: day2Items,
      dayTotal: day2Items.reduce((sum, item) => sum + item.cost, 0),
    },
  ];
}

function buildAlternativePlans(
  destination: DestinationData,
  currentBreakdown: CostBreakdown,
  cheapestTransport: TransportOption,
  cheapestHotel: HotelOption,
  selectedTransport: TransportOption,
  selectedHotel: HotelOption,
  budget: number
): AlternativePlan[] {
  const freeAttr = get_attractions(destination, false);
  const allAttr = get_attractions(destination, true);

  const candidates: Array<{
    id: string;
    label: string;
    description: string;
    transport: TransportOption;
    hotel: HotelOption;
    attractions: Attraction[];
    includePaidAttractions: boolean;
    foodMode: 'standard' | 'budget';
    foodPerDay: number;
  }> = [
    {
      id: 'alt-ultra-saver',
      label: 'Lowest-Cost 2-Day Plan',
      description: `Uses ${cheapestTransport.mode} (${cheapestTransport.provider}), ${cheapestHotel.name}, budget meals, and free attractions only.`,
      transport: cheapestTransport,
      hotel: cheapestHotel,
      attractions: freeAttr.active,
      includePaidAttractions: false,
      foodMode: 'budget',
      foodPerDay: destination.budgetFoodPerDay,
    },
    {
      id: 'alt-budget-sightseeing',
      label: 'Budget Stay + All Attractions',
      description: `Swaps to cheapest transport (${cheapestTransport.mode}) and stay (${cheapestHotel.name}) while keeping every sightseeing spot.`,
      transport: cheapestTransport,
      hotel: cheapestHotel,
      attractions: allAttr.active,
      includePaidAttractions: true,
      foodMode: 'budget',
      foodPerDay: destination.budgetFoodPerDay,
    },
    {
      id: 'alt-free-attractions',
      label: 'Keep Choices, Skip Entry Fees',
      description: `Keeps ${selectedTransport.mode} and ${selectedHotel.name}, trimming paid entry tickets to free walks and viewpoints.`,
      transport: selectedTransport,
      hotel: selectedHotel,
      attractions: freeAttr.active,
      includePaidAttractions: false,
      foodMode: 'standard',
      foodPerDay: destination.dailyFoodBudget,
    },
  ];

  // Add a standard balanced upgrade if user is currently on budget and has room
  const midTransport = destination.transportOptions[1] ?? cheapestTransport;
  const midHotel = destination.hotelOptions[1] ?? cheapestHotel;
  if (midTransport.id !== cheapestTransport.id || midHotel.id !== cheapestHotel.id) {
    candidates.push({
      id: 'alt-balanced-comfort',
      label: 'Balanced Comfort Upgrade',
      description: `Upgrades to ${midTransport.mode} (${midTransport.provider}) and ${midHotel.name} for extra comfort.`,
      transport: midTransport,
      hotel: midHotel,
      attractions: allAttr.active,
      includePaidAttractions: true,
      foodMode: 'standard',
      foodPerDay: destination.dailyFoodBudget,
    });
  }

  return candidates.map((c) => {
    const cost = calculate_total({
      transport: c.transport,
      hotel: c.hotel,
      attractions: c.attractions,
      foodPerDay: c.foodPerDay,
      localCommute: destination.localCommuteTwoDays,
      budget,
    });
    return {
      id: c.id,
      label: c.label,
      description: c.description,
      transportId: c.transport.id,
      hotelId: c.hotel.id,
      includePaidAttractions: c.includePaidAttractions,
      foodMode: c.foodMode,
      totalCost: cost.total,
      savingsVsCurrent: currentBreakdown.total - cost.total,
      fitsBudget: cost.fitsBudget,
    };
  });
}

function buildShortfallReasons(
  destination: DestinationData,
  breakdown: CostBreakdown,
  cheapestTransport: TransportOption,
  cheapestHotel: HotelOption,
  selectedTransport: TransportOption,
  selectedHotel: HotelOption
): ShortfallReason[] {
  const reasons: ShortfallReason[] = [];

  if (breakdown.budget < cheapestTransport.roundTripCost) {
    reasons.push({
      title: 'Budget cannot cover round-trip transport',
      detail: `Even the cheapest ${cheapestTransport.mode} to ${destination.name} (${cheapestTransport.provider}) costs ${formatINR(cheapestTransport.roundTripCost)}, which exceeds your entire ${formatINR(breakdown.budget)} budget by ${formatINR(cheapestTransport.roundTripCost - breakdown.budget)}.`,
      amount: cheapestTransport.roundTripCost,
    });
  } else if (selectedTransport.roundTripCost > cheapestTransport.roundTripCost) {
    reasons.push({
      title: 'Higher-tier transport selected',
      detail: `Switching from ${selectedTransport.mode} (${formatINR(selectedTransport.roundTripCost)}) to ${cheapestTransport.mode} (${formatINR(cheapestTransport.roundTripCost)}) saves ${formatINR(selectedTransport.roundTripCost - cheapestTransport.roundTripCost)}.`,
      amount: selectedTransport.roundTripCost - cheapestTransport.roundTripCost,
    });
  }

  if (breakdown.budget < cheapestTransport.roundTripCost + cheapestHotel.pricePerNight) {
    reasons.push({
      title: 'Insufficient funds for 1 night of stay',
      detail: `The lowest-priced accommodation (${cheapestHotel.name}) is ${formatINR(cheapestHotel.pricePerNight)}/night, leaving zero margin for meals or local travel.`,
      amount: cheapestHotel.pricePerNight,
    });
  } else if (selectedHotel.pricePerNight > cheapestHotel.pricePerNight) {
    reasons.push({
      title: 'Cheaper hotel option is available',
      detail: `Switching from ${selectedHotel.name} (${formatINR(selectedHotel.pricePerNight)}) to ${cheapestHotel.name} (${formatINR(cheapestHotel.pricePerNight)}) saves ${formatINR(selectedHotel.pricePerNight - cheapestHotel.pricePerNight)}.`,
      amount: selectedHotel.pricePerNight - cheapestHotel.pricePerNight,
    });
  }

  const minFood = destination.budgetFoodPerDay * 2;
  reasons.push({
    title: 'Essential 2-day meals & local commute',
    detail: `Basic meals for 2 days (${formatINR(minFood)}) plus local autos/buses (${formatINR(destination.localCommuteTwoDays)}) add a fixed baseline of ${formatINR(minFood + destination.localCommuteTwoDays)}.`,
    amount: minFood + destination.localCommuteTwoDays,
  });

  if (breakdown.attractions > 0) {
    reasons.push({
      title: 'Paid monument & entry tickets',
      detail: `Skipping paid attraction entry tickets trims ${formatINR(breakdown.attractions)} from the plan while keeping free walks and viewpoints.`,
      amount: breakdown.attractions,
    });
  }

  return reasons;
}

export function runTripPlannerAgent(request: TripPlanRequest): TripPlanResponse {
  const destinations = loadDestinations();
  const destination =
    destinations.find((d) => d.id === request.destinationId) ?? destinations[0];

  const budget = Math.max(0, Math.round(Number(request.budget) || 0));
  const includePaidAttractions = request.includePaidAttractions ?? true;
  const foodMode: 'standard' | 'budget' = request.foodMode ?? 'standard';
  const originCity = (request.originCity || destination.defaultOrigin).trim();
  const travelDate = request.travelDate || getUpcomingWeekendDate();

  // Execute the 4 required agent tools in sequence
  const transportResult = search_transport(destination, request.selectedTransportId);
  const hotelResult = search_hotels(destination, request.selectedHotelId);
  const attractionsResult = get_attractions(destination, includePaidAttractions);

  const foodPerDay =
    foodMode === 'budget' ? destination.budgetFoodPerDay : destination.dailyFoodBudget;

  const breakdown = calculate_total({
    transport: transportResult.selected,
    hotel: hotelResult.selected,
    attractions: attractionsResult.active,
    foodPerDay,
    localCommute: destination.localCommuteTwoDays,
    budget,
  });

  const minFreeAttr = get_attractions(destination, false);
  const minimumPossible = calculate_total({
    transport: transportResult.cheapest,
    hotel: hotelResult.cheapest,
    attractions: minFreeAttr.active,
    foodPerDay: destination.budgetFoodPerDay,
    localCommute: destination.localCommuteTwoDays,
    budget,
  });

  const workflowSteps: AgentToolStep[] = [
    {
      step: 1,
      toolName: 'search_transport()',
      label: 'Find transport',
      resultSummary: `${transportResult.selected.mode} · ${formatINR(transportResult.selected.roundTripCost)}`,
      status: transportResult.selected.roundTripCost <= budget ? 'ok' : 'warning',
    },
    {
      step: 2,
      toolName: 'search_hotels()',
      label: 'Find stay (1 night)',
      resultSummary: `${hotelResult.selected.type} · ${formatINR(hotelResult.selected.pricePerNight)}`,
      status: hotelResult.selected.pricePerNight <= budget ? 'ok' : 'warning',
    },
    {
      step: 3,
      toolName: 'get_attractions()',
      label: 'Get attractions',
      resultSummary: `${attractionsResult.active.length} spots · ${formatINR(attractionsResult.totalEntryFees)}`,
      status: 'ok',
    },
    {
      step: 4,
      toolName: 'calculate_total()',
      label: 'Calculate total',
      resultSummary: `${formatINR(breakdown.total)} vs ${formatINR(budget)}`,
      status: breakdown.fitsBudget ? 'ok' : 'warning',
    },
    {
      step: 5,
      toolName: 'decision',
      label: 'Total <= Budget?',
      resultSummary: breakdown.fitsBudget ? 'Yes — Itinerary ready' : `No — Short by ${formatINR(breakdown.shortfall)}`,
      status: breakdown.fitsBudget ? 'ok' : 'warning',
    },
  ];

  const itinerary = buildDayWiseItinerary(
    destination,
    transportResult.selected,
    hotelResult.selected,
    attractionsResult.active,
    foodPerDay,
    originCity
  );

  const alternativePlans = buildAlternativePlans(
    destination,
    breakdown,
    transportResult.cheapest,
    hotelResult.cheapest,
    transportResult.selected,
    hotelResult.selected,
    budget
  );

  const shortfallReasons = breakdown.fitsBudget
    ? []
    : buildShortfallReasons(
        destination,
        breakdown,
        transportResult.cheapest,
        hotelResult.cheapest,
        transportResult.selected,
        hotelResult.selected
      );

  const suggestedDestinations = getDestinationSummaries(budget);

  const verdictTitle = breakdown.fitsBudget
    ? `2-day ${destination.name} trip fits your ${formatINR(budget)} budget`
    : `Insufficient budget for a 2-day ${destination.name} trip`;

  const verdictMessage = breakdown.fitsBudget
    ? `Total estimated expenses are ${formatINR(breakdown.total)}, leaving ${formatINR(breakdown.remaining)} unspent for shopping or a comfort upgrade.`
    : minimumPossible.total <= budget
      ? `Your current selection costs ${formatINR(breakdown.total)} (${formatINR(breakdown.shortfall)} over budget), but switching to our lowest-cost plan brings it down to ${formatINR(minimumPossible.total)} — within your budget.`
      : `A minimum 2-day trip to ${destination.name} requires ${formatINR(minimumPossible.total)}. Your ${formatINR(budget)} budget is short by ${formatINR(minimumPossible.total - budget)} even with the cheapest transport, stay, meals, and free attractions.`;

  return {
    destination: {
      id: destination.id,
      name: destination.name,
      state: destination.state,
      region: destination.region,
      tagline: destination.tagline,
      summary: destination.summary,
      image: destination.image,
      bestSeason: destination.bestSeason,
    },
    memory: {
      originCity,
      destinationId: destination.id,
      budget,
      travelDate,
      foodMode,
      includePaidAttractions,
      selectedTransportId: transportResult.selected.id,
      selectedHotelId: hotelResult.selected.id,
    },
    selectedTransport: transportResult.selected,
    selectedHotel: hotelResult.selected,
    allTransportOptions: transportResult.options,
    allHotelOptions: hotelResult.options,
    attractions: attractionsResult.all,
    activeAttractions: attractionsResult.active,
    breakdown,
    minimumPossibleTotal: minimumPossible.total,
    status: breakdown.fitsBudget ? 'success' : 'insufficient_budget',
    verdictTitle,
    verdictMessage,
    shortfallReasons,
    itinerary,
    alternativePlans,
    suggestedDestinations,
    workflowSteps,
    approvalRequired: {
      message: 'Human approval is required before finalizing transport and hotel bookings.',
      items: [
        {
          label: `Round-trip ${transportResult.selected.mode}`,
          provider: transportResult.selected.provider,
          cost: transportResult.selected.roundTripCost,
        },
        {
          label: `1-Night ${hotelResult.selected.type}`,
          provider: hotelResult.selected.name,
          cost: hotelResult.selected.pricePerNight,
        },
      ],
    },
  };
}

function getUpcomingWeekendDate(): string {
  const date = new Date();
  const day = date.getDay();
  const daysUntilSaturday = (6 - day + 7) % 7 || 7;
  date.setDate(date.getDate() + daysUntilSaturday);
  return date.toISOString().split('T')[0];
}
