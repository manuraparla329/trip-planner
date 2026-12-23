export interface TransportOption {
  id: string;
  mode: 'Bus' | 'Train' | 'Flight' | 'Cab Share';
  provider: string;
  route: string;
  duration: string;
  roundTripCost: number;
  departureNote: string;
  comfort: 'Budget' | 'Standard' | 'Comfort';
}

export interface HotelOption {
  id: string;
  name: string;
  neighborhood: string;
  type: 'Hostel' | 'Guesthouse' | 'Boutique Hotel' | 'Heritage Stay';
  rating: number;
  pricePerNight: number;
  amenities: string[];
  distanceToCenter: string;
}

export interface Attraction {
  id: string;
  name: string;
  category: 'Heritage' | 'Nature' | 'Culture' | 'Beach' | 'Viewpoint' | 'Food Street';
  day: 1 | 2;
  timeSlot: string;
  duration: string;
  entryFee: number;
  description: string;
  transitTip: string;
  image?: string;
}

export interface DestinationData {
  id: string;
  name: string;
  state: string;
  region: string;
  tagline: string;
  summary: string;
  image: string;
  defaultOrigin: string;
  bestSeason: string;
  dailyFoodBudget: number;
  budgetFoodPerDay: number;
  localCommuteTwoDays: number;
  transportOptions: TransportOption[];
  hotelOptions: HotelOption[];
  attractions: Attraction[];
}

export interface DestinationSummary {
  id: string;
  name: string;
  state: string;
  region: string;
  tagline: string;
  image: string;
  defaultOrigin: string;
  bestSeason: string;
  minTotalCost: number;
  standardTotalCost: number;
  cheapestTransportCost: number;
  cheapestHotelCost: number;
  attractionsCount: number;
  fitsBudget: boolean;
  difference: number;
}

export interface CostBreakdown {
  transport: number;
  hotel: number;
  food: number;
  attractions: number;
  localCommute: number;
  total: number;
  budget: number;
  remaining: number;
  shortfall: number;
  fitsBudget: boolean;
}

export interface ItineraryItem {
  time: string;
  title: string;
  kind: 'Arrival' | 'Attraction' | 'Meal' | 'Hotel' | 'Departure';
  detail: string;
  cost: number;
  transitTip?: string;
  image?: string;
}

export interface DayItinerary {
  day: 1 | 2;
  title: string;
  theme: string;
  items: ItineraryItem[];
  dayTotal: number;
}

export interface AgentToolStep {
  step: number;
  toolName: 'search_transport()' | 'search_hotels()' | 'get_attractions()' | 'calculate_total()' | 'decision';
  label: string;
  resultSummary: string;
  status: 'ok' | 'warning';
}

export interface AlternativePlan {
  id: string;
  label: string;
  description: string;
  transportId: string;
  hotelId: string;
  includePaidAttractions: boolean;
  foodMode: 'standard' | 'budget';
  totalCost: number;
  savingsVsCurrent: number;
  fitsBudget: boolean;
}

export interface ShortfallReason {
  title: string;
  detail: string;
  amount: number;
}

export interface TripPlanRequest {
  destinationId: string;
  budget: number;
  originCity?: string;
  travelDate?: string;
  selectedTransportId?: string;
  selectedHotelId?: string;
  includePaidAttractions?: boolean;
  foodMode?: 'standard' | 'budget';
}

export interface TripPlanResponse {
  destination: {
    id: string;
    name: string;
    state: string;
    region: string;
    tagline: string;
    summary: string;
    image: string;
    bestSeason: string;
  };
  memory: {
    originCity: string;
    destinationId: string;
    budget: number;
    travelDate: string;
    foodMode: 'standard' | 'budget';
    includePaidAttractions: boolean;
    selectedTransportId: string;
    selectedHotelId: string;
  };
  selectedTransport: TransportOption;
  selectedHotel: HotelOption;
  allTransportOptions: TransportOption[];
  allHotelOptions: HotelOption[];
  attractions: Attraction[];
  activeAttractions: Attraction[];
  breakdown: CostBreakdown;
  minimumPossibleTotal: number;
  status: 'success' | 'insufficient_budget';
  verdictTitle: string;
  verdictMessage: string;
  shortfallReasons: ShortfallReason[];
  itinerary: DayItinerary[];
  alternativePlans: AlternativePlan[];
  suggestedDestinations: DestinationSummary[];
  workflowSteps: AgentToolStep[];
  approvalRequired: {
    message: string;
    items: Array<{ label: string; provider: string; cost: number }>;
  };
}

export interface BookingApprovalResponse {
  referenceId: string;
  approvedAt: string;
  destinationName: string;
  travelDate: string;
  transportProvider: string;
  hotelName: string;
  totalAmount: number;
  message: string;
}
