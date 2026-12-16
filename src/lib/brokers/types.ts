export type BrokerId =
  | "ticketmaster"
  | "seatgeek"
  | "stubhub"
  | "vividseats"
  | "tickpick";

export type EventCategory = "concerts" | "sports" | "comedy" | "theater";

export type SeatTier = "floor" | "lower" | "club" | "upper";

export interface BrokerMetadata {
  id: BrokerId;
  name: string;
  shortName: string;
  tagline: string;
  badgeColor: string;
  accentHex: string;
  /** Typical buyer fee rate as a decimal (e.g. 0.22 = 22%). TickPick is 0. */
  typicalFeeRate: number;
  /** Typical flat per-order fulfillment/processing fee in USD. */
  flatOrderFee: number;
  /** Whether the broker's public prices already include all fees. */
  feesIncludedInBase: boolean;
  isPrimaryMarket: boolean;
}

export interface FeeBreakdown {
  basePrice: number;
  serviceFee: number;
  orderFeePerTicket: number;
  allInPrice: number;
  feePercentage: number;
  isEstimated: boolean;
}

export interface BrokerListing {
  id: string;
  broker: BrokerId;
  section: string;
  normalizedSection: string;
  row: string;
  tier: SeatTier;
  quantityAvailable: number[];
  deliveryType: "Mobile Transfer" | "Instant Download" | "Mobile Entry";
  isVerifiedPrimary?: boolean;
  dealScore?: number; // 1-10 deal rating
  notes?: string;
  fees: FeeBreakdown;
  rawUrl: string;
  affiliateUrl: string;
}

export interface VenueMapData {
  sectionLevelUrl?: string;
  seatLevelUrl?: string;
  venueLayoutLevel?: string;
  sourceBroker?: BrokerId;
}

export interface SectionGetInPrice {
  normalizedSection: string;
  displaySection: string;
  tier: SeatTier;
  lowestAllInPrice: number;
  lowestBasePrice: number;
  cheapestBroker: BrokerId;
  cheapestAffiliateUrl: string;
  listingCount: number;
  brokerCount: number;
  savingsVsHighest: number;
}

export interface RawBrokerEvent {
  sourceId: string;
  broker: BrokerId;
  title: string;
  performers: string[];
  category: EventCategory;
  subcategory?: string;
  dateTimeIso: string;
  venueName: string;
  city: string;
  state: string;
  imageUrl?: string;
  eventUrl: string;
  /** Live APIs often provide min/avg/max summary prices before seat-level feeds. */
  minBasePrice?: number;
  maxBasePrice?: number;
  listingCount?: number;
  listings: BrokerListing[];
  venueMap?: VenueMapData;
  isDemoData: boolean;
}

export interface BrokerSummary {
  broker: BrokerId;
  brokerName: string;
  lowestBasePrice: number;
  lowestAllInPrice: number;
  averageAllInPrice: number;
  listingCount: number;
  eventUrl: string;
  affiliateUrl: string;
  isPrimaryMarket: boolean;
  typicalFeeRate: number;
  isEstimatedFees: boolean;
}

export interface SectionComparison {
  normalizedSection: string;
  displaySection: string;
  tier: SeatTier;
  offers: {
    broker: BrokerId;
    listingId: string;
    row: string;
    basePrice: number;
    allInPrice: number;
    serviceFee: number;
    affiliateUrl: string;
  }[];
  cheapestBroker: BrokerId;
  savingsVsHighest: number;
}

export interface AggregatedEvent {
  id: string;
  slug: string;
  title: string;
  performers: string[];
  category: EventCategory;
  subcategory?: string;
  dateTimeIso: string;
  venueName: string;
  city: string;
  state: string;
  imageUrl: string;
  lowestAllInPrice: number;
  lowestBasePrice: number;
  highestBrokerLowestAllIn: number;
  maxSavings: number;
  cheapestBroker: BrokerId;
  totalListings: number;
  brokerSummaries: BrokerSummary[];
  listings: BrokerListing[];
  sectionComparisons: SectionComparison[];
  sectionGetIns: SectionGetInPrice[];
  venueMap?: VenueMapData;
  captureNotice?: string;
  isDemoData: boolean;
}

export interface ProviderStatus {
  broker: BrokerId;
  name: string;
  mode: "live" | "demo";
  configured: boolean;
  envKeyHint: string;
  affiliateConfigured: boolean;
}

export interface SearchQueryParams {
  q?: string;
  category?: EventCategory | "all";
  city?: string;
  broker?: BrokerId | "all";
  sort?: "lowest_price" | "biggest_savings" | "soonest" | "popular";
  mode?: "auto" | "live" | "demo";
}
