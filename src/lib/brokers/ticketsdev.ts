import { getVenueQueriesForCity } from "../location";
import { logEvent } from "../logger";
import { buildAffiliateUrl } from "./affiliate";
import { BROKERS, calculateFeeBreakdown } from "./fees";
import {
  AggregatedEvent,
  BrokerId,
  BrokerListing,
  EventCategory,
  RawBrokerEvent,
  SeatTier,
} from "./types";

interface TicketsDevCatalogSource {
  marketplace: string;
  eventId: string;
  url: string;
}

interface TicketsDevCatalogEvent {
  id: string;
  name: string;
  eventDateUtc: string;
  eventDateLocal?: string;
  venue?: {
    name?: string;
    city?: string;
    state?: string;
    country?: string;
  };
  performers?: {
    name?: string;
    master?: boolean;
  }[];
  sources?: TicketsDevCatalogSource[];
}

interface TicketsDevCatalogResponse {
  events?: TicketsDevCatalogEvent[];
  total?: number;
}

interface TicketsDevCaptureListing {
  listingId?: string;
  inventoryType?: string;
  section?: string;
  row?: string;
  seats?: string;
  quantity?: number;
  sellableQuantities?: string;
  ticketPrice?: number;
  fee?: number;
  totalPrice?: number;
  listingNotes?: string;
  dealScore?: string | number;
}

interface TicketsDevCaptureResponse {
  source?: string;
  sourceUrl?: string;
  eventId?: string;
  eventName?: string;
  venueName?: string;
  venueCity?: string;
  venueState?: string;
  eventDateUtc?: string;
  currency?: string;
  sectionLevelUrl?: string;
  seatLevelUrl?: string;
  venueLayout?: {
    level?: string;
  };
  listings?: TicketsDevCaptureListing[];
}

const SOURCE_TO_BROKER: Record<string, BrokerId> = {
  ticketmaster: "ticketmaster",
  seatgeek: "seatgeek",
  stubhub: "stubhub",
  vividseats: "vividseats",
  tickpick: "tickpick",
};

const CATEGORY_IMAGES: Record<EventCategory, string> = {
  concerts:
    "https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1200&q=80",
  sports:
    "https://images.unsplash.com/photo-1504450758481-7338eba7524a?auto=format&fit=crop&w=1200&q=80",
  comedy:
    "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=1200&q=80",
  theater:
    "https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=80",
};

// Shared across Next.js App Router route & RSC bundles via globalThis
const globalStore = globalThis as unknown as {
  __ticbizCatalogRegistry?: Map<string, TicketsDevCatalogEvent>;
};
const catalogRegistry =
  globalStore.__ticbizCatalogRegistry ??
  (globalStore.__ticbizCatalogRegistry = new Map<string, TicketsDevCatalogEvent>());

function inferTier(section: string): SeatTier {
  const s = section.toLowerCase();
  if (
    s.includes("flr") ||
    s.includes("floor") ||
    s.includes("pit") ||
    s.includes("ga") ||
    s.includes("orch") ||
    s.includes("court")
  ) {
    return "floor";
  }
  if (
    s.includes("club") ||
    s.includes("suite") ||
    s.includes("mezz") ||
    /^2\d\d/.test(s)
  ) {
    return "club";
  }
  if (
    s.includes("lower") ||
    s.includes("loge") ||
    /^1\d\d/.test(s)
  ) {
    return "lower";
  }
  return "upper";
}

function normalizeSection(section: string): string {
  return section
    .toUpperCase()
    .replace(/\bSECTION\b|\bSEC\.?\b/g, "")
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function inferCategory(name: string, urls: string[]): EventCategory {
  const combined = `${name} ${urls.join(" ")}`.toLowerCase();
  if (
    combined.includes("nba") ||
    combined.includes("nfl") ||
    combined.includes("nhl") ||
    combined.includes("mlb") ||
    combined.includes("ncaa") ||
    combined.includes("sports-tickets") ||
    combined.includes(" vs ") ||
    combined.includes(" vs. ") ||
    combined.includes(" at ")
  ) {
    return "sports";
  }
  if (combined.includes("comedy") || combined.includes("stand-up")) {
    return "comedy";
  }
  if (
    combined.includes("broadway") ||
    combined.includes("theatre") ||
    combined.includes("theater") ||
    combined.includes("musical")
  ) {
    return "theater";
  }
  return "concerts";
}

function parseDealScore(raw?: string | number): number | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  const num = Number(raw);
  if (Number.isNaN(num)) return undefined;
  // Normalize 0-100 scale down to 1-10 if needed
  return num > 10 ? Math.round((num / 10) * 10) / 10 : Math.round(num * 10) / 10;
}

export function isTicketsDevConfigured(): boolean {
  return Boolean(process.env.TICKETS_DEV_API_KEY?.trim());
}

function buildCatalogQueries(keyword?: string, city?: string): string[] {
  const raw = keyword?.trim();
  if (!raw) {
    return getVenueQueriesForCity(city);
  }

  // Handle matchup queries like "Pelicans vs New York Knicks", "Lakers at Celtics", "Knicks @ Heat"
  const matchupParts = raw
    .split(/\s+(?:vs\.?|v\.?|at|@)\s+/i)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);

  if (matchupParts.length >= 2) {
    // Query each side individually (and last word of multi-word team names like "New York Knicks" -> "Knicks")
    const teamQueries = new Set<string>();
    for (const part of matchupParts.slice(0, 2)) {
      teamQueries.add(part);
      const words = part.split(/\s+/).filter((w) => w.length >= 3);
      if (words.length >= 2) {
        teamQueries.add(words[words.length - 1]);
      }
    }
    return Array.from(teamQueries).slice(0, 3);
  }

  return [raw];
}

/**
 * Searches Tickets.dev /v1/events catalog (FREE — 0 capture credits used).
 * When no keyword is provided, recommends real flagship sports & concerts
 * near the user's detected or selected city, filtering out non-ticket add-ons
 * and deduplicating identical events.
 */
export async function searchTicketsDevCatalog(params: {
  keyword?: string;
  city?: string;
  category?: EventCategory | "all";
}): Promise<AggregatedEvent[]> {
  const apiKey = process.env.TICKETS_DEV_API_KEY?.trim();
  if (!apiKey) return [];

  const queries = buildCatalogQueries(params.keyword, params.city);
  const pageSize = params.keyword?.trim() ? "50" : "24";

  const ADDON_PATTERN =
    /\b(parking|arena tour|stadium tour|ballpark tour|center tours?|tour experience|shared reality|cosm\b|watch party|bar crawl|vip package|vip upgrade|hospitality|tailgate|fast lane|lounge pass|club access|merch package|meet\s*&?\s*greet)\b/i;

  async function fetchQuery(q: string): Promise<TicketsDevCatalogEvent[]> {
    const url = new URL("https://api.tickets.dev/v1/events");
    url.searchParams.set("query", q);
    url.searchParams.set("pageSize", pageSize);

    const res = await fetch(url.toString(), {
      headers: { "x-api-key": apiKey! },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      logEvent("error", "ticketsdev:search", "Catalog search failed", {
        query: q,
        status: res.status,
      });
      return [];
    }

    const data = (await res.json()) as TicketsDevCatalogResponse;
    return data.events ?? [];
  }

  try {
    let rawBatches = await Promise.all(queries.map((q) => fetchQuery(q)));
    let rawEvents = rawBatches.flat();

    // If a multi-word search (e.g. "Knicks Pelicans" or "Lakers MSG") returned 0 hits,
    // retry with individual significant words so order/punctuation never breaks search.
    if (rawEvents.length === 0 && params.keyword?.trim()) {
      const words = params.keyword
        .trim()
        .split(/\s+/)
        .filter(
          (w) =>
            w.length >= 3 &&
            !/^(vs\.?|at|the|and|for|tickets?|game|concert|live|new|los|san)$/i.test(w)
        );
      if (words.length >= 2) {
        const retryQueries = words.slice(0, 2);
        rawBatches = await Promise.all(retryQueries.map((q) => fetchQuery(q)));
        rawEvents = rawBatches.flat();
      }
    }

    logEvent("info", "ticketsdev:search", "Catalog search completed", {
      queries,
      city: params.city ?? "default",
      rawCount: rawEvents.length,
    });

    // Deduplicate by normalized title + calendar date, keeping the entry with most brokers
    const deduped = new Map<string, AggregatedEvent>();

    for (const ev of rawEvents) {
      if (
        ADDON_PATTERN.test(ev.name) ||
        /\bparking\b/i.test(ev.venue?.name ?? "")
      ) {
        continue;
      }

      const supportedSources = (ev.sources ?? []).filter(
        (s) =>
          Boolean(SOURCE_TO_BROKER[s.marketplace.toLowerCase()]) &&
          Boolean(s.url)
      );

      if (supportedSources.length === 0) continue;

      const uniqueSources = new Map<BrokerId, TicketsDevCatalogSource>();
      for (const s of supportedSources) {
        const b = SOURCE_TO_BROKER[s.marketplace.toLowerCase()];
        if (b && !uniqueSources.has(b)) {
          uniqueSources.set(b, s);
        }
      }

      catalogRegistry.set(ev.id, ev);

      const cat = inferCategory(
        ev.name,
        Array.from(uniqueSources.values()).map((s) => s.url)
      );

      const brokerSummaries = Array.from(uniqueSources.entries()).map(
        ([broker, src]) => {
          const meta = BROKERS[broker];
          return {
            broker,
            brokerName: meta.name,
            lowestBasePrice: 0,
            lowestAllInPrice: 0,
            averageAllInPrice: 0,
            listingCount: 0,
            eventUrl: src.url,
            affiliateUrl: buildAffiliateUrl(broker, src.url, `tdev_${ev.id}`),
            isPrimaryMarket: meta.isPrimaryMarket,
            typicalFeeRate: meta.typicalFeeRate,
            isEstimatedFees: false,
          };
        }
      );

      const aggregated: AggregatedEvent = {
        id: ev.id,
        slug: ev.id,
        title: ev.name,
        performers:
          ev.performers
            ?.map((p) => p.name)
            .filter((n): n is string => Boolean(n)) ?? [ev.name],
        category: cat,
        subcategory: cat === "sports" ? "Live Sports" : "Live Event",
        dateTimeIso: ev.eventDateUtc,
        venueName: ev.venue?.name ?? "Venue TBA",
        city: ev.venue?.city ?? "Unknown",
        state: ev.venue?.state ?? "",
        imageUrl: CATEGORY_IMAGES[cat],
        lowestAllInPrice: 0,
        lowestBasePrice: 0,
        highestBrokerLowestAllIn: 0,
        maxSavings: 0,
        cheapestBroker: brokerSummaries[0].broker,
        totalListings: 0,
        brokerSummaries,
        listings: [],
        sectionComparisons: [],
        sectionGetIns: [],
        isDemoData: false,
      };

      const dedupeKey = `${ev.name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")}-${ev.eventDateUtc.slice(0, 10)}`;
      const existing = deduped.get(dedupeKey);
      if (
        !existing ||
        aggregated.brokerSummaries.length > existing.brokerSummaries.length
      ) {
        deduped.set(dedupeKey, aggregated);
      }
    }

    // Prioritize real multi-broker events (2+ brokers) sorted by soonest date
    return Array.from(deduped.values()).sort((a, b) => {
      const aMulti = a.brokerSummaries.length >= 2 ? 1 : 0;
      const bMulti = b.brokerSummaries.length >= 2 ? 1 : 0;
      if (aMulti !== bMulti) return bMulti - aMulti;
      return (
        new Date(a.dateTimeIso).getTime() - new Date(b.dateTimeIso).getTime()
      );
    });
  } catch (err) {
    console.error("Tickets.dev catalog search failed:", err);
    return [];
  }
}

/**
 * Fetches live seat-level inventory & exact fees for a specific catalog event
 * across all its matched brokers using /v1/capture (only invoked on event detail view).
 */
export async function captureTicketsDevEventById(
  eventId: string,
  titleHint?: string
): Promise<{
  events: RawBrokerEvent[];
  quotaExceeded: boolean;
  catalogFallback?: AggregatedEvent;
}> {
  const apiKey = process.env.TICKETS_DEV_API_KEY?.trim();
  if (!apiKey) return { events: [], quotaExceeded: false };

  let catalogEv = catalogRegistry.get(eventId);
  let quotaExceeded = false;

  // On serverless cold starts (e.g. Vercel), re-hydrate the catalog entry by titleHint or direct ID
  if (!catalogEv && titleHint?.trim()) {
    logEvent("info", "ticketsdev:lookup", "Re-hydrating catalog event via titleHint", {
      eventId,
      titleHint,
    });
    await searchTicketsDevCatalog({ keyword: titleHint.trim() });
    catalogEv = catalogRegistry.get(eventId);
  }

  if (!catalogEv) {
    try {
      const lookupRes = await fetch(
        `https://api.tickets.dev/v1/events/${encodeURIComponent(eventId)}`,
        {
          headers: { "x-api-key": apiKey },
          signal: AbortSignal.timeout(8000),
        }
      );
      if (lookupRes.ok) {
        catalogEv = (await lookupRes.json()) as TicketsDevCatalogEvent;
        if (catalogEv?.id) {
          catalogRegistry.set(catalogEv.id, catalogEv);
        }
      } else {
        logEvent("warn", "ticketsdev:lookup", "Direct /v1/events/:id lookup missed", {
          eventId,
          status: lookupRes.status,
        });
      }
    } catch (err) {
      logEvent("warn", "ticketsdev:lookup", "Direct /v1/events/:id lookup error", {
        eventId,
        error: String(err),
      });
    }
  }

  if (!catalogEv?.sources?.length) {
    return { events: [], quotaExceeded: false };
  }

  // Build a catalog-only fallback in case all live captures fail (402 / timeout)
  const fallbackSources = new Map<BrokerId, TicketsDevCatalogSource>();
  for (const s of catalogEv.sources) {
    const b = SOURCE_TO_BROKER[s.marketplace.toLowerCase()];
    if (b && s.url && !fallbackSources.has(b)) {
      fallbackSources.set(b, s);
    }
  }
  const fallbackCat = inferCategory(
    catalogEv.name,
    Array.from(fallbackSources.values()).map((s) => s.url)
  );
  const fallbackSummaries = Array.from(fallbackSources.entries()).map(
    ([broker, src]) => {
      const meta = BROKERS[broker];
      return {
        broker,
        brokerName: meta.name,
        lowestBasePrice: 0,
        lowestAllInPrice: 0,
        averageAllInPrice: 0,
        listingCount: 0,
        eventUrl: src.url,
        affiliateUrl: buildAffiliateUrl(broker, src.url, `tdev_${catalogEv!.id}`),
        isPrimaryMarket: meta.isPrimaryMarket,
        typicalFeeRate: meta.typicalFeeRate,
        isEstimatedFees: false,
      };
    }
  );
  const catalogFallback: AggregatedEvent | undefined =
    fallbackSummaries.length > 0
      ? {
          id: catalogEv.id,
          slug: catalogEv.id,
          title: catalogEv.name,
          performers:
            catalogEv.performers
              ?.map((p) => p.name)
              .filter((n): n is string => Boolean(n)) ?? [catalogEv.name],
          category: fallbackCat,
          subcategory: fallbackCat === "sports" ? "Live Sports" : "Live Event",
          dateTimeIso: catalogEv.eventDateUtc,
          venueName: catalogEv.venue?.name ?? "Venue TBA",
          city: catalogEv.venue?.city ?? "Unknown",
          state: catalogEv.venue?.state ?? "",
          imageUrl: CATEGORY_IMAGES[fallbackCat],
          lowestAllInPrice: 0,
          lowestBasePrice: 0,
          highestBrokerLowestAllIn: 0,
          maxSavings: 0,
          cheapestBroker: fallbackSummaries[0].broker,
          totalListings: 0,
          brokerSummaries: fallbackSummaries,
          listings: [],
          sectionComparisons: [],
          sectionGetIns: [],
          isDemoData: false,
        }
      : undefined;

  const uniqueSources = new Map<BrokerId, TicketsDevCatalogSource>();
  for (const s of catalogEv.sources) {
    const b = SOURCE_TO_BROKER[s.marketplace.toLowerCase()];
    if (b && s.url && !uniqueSources.has(b)) {
      uniqueSources.set(b, s);
    }
  }

  // Capture all matched brokers in parallel (up to 5: TM, SG, SH, VS, TP)
  const captures = await Promise.all(
    Array.from(uniqueSources.entries()).map(
      async ([broker, src]): Promise<RawBrokerEvent | null> => {
        try {
          const capUrl = new URL("https://api.tickets.dev/v1/capture");
          capUrl.searchParams.set("url", src.url);
          capUrl.searchParams.set("includeVenueMaps", "true");

          const res = await fetch(capUrl.toString(), {
            headers: { "x-api-key": apiKey },
            signal: AbortSignal.timeout(28000),
          });

          if (!res.ok) {
            if (res.status === 402) {
              quotaExceeded = true;
            }
            logEvent("warn", "ticketsdev:capture", `Capture skipped for ${broker}`, {
              eventId,
              broker,
              status: res.status,
            });
            return null;
          }

          const data = (await res.json()) as TicketsDevCaptureResponse;
          const rawListings = (data.listings ?? []).filter(
            (l) => (l.totalPrice ?? l.ticketPrice ?? 0) > 0
          );

          if (rawListings.length === 0) return null;

          // Keep the cheapest listing per section + top overall listings (up to 120 per broker)
          // so every section has an accurate get-in price without bloating payloads.
          const sortedAll = [...rawListings].sort(
            (a, b) =>
              (a.totalPrice ?? a.ticketPrice ?? 999999) -
              (b.totalPrice ?? b.ticketPrice ?? 999999)
          );
          const cheapestPerSection = new Map<string, TicketsDevCaptureListing>();
          for (const item of sortedAll) {
            const secKey = normalizeSection(item.section?.trim() || "General");
            if (!cheapestPerSection.has(secKey)) {
              cheapestPerSection.set(secKey, item);
            }
          }
          const pickedSet = new Set<TicketsDevCaptureListing>(
            cheapestPerSection.values()
          );
          for (const item of sortedAll) {
            if (pickedSet.size >= 120) break;
            pickedSet.add(item);
          }
          const sortedRaw = Array.from(pickedSet).sort(
            (a, b) =>
              (a.totalPrice ?? a.ticketPrice ?? 999999) -
              (b.totalPrice ?? b.ticketPrice ?? 999999)
          );

          const listings: BrokerListing[] = sortedRaw.map((item, idx) => {
            const section = item.section?.trim() || "General";
            const basePrice = item.ticketPrice ?? item.totalPrice ?? 0;
            const exactFee =
              item.fee !== undefined
                ? item.fee
                : item.totalPrice !== undefined && item.ticketPrice !== undefined
                ? Math.max(0, item.totalPrice - item.ticketPrice)
                : undefined;

            const fees = calculateFeeBreakdown(broker, basePrice, {
              quantity: item.quantity ?? 2,
              exactServiceFee: exactFee,
              exactOrderFee: 0,
              isEstimated: exactFee === undefined,
            });

            const rawLink = data.sourceUrl ?? src.url;
            const affiliateUrl = buildAffiliateUrl(
              broker,
              rawLink,
              `tdev_${catalogEv!.id}_${idx}`
            );

            return {
              id: `tdev-${broker}-${item.listingId ?? idx}`,
              broker,
              section: /^\d/.test(section) ? `Section ${section}` : section,
              normalizedSection: normalizeSection(section),
              row: item.row?.trim() || "Varies",
              tier: inferTier(section),
              quantityAvailable: item.quantity ? [item.quantity] : [1, 2, 4],
              deliveryType:
                broker === "ticketmaster"
                  ? "Mobile Entry"
                  : broker === "tickpick"
                  ? "Instant Download"
                  : "Mobile Transfer",
              isVerifiedPrimary: item.inventoryType === "primary",
              dealScore: parseDealScore(item.dealScore),
              notes: item.listingNotes || undefined,
              fees,
              rawUrl: rawLink,
              affiliateUrl,
            };
          });

          const basePrices = listings.map((l) => l.fees.basePrice);
          const cat = inferCategory(catalogEv!.name, [src.url]);

          return {
            sourceId: data.eventId ?? src.eventId,
            broker,
            title: catalogEv!.name,
            performers:
              catalogEv!.performers
                ?.map((p) => p.name)
                .filter((n): n is string => Boolean(n)) ?? [catalogEv!.name],
            category: cat,
            subcategory: cat === "sports" ? "Live Sports" : "Live Event",
            dateTimeIso: data.eventDateUtc ?? catalogEv!.eventDateUtc,
            venueName: data.venueName ?? catalogEv!.venue?.name ?? "Venue TBA",
            city: data.venueCity ?? catalogEv!.venue?.city ?? "Unknown",
            state: data.venueState ?? catalogEv!.venue?.state ?? "",
            imageUrl: CATEGORY_IMAGES[cat],
            eventUrl: data.sourceUrl ?? src.url,
            minBasePrice: Math.min(...basePrices),
            maxBasePrice: Math.max(...basePrices),
            listingCount: rawListings.length,
            listings,
            venueMap:
              data.sectionLevelUrl || data.seatLevelUrl
                ? {
                    sectionLevelUrl: data.sectionLevelUrl || undefined,
                    seatLevelUrl: data.seatLevelUrl || undefined,
                    venueLayoutLevel: data.venueLayout?.level || undefined,
                    sourceBroker: broker,
                  }
                : undefined,
            isDemoData: false,
          };
        } catch (err) {
          logEvent("warn", "ticketsdev:capture", `Capture error for ${broker}`, {
            eventId,
            broker,
            error: String(err),
          });
          return null;
        }
      }
    )
  );

  const succeeded = captures.filter((e): e is RawBrokerEvent => e !== null);
  logEvent("info", "ticketsdev:capture", "Multi-broker capture finished", {
    eventId,
    title: catalogEv.name,
    brokersSucceeded: succeeded.length,
    brokersAttempted: uniqueSources.size,
    quotaExceeded,
  });

  return {
    events: succeeded,
    quotaExceeded,
    catalogFallback,
  };
}
