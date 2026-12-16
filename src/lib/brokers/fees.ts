import { BrokerId, BrokerMetadata, FeeBreakdown } from "./types";

export const BROKERS: Record<BrokerId, BrokerMetadata> = {
  ticketmaster: {
    id: "ticketmaster",
    name: "Ticketmaster",
    shortName: "TM",
    tagline: "Primary Box Office & Verified Resale",
    badgeColor: "bg-blue-500/15 text-blue-300 border-blue-500/30",
    accentHex: "#3b82f6",
    typicalFeeRate: 0.21,
    flatOrderFee: 5.5,
    feesIncludedInBase: false,
    isPrimaryMarket: true,
  },
  seatgeek: {
    id: "seatgeek",
    name: "SeatGeek",
    shortName: "SG",
    tagline: "Primary Partner & Resale Marketplace",
    badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    accentHex: "#10b981",
    typicalFeeRate: 0.2,
    flatOrderFee: 4.0,
    feesIncludedInBase: false,
    isPrimaryMarket: false,
  },
  stubhub: {
    id: "stubhub",
    name: "StubHub",
    shortName: "SH",
    tagline: "Global Secondary Ticket Exchange",
    badgeColor: "bg-purple-500/15 text-purple-300 border-purple-500/30",
    accentHex: "#a855f7",
    typicalFeeRate: 0.25,
    flatOrderFee: 6.0,
    feesIncludedInBase: false,
    isPrimaryMarket: false,
  },
  vividseats: {
    id: "vividseats",
    name: "Vivid Seats",
    shortName: "VS",
    tagline: "Resale Marketplace + Rewards",
    badgeColor: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    accentHex: "#f43f5e",
    typicalFeeRate: 0.27,
    flatOrderFee: 5.0,
    feesIncludedInBase: false,
    isPrimaryMarket: false,
  },
  tickpick: {
    id: "tickpick",
    name: "TickPick",
    shortName: "TP",
    tagline: "No Buyer Fees — All-In Pricing",
    badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    accentHex: "#f59e0b",
    typicalFeeRate: 0,
    flatOrderFee: 0,
    feesIncludedInBase: true,
    isPrimaryMarket: false,
  },
};

export const BROKER_LIST: BrokerMetadata[] = Object.values(BROKERS);

/**
 * Calculates an FTC-style all-in fee breakdown for a ticket listing.
 * When exact fee data isn't returned by a public API, uses realistic
 * broker-specific fee rates and marks `isEstimated: true`.
 */
export function calculateFeeBreakdown(
  broker: BrokerId,
  basePrice: number,
  options?: {
    quantity?: number;
    exactServiceFee?: number;
    exactOrderFee?: number;
    isEstimated?: boolean;
  }
): FeeBreakdown {
  const meta = BROKERS[broker];
  const qty = Math.max(1, options?.quantity ?? 2);
  const roundedBase = Math.round(basePrice * 100) / 100;

  if (meta.feesIncludedInBase && options?.exactServiceFee === undefined) {
    return {
      basePrice: roundedBase,
      serviceFee: 0,
      orderFeePerTicket: 0,
      allInPrice: roundedBase,
      feePercentage: 0,
      isEstimated: options?.isEstimated ?? false,
    };
  }

  const serviceFee =
    options?.exactServiceFee !== undefined
      ? Math.round(options.exactServiceFee * 100) / 100
      : Math.round(roundedBase * meta.typicalFeeRate * 100) / 100;

  const totalOrderFee =
    options?.exactOrderFee !== undefined
      ? options.exactOrderFee
      : meta.flatOrderFee;
  const orderFeePerTicket = Math.round((totalOrderFee / qty) * 100) / 100;

  const allInPrice =
    Math.round((roundedBase + serviceFee + orderFeePerTicket) * 100) / 100;

  const feePercentage =
    roundedBase > 0
      ? Math.round(((allInPrice - roundedBase) / roundedBase) * 100)
      : 0;

  return {
    basePrice: roundedBase,
    serviceFee,
    orderFeePerTicket,
    allInPrice,
    feePercentage,
    isEstimated: options?.isEstimated ?? true,
  };
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}
