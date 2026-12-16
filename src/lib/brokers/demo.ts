import { buildAffiliateUrl } from "./affiliate";
import { calculateFeeBreakdown } from "./fees";
import {
  BrokerId,
  BrokerListing,
  EventCategory,
  RawBrokerEvent,
  SeatTier,
} from "./types";

interface DemoEventSeed {
  key: string;
  title: string;
  altTitle: string;
  performers: string[];
  category: EventCategory;
  subcategory: string;
  daysFromNow: number;
  timeUtc: string;
  venueName: string;
  city: string;
  state: string;
  imageUrl: string;
  baseAnchor: number; // Base price for upper tier
  brokers: BrokerId[];
  sections: {
    label: string;
    norm: string;
    tier: SeatTier;
    multiplier: number;
    rows: string[];
  }[];
}

const DEMO_SEEDS: DemoEventSeed[] = [
  {
    key: "lakers-celtics",
    title: "Los Angeles Lakers vs. Boston Celtics",
    altTitle: "Boston Celtics at Los Angeles Lakers",
    performers: ["Los Angeles Lakers", "Boston Celtics"],
    category: "sports",
    subcategory: "NBA",
    daysFromNow: 6,
    timeUtc: "03:00:00Z",
    venueName: "Crypto.com Arena",
    city: "Los Angeles",
    state: "CA",
    imageUrl:
      "https://images.unsplash.com/photo-1504450758481-7338eba7524a?auto=format&fit=crop&w=1200&q=80",
    baseAnchor: 145,
    brokers: ["ticketmaster", "seatgeek", "stubhub", "vividseats", "tickpick"],
    sections: [
      { label: "Section 318", norm: "SEC_318", tier: "upper", multiplier: 1.0, rows: ["8", "11", "6"] },
      { label: "Section 210", norm: "SEC_210", tier: "club", multiplier: 1.75, rows: ["4", "7", "3"] },
      { label: "Section 111", norm: "SEC_111", tier: "lower", multiplier: 2.65, rows: ["12", "9", "14"] },
      { label: "Section FLR 2", norm: "FLR_2", tier: "floor", multiplier: 5.4, rows: ["B", "C", "A"] },
    ],
  },
  {
    key: "the-weeknd-msg",
    title: "The Weeknd: After Hours Til Dawn Tour",
    altTitle: "The Weeknd Live in New York",
    performers: ["The Weeknd"],
    category: "concerts",
    subcategory: "Pop / R&B",
    daysFromNow: 11,
    timeUtc: "00:00:00Z",
    venueName: "Madison Square Garden",
    city: "New York",
    state: "NY",
    imageUrl:
      "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=80",
    baseAnchor: 165,
    brokers: ["ticketmaster", "seatgeek", "stubhub", "vividseats", "tickpick"],
    sections: [
      { label: "Section 224", norm: "SEC_224", tier: "upper", multiplier: 1.0, rows: ["14", "10", "16"] },
      { label: "Section 116", norm: "SEC_116", tier: "lower", multiplier: 1.9, rows: ["8", "12", "5"] },
      { label: "Section 106", norm: "SEC_106", tier: "club", multiplier: 2.35, rows: ["6", "9", "4"] },
      { label: "Floor Section B", norm: "FLR_B", tier: "floor", multiplier: 3.4, rows: ["7", "11", "4"] },
    ],
  },
  {
    key: "knicks-heat",
    title: "New York Knicks vs. Miami Heat",
    altTitle: "Miami Heat at New York Knicks",
    performers: ["New York Knicks", "Miami Heat"],
    category: "sports",
    subcategory: "NBA",
    daysFromNow: 4,
    timeUtc: "00:30:00Z",
    venueName: "Madison Square Garden",
    city: "New York",
    state: "NY",
    imageUrl:
      "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80",
    baseAnchor: 128,
    brokers: ["ticketmaster", "seatgeek", "stubhub", "vividseats", "tickpick"],
    sections: [
      { label: "Section 212", norm: "SEC_212", tier: "upper", multiplier: 1.0, rows: ["18", "15", "20"] },
      { label: "Section 108", norm: "SEC_108", tier: "lower", multiplier: 2.2, rows: ["10", "13", "8"] },
      { label: "Chase Bridge 314", norm: "BRIDGE_314", tier: "club", multiplier: 1.65, rows: ["2", "1", "2"] },
    ],
  },
  {
    key: "billie-eilish-chi",
    title: "Billie Eilish: Hit Me Hard and Soft Tour",
    altTitle: "Billie Eilish at United Center",
    performers: ["Billie Eilish"],
    category: "concerts",
    subcategory: "Alternative Pop",
    daysFromNow: 15,
    timeUtc: "01:00:00Z",
    venueName: "United Center",
    city: "Chicago",
    state: "IL",
    imageUrl:
      "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1200&q=80",
    baseAnchor: 132,
    brokers: ["ticketmaster", "seatgeek", "stubhub", "vividseats", "tickpick"],
    sections: [
      { label: "Section 312", norm: "SEC_312", tier: "upper", multiplier: 1.0, rows: ["9", "12", "7"] },
      { label: "Section 214", norm: "SEC_214", tier: "club", multiplier: 1.7, rows: ["5", "3", "6"] },
      { label: "Section 112", norm: "SEC_112", tier: "lower", multiplier: 2.3, rows: ["11", "8", "14"] },
      { label: "GA Pit Floor", norm: "GA_PIT", tier: "floor", multiplier: 3.1, rows: ["GA", "GA", "GA"] },
    ],
  },
  {
    key: "chiefs-bills",
    title: "Kansas City Chiefs vs. Buffalo Bills",
    altTitle: "Buffalo Bills at Kansas City Chiefs",
    performers: ["Kansas City Chiefs", "Buffalo Bills"],
    category: "sports",
    subcategory: "NFL",
    daysFromNow: 9,
    timeUtc: "21:25:00Z",
    venueName: "GEHA Field at Arrowhead Stadium",
    city: "Kansas City",
    state: "MO",
    imageUrl:
      "https://images.unsplash.com/photo-1566577739112-5180d4bf9390?auto=format&fit=crop&w=1200&q=80",
    baseAnchor: 185,
    brokers: ["ticketmaster", "seatgeek", "stubhub", "vividseats", "tickpick"],
    sections: [
      { label: "Section 324", norm: "SEC_324", tier: "upper", multiplier: 1.0, rows: ["22", "18", "26"] },
      { label: "Section 219 Club", norm: "SEC_219", tier: "club", multiplier: 1.95, rows: ["6", "9", "4"] },
      { label: "Section 118", norm: "SEC_118", tier: "lower", multiplier: 2.45, rows: ["15", "11", "19"] },
    ],
  },
  {
    key: "kendrick-sza-la",
    title: "Kendrick Lamar & SZA: Grand National Tour",
    altTitle: "Kendrick Lamar with SZA",
    performers: ["Kendrick Lamar", "SZA"],
    category: "concerts",
    subcategory: "Hip-Hop / R&B",
    daysFromNow: 19,
    timeUtc: "02:30:00Z",
    venueName: "SoFi Stadium",
    city: "Los Angeles",
    state: "CA",
    imageUrl:
      "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=1200&q=80",
    baseAnchor: 155,
    brokers: ["ticketmaster", "seatgeek", "stubhub", "vividseats", "tickpick"],
    sections: [
      { label: "Section 516", norm: "SEC_516", tier: "upper", multiplier: 1.0, rows: ["14", "11", "17"] },
      { label: "Section 234", norm: "SEC_234", tier: "club", multiplier: 1.85, rows: ["7", "5", "10"] },
      { label: "Section 122", norm: "SEC_122", tier: "lower", multiplier: 2.5, rows: ["9", "13", "6"] },
      { label: "Floor Section A4", norm: "FLR_A4", tier: "floor", multiplier: 3.6, rows: ["5", "8", "3"] },
    ],
  },
  {
    key: "bruins-maple-leafs",
    title: "Boston Bruins vs. Toronto Maple Leafs",
    altTitle: "Toronto Maple Leafs at Boston Bruins",
    performers: ["Boston Bruins", "Toronto Maple Leafs"],
    category: "sports",
    subcategory: "NHL",
    daysFromNow: 7,
    timeUtc: "00:00:00Z",
    venueName: "TD Garden",
    city: "Boston",
    state: "MA",
    imageUrl:
      "https://images.unsplash.com/photo-1515703407324-5f753afd8be8?auto=format&fit=crop&w=1200&q=80",
    baseAnchor: 112,
    brokers: ["ticketmaster", "seatgeek", "stubhub", "vividseats", "tickpick"],
    sections: [
      { label: "Balcony 315", norm: "BAL_315", tier: "upper", multiplier: 1.0, rows: ["11", "9", "13"] },
      { label: "Loge 12", norm: "LOGE_12", tier: "lower", multiplier: 2.05, rows: ["14", "10", "16"] },
      { label: "Club 109", norm: "CLUB_109", tier: "club", multiplier: 2.4, rows: ["3", "5", "2"] },
    ],
  },
  {
    key: "dave-chappelle-austin",
    title: "Dave Chappelle Live",
    altTitle: "Dave Chappelle Stand-Up",
    performers: ["Dave Chappelle"],
    category: "comedy",
    subcategory: "Stand-Up Comedy",
    daysFromNow: 13,
    timeUtc: "02:00:00Z",
    venueName: "Moody Center",
    city: "Austin",
    state: "TX",
    imageUrl:
      "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=1200&q=80",
    baseAnchor: 94,
    brokers: ["ticketmaster", "seatgeek", "stubhub", "vividseats", "tickpick"],
    sections: [
      { label: "Section 210", norm: "SEC_210", tier: "upper", multiplier: 1.0, rows: ["8", "10", "6"] },
      { label: "Section 114", norm: "SEC_114", tier: "lower", multiplier: 1.8, rows: ["12", "9", "15"] },
      { label: "Floor Center 2", norm: "FLR_C2", tier: "floor", multiplier: 2.75, rows: ["6", "4", "9"] },
    ],
  },
  {
    key: "hamilton-broadway",
    title: "Hamilton (Broadway)",
    altTitle: "Hamilton - New York",
    performers: ["Hamilton"],
    category: "theater",
    subcategory: "Broadway Musical",
    daysFromNow: 5,
    timeUtc: "00:00:00Z",
    venueName: "Richard Rodgers Theatre",
    city: "New York",
    state: "NY",
    imageUrl:
      "https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=80",
    baseAnchor: 149,
    brokers: ["ticketmaster", "seatgeek", "stubhub", "vividseats", "tickpick"],
    sections: [
      { label: "Rear Mezzanine", norm: "REAR_MEZZ", tier: "upper", multiplier: 1.0, rows: ["F", "H", "E"] },
      { label: "Front Mezzanine", norm: "FRONT_MEZZ", tier: "club", multiplier: 1.65, rows: ["C", "D", "B"] },
      { label: "Orchestra Center", norm: "ORCH_CTR", tier: "floor", multiplier: 2.3, rows: ["J", "L", "H"] },
    ],
  },
  {
    key: "fred-again-miami",
    title: "Fred again.. Live in Miami",
    altTitle: "Fred again.. at Kaseya Center",
    performers: ["Fred again.."],
    category: "concerts",
    subcategory: "Electronic",
    daysFromNow: 17,
    timeUtc: "01:00:00Z",
    venueName: "Kaseya Center",
    city: "Miami",
    state: "FL",
    imageUrl:
      "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80",
    baseAnchor: 88,
    brokers: ["ticketmaster", "seatgeek", "stubhub", "vividseats", "tickpick"],
    sections: [
      { label: "Section 308", norm: "SEC_308", tier: "upper", multiplier: 1.0, rows: ["10", "12", "8"] },
      { label: "Section 117", norm: "SEC_117", tier: "lower", multiplier: 1.75, rows: ["14", "11", "16"] },
      { label: "GA Floor", norm: "GA_FLR", tier: "floor", multiplier: 2.4, rows: ["GA", "GA", "GA"] },
    ],
  },
];

// Deterministic broker pricing modifiers so comparisons stay stable across reloads
// while showing realistic market spreads (e.g., TickPick higher base but $0 fee -> often wins all-in).
const BROKER_PRICE_FACTOR: Record<BrokerId, number> = {
  ticketmaster: 1.02,
  seatgeek: 0.99,
  stubhub: 0.97,
  vividseats: 0.96,
  tickpick: 1.13, // No buyer fees, so base is higher but all-in is frequently lowest
};

const BROKER_DOMAINS: Record<BrokerId, string> = {
  ticketmaster: "https://www.ticketmaster.com/search?q=",
  seatgeek: "https://seatgeek.com/search?search=",
  stubhub: "https://www.stubhub.com/secure/search?q=",
  vividseats: "https://www.vividseats.com/search?searchTerm=",
  tickpick: "https://www.tickpick.com/search/?q=",
};

function hashOffset(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) % 1000;
  }
  return ((h % 17) - 8) / 100; // -8% to +8%
}

function futureIsoDate(daysFromNow: number, timeUtc: string): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromNow);
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${timeUtc}`;
}

export function getDemoRawEvents(): RawBrokerEvent[] {
  const results: RawBrokerEvent[] = [];

  for (const seed of DEMO_SEEDS) {
    const dateTimeIso = futureIsoDate(seed.daysFromNow, seed.timeUtc);

    for (let bIdx = 0; bIdx < seed.brokers.length; bIdx++) {
      const broker = seed.brokers[bIdx];
      const eventUrl = `${BROKER_DOMAINS[broker]}${encodeURIComponent(seed.title)}`;

      const listings: BrokerListing[] = seed.sections.map((sec, sIdx) => {
        const variance = hashOffset(`${seed.key}:${broker}:${sec.norm}`);
        const basePrice = Math.max(
          28,
          Math.round(
            seed.baseAnchor *
              sec.multiplier *
              BROKER_PRICE_FACTOR[broker] *
              (1 + variance)
          )
        );
        const fees = calculateFeeBreakdown(broker, basePrice, {
          isEstimated: broker !== "tickpick",
        });

        const row = sec.rows[(bIdx + sIdx) % sec.rows.length];
        const rawUrl = `${eventUrl}&section=${encodeURIComponent(sec.label)}`;
        const affiliateUrl = buildAffiliateUrl(
          broker,
          rawUrl,
          `${seed.key}_${sec.norm.toLowerCase()}`
        );

        const dealScore = Math.min(
          9.9,
          Math.max(6.2, Math.round((9.2 - variance * 12) * 10) / 10)
        );

        return {
          id: `${seed.key}-${broker}-${sec.norm.toLowerCase()}`,
          broker,
          section: sec.label,
          normalizedSection: sec.norm,
          row,
          tier: sec.tier,
          quantityAvailable:
            sec.tier === "floor" ? [1, 2, 4] : [1, 2, 3, 4, 6],
          deliveryType:
            broker === "ticketmaster"
              ? "Mobile Entry"
              : broker === "tickpick"
              ? "Instant Download"
              : "Mobile Transfer",
          isVerifiedPrimary: broker === "ticketmaster",
          dealScore,
          notes:
            broker === "tickpick"
              ? "Guaranteed $0 buyer fees — price shown is final"
              : broker === "ticketmaster"
              ? "Verified Ticketmaster listing"
              : undefined,
          fees,
          rawUrl,
          affiliateUrl,
        };
      });

      const prices = listings.map((l) => l.fees.basePrice);

      results.push({
        sourceId: `demo-${seed.key}-${broker}`,
        broker,
        // Intentionally vary titles across brokers to exercise the real matcher engine
        title: bIdx % 2 === 0 ? seed.title : seed.altTitle,
        performers: seed.performers,
        category: seed.category,
        subcategory: seed.subcategory,
        dateTimeIso,
        venueName: seed.venueName,
        city: seed.city,
        state: seed.state,
        imageUrl: seed.imageUrl,
        eventUrl,
        minBasePrice: Math.min(...prices),
        maxBasePrice: Math.max(...prices),
        listingCount: 18 + ((bIdx * 13 + seed.daysFromNow * 7) % 65),
        listings,
        isDemoData: true,
      });
    }
  }

  return results;
}
