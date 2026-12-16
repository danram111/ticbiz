import { buildAffiliateUrl } from "./affiliate";
import { BROKERS } from "./fees";
import {
  AggregatedEvent,
  BrokerListing,
  BrokerSummary,
  RawBrokerEvent,
  SectionComparison,
  SectionGetInPrice,
  VenueMapData,
} from "./types";

const STOP_WORDS = new Set([
  "the",
  "at",
  "in",
  "on",
  "vs",
  "v",
  "and",
  "live",
  "tour",
  "concert",
  "presents",
  "with",
  "featuring",
  "feat",
  "ft",
  "arena",
  "stadium",
  "center",
  "centre",
  "field",
  "garden",
  "park",
  "theater",
  "theatre",
]);

const DEFAULT_FALLBACK_IMAGES: Record<string, string> = {
  concerts:
    "https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1200&q=80",
  sports:
    "https://images.unsplash.com/photo-1504450758481-7338eba7524a?auto=format&fit=crop&w=1200&q=80",
  comedy:
    "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=1200&q=80",
  theater:
    "https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=80",
};

function tokenize(input: string): Set<string> {
  return new Set(
    input
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((token) => token.length > 1 && !STOP_WORDS.has(token))
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function getDateKey(iso: string): string {
  return iso.slice(0, 10); // YYYY-MM-DD
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

/**
 * Determines whether two raw events from different brokers represent
 * the same real-world event (same calendar date + matching venue/city + overlapping title).
 */
function isSameEvent(a: RawBrokerEvent, b: RawBrokerEvent): boolean {
  if (getDateKey(a.dateTimeIso) !== getDateKey(b.dateTimeIso)) {
    return false;
  }

  const cityMatch =
    a.city.toLowerCase().trim() === b.city.toLowerCase().trim();
  const venueSim = jaccardSimilarity(
    tokenize(a.venueName),
    tokenize(b.venueName)
  );
  const titleSim = jaccardSimilarity(tokenize(a.title), tokenize(b.title));

  if (cityMatch && venueSim >= 0.4 && titleSim >= 0.35) return true;
  if (cityMatch && titleSim >= 0.65) return true;
  return false;
}

/**
 * Builds cross-broker comparisons for sections that appear on 2+ brokers,
 * exposing fee arbitrage on identical or equivalent sections.
 */
function buildSectionComparisons(
  listings: BrokerListing[]
): SectionComparison[] {
  const bySection = new Map<string, BrokerListing[]>();

  for (const listing of listings) {
    const key = listing.normalizedSection;
    const existing = bySection.get(key) ?? [];
    existing.push(listing);
    bySection.set(key, existing);
  }

  const comparisons: SectionComparison[] = [];

  for (const [normalizedSection, sectionListings] of bySection.entries()) {
    // Keep the cheapest listing per broker for this section
    const cheapestByBroker = new Map<string, BrokerListing>();
    for (const item of sectionListings) {
      const current = cheapestByBroker.get(item.broker);
      if (!current || item.fees.allInPrice < current.fees.allInPrice) {
        cheapestByBroker.set(item.broker, item);
      }
    }

    if (cheapestByBroker.size < 2) continue;

    const offers = Array.from(cheapestByBroker.values())
      .sort((a, b) => a.fees.allInPrice - b.fees.allInPrice)
      .map((l) => ({
        broker: l.broker,
        listingId: l.id,
        row: l.row,
        basePrice: l.fees.basePrice,
        allInPrice: l.fees.allInPrice,
        serviceFee: Math.round((l.fees.serviceFee + l.fees.orderFeePerTicket) * 100) / 100,
        affiliateUrl: l.affiliateUrl,
      }));

    const cheapest = offers[0];
    const highest = offers[offers.length - 1];
    const savingsVsHighest = Math.max(
      0,
      Math.round((highest.allInPrice - cheapest.allInPrice) * 100) / 100
    );

    comparisons.push({
      normalizedSection,
      displaySection: sectionListings[0].section,
      tier: sectionListings[0].tier,
      offers,
      cheapestBroker: cheapest.broker,
      savingsVsHighest,
    });
  }

  return comparisons.sort((a, b) => b.savingsVsHighest - a.savingsVsHighest);
}

/**
 * Computes the lowest all-in "get-in" price for every section across all brokers.
 */
function buildSectionGetIns(listings: BrokerListing[]): SectionGetInPrice[] {
  const bySection = new Map<string, BrokerListing[]>();

  for (const listing of listings) {
    const key = listing.normalizedSection;
    const existing = bySection.get(key) ?? [];
    existing.push(listing);
    bySection.set(key, existing);
  }

  const getIns: SectionGetInPrice[] = [];

  for (const [normalizedSection, items] of bySection.entries()) {
    const sorted = [...items].sort(
      (a, b) => a.fees.allInPrice - b.fees.allInPrice
    );
    const cheapest = sorted[0];

    // Cheapest per broker to measure cross-broker spread in this section
    const cheapestPerBroker = new Map<string, number>();
    for (const item of sorted) {
      if (!cheapestPerBroker.has(item.broker)) {
        cheapestPerBroker.set(item.broker, item.fees.allInPrice);
      }
    }
    const brokerPrices = Array.from(cheapestPerBroker.values());
    const highestBrokerPrice = Math.max(...brokerPrices);
    const savingsVsHighest =
      brokerPrices.length > 1
        ? Math.max(
            0,
            Math.round((highestBrokerPrice - cheapest.fees.allInPrice) * 100) /
              100
          )
        : 0;

    getIns.push({
      normalizedSection,
      displaySection: cheapest.section,
      tier: cheapest.tier,
      lowestAllInPrice: cheapest.fees.allInPrice,
      lowestBasePrice: cheapest.fees.basePrice,
      cheapestBroker: cheapest.broker,
      cheapestAffiliateUrl: cheapest.affiliateUrl,
      listingCount: items.length,
      brokerCount: cheapestPerBroker.size,
      savingsVsHighest,
    });
  }

  return getIns.sort((a, b) => a.lowestAllInPrice - b.lowestAllInPrice);
}

function pickBestVenueMap(cluster: RawBrokerEvent[]): VenueMapData | undefined {
  const withBoth = cluster.find(
    (e) => e.venueMap?.sectionLevelUrl && e.venueMap?.seatLevelUrl
  );
  if (withBoth?.venueMap) return withBoth.venueMap;

  const withSection = cluster.find((e) => e.venueMap?.sectionLevelUrl);
  if (withSection?.venueMap) return withSection.venueMap;

  const withSeat = cluster.find((e) => e.venueMap?.seatLevelUrl);
  if (withSeat?.venueMap) return withSeat.venueMap;

  return undefined;
}

/**
 * Groups raw broker events into unified AggregatedEvents with normalized
 * broker summaries, savings metrics, and cross-broker section comparisons.
 */
export function mergeAndMatchEvents(
  rawEvents: RawBrokerEvent[]
): AggregatedEvent[] {
  const clusters: RawBrokerEvent[][] = [];

  for (const event of rawEvents) {
    const matchingCluster = clusters.find((cluster) =>
      isSameEvent(cluster[0], event)
    );
    if (matchingCluster) {
      matchingCluster.push(event);
    } else {
      clusters.push([event]);
    }
  }

  return clusters.map((cluster) => {
    // Prefer Ticketmaster or the event with the cleanest image & title as canonical
    const canonical =
      cluster.find((e) => e.broker === "ticketmaster" && e.imageUrl) ??
      cluster.find((e) => e.imageUrl) ??
      cluster[0];

    const allListings = cluster
      .flatMap((e) => e.listings)
      .sort((a, b) => a.fees.allInPrice - b.fees.allInPrice);

    // Group summaries per broker
    const brokerSummaries: BrokerSummary[] = cluster
      .map((ev) => {
        const sorted = [...ev.listings].sort(
          (a, b) => a.fees.allInPrice - b.fees.allInPrice
        );
        const lowestListing = sorted[0];
        const avgAllIn =
          sorted.length > 0
            ? Math.round(
                (sorted.reduce((sum, l) => sum + l.fees.allInPrice, 0) /
                  sorted.length) *
                  100
              ) / 100
            : 0;
        const meta = BROKERS[ev.broker];

        return {
          broker: ev.broker,
          brokerName: meta.name,
          lowestBasePrice: lowestListing?.fees.basePrice ?? ev.minBasePrice ?? 0,
          lowestAllInPrice: lowestListing?.fees.allInPrice ?? 0,
          averageAllInPrice: avgAllIn,
          listingCount: ev.listingCount ?? ev.listings.length,
          eventUrl: ev.eventUrl,
          affiliateUrl: buildAffiliateUrl(
            ev.broker,
            ev.eventUrl,
            `ev_${slugify(canonical.title)}`
          ),
          isPrimaryMarket: meta.isPrimaryMarket,
          typicalFeeRate: meta.typicalFeeRate,
          isEstimatedFees: lowestListing?.fees.isEstimated ?? true,
        };
      })
      .filter((s) => s.lowestAllInPrice > 0)
      .sort((a, b) => a.lowestAllInPrice - b.lowestAllInPrice);

    const lowestAllInPrice = brokerSummaries[0]?.lowestAllInPrice ?? 0;
    const lowestBasePrice = Math.min(
      ...brokerSummaries.map((b) => b.lowestBasePrice),
      lowestAllInPrice
    );
    const highestBrokerLowestAllIn =
      brokerSummaries[brokerSummaries.length - 1]?.lowestAllInPrice ??
      lowestAllInPrice;
    const maxSavings = Math.max(
      0,
      Math.round((highestBrokerLowestAllIn - lowestAllInPrice) * 100) / 100
    );

    const dateKey = getDateKey(canonical.dateTimeIso);
    const slug = `${slugify(canonical.title)}-${slugify(canonical.city)}-${dateKey}`;

    return {
      id: slug,
      slug,
      title: canonical.title,
      performers: Array.from(
        new Set(cluster.flatMap((e) => e.performers))
      ).slice(0, 4),
      category: canonical.category,
      subcategory: canonical.subcategory,
      dateTimeIso: canonical.dateTimeIso,
      venueName: canonical.venueName,
      city: canonical.city,
      state: canonical.state,
      imageUrl:
        canonical.imageUrl ??
        DEFAULT_FALLBACK_IMAGES[canonical.category] ??
        DEFAULT_FALLBACK_IMAGES.concerts,
      lowestAllInPrice,
      lowestBasePrice,
      highestBrokerLowestAllIn,
      maxSavings,
      cheapestBroker: brokerSummaries[0]?.broker ?? canonical.broker,
      totalListings: brokerSummaries.reduce(
        (sum, b) => sum + b.listingCount,
        0
      ),
      brokerSummaries,
      listings: allListings,
      sectionComparisons: buildSectionComparisons(allListings),
      sectionGetIns: buildSectionGetIns(allListings),
      venueMap: pickBestVenueMap(cluster),
      isDemoData: cluster.every((e) => e.isDemoData),
    };
  });
}
