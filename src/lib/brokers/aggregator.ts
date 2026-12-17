import { logEvent } from "../logger";
import { isAffiliateConfigured } from "./affiliate";
import { getDemoRawEvents } from "./demo";
import { BROKERS } from "./fees";
import { mergeAndMatchEvents } from "./matcher";
import { fetchSeatGeekEvents, isSeatGeekConfigured } from "./seatgeek";
import {
  fetchTicketmasterEvents,
  isTicketmasterConfigured,
} from "./ticketmaster";
import {
  captureTicketsDevEventById,
  isTicketsDevConfigured,
  searchTicketsDevCatalog,
} from "./ticketsdev";
import {
  AggregatedEvent,
  BrokerId,
  ProviderStatus,
  RawBrokerEvent,
  SearchQueryParams,
} from "./types";

interface CacheEntry {
  expiresAt: number;
  events: AggregatedEvent[];
  sourceMode: "live" | "demo";
}

const CACHE_TTL_MS = 120_000; // 2 minutes for catalog searches
const CAPTURE_CACHE_TTL_MS = 600_000; // 10 minutes for live seat-level captures

const globalCaches = globalThis as unknown as {
  __ticbizEventCache?: Map<string, CacheEntry>;
  __ticbizDetailCaptureCache?: Map<
    string,
    { expiresAt: number; event: AggregatedEvent }
  >;
};

const eventCache =
  globalCaches.__ticbizEventCache ??
  (globalCaches.__ticbizEventCache = new Map<string, CacheEntry>());
const detailCaptureCache =
  globalCaches.__ticbizDetailCaptureCache ??
  (globalCaches.__ticbizDetailCaptureCache = new Map<
    string,
    { expiresAt: number; event: AggregatedEvent }
  >());

export function getProviderStatuses(): ProviderStatus[] {
  const tdevLive = isTicketsDevConfigured();
  const tmLive = isTicketmasterConfigured() || tdevLive;
  const sgLive = isSeatGeekConfigured() || tdevLive;

  return [
    {
      broker: "ticketmaster",
      name: BROKERS.ticketmaster.name,
      mode: tmLive ? "live" : "demo",
      configured: tmLive,
      envKeyHint: tdevLive
        ? "Powered by TICKETS_DEV_API_KEY (Live seat-level)"
        : "TICKETMASTER_API_KEY (or TICKETS_DEV_API_KEY)",
      affiliateConfigured: isAffiliateConfigured("ticketmaster"),
    },
    {
      broker: "seatgeek",
      name: BROKERS.seatgeek.name,
      mode: sgLive ? "live" : "demo",
      configured: sgLive,
      envKeyHint: tdevLive
        ? "Powered by TICKETS_DEV_API_KEY (Live seat-level)"
        : "SEATGEEK_CLIENT_ID (or TICKETS_DEV_API_KEY)",
      affiliateConfigured: isAffiliateConfigured("seatgeek"),
    },
    {
      broker: "stubhub",
      name: BROKERS.stubhub.name,
      mode: tdevLive ? "live" : "demo",
      configured: tdevLive,
      envKeyHint: tdevLive
        ? "Powered by TICKETS_DEV_API_KEY (Live seat-level)"
        : "TICKETS_DEV_API_KEY (or StubHub Partner API)",
      affiliateConfigured: isAffiliateConfigured("stubhub"),
    },
    {
      broker: "vividseats",
      name: BROKERS.vividseats.name,
      mode: tdevLive ? "live" : "demo",
      configured: tdevLive,
      envKeyHint: tdevLive
        ? "Powered by TICKETS_DEV_API_KEY (Live seat-level)"
        : "TICKETS_DEV_API_KEY (or Vivid Seats Partner API)",
      affiliateConfigured: isAffiliateConfigured("vividseats"),
    },
    {
      broker: "tickpick",
      name: BROKERS.tickpick.name,
      mode: tdevLive ? "live" : "demo",
      configured: tdevLive,
      envKeyHint: tdevLive
        ? "Powered by TICKETS_DEV_API_KEY (Live seat-level)"
        : "TICKETS_DEV_API_KEY (or TickPick Partner API)",
      affiliateConfigured: isAffiliateConfigured("tickpick"),
    },
  ];
}

export function hasAnyLiveProvider(): boolean {
  return (
    isTicketsDevConfigured() ||
    isTicketmasterConfigured() ||
    isSeatGeekConfigured()
  );
}

const QUERY_STOP_WORDS = new Set([
  "vs",
  "v",
  "at",
  "in",
  "on",
  "the",
  "and",
  "for",
  "ticket",
  "tickets",
  "game",
  "concert",
  "live",
  "show",
]);

function tokenizeSearchQuery(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !QUERY_STOP_WORDS.has(t));
}

function eventSearchHaystack(ev: AggregatedEvent): string {
  return [
    ev.title,
    ev.venueName,
    ev.city,
    ev.state,
    ev.subcategory ?? "",
    ...ev.performers,
  ]
    .join(" ")
    .toLowerCase();
}

function filterAndSortEvents(
  events: AggregatedEvent[],
  params: SearchQueryParams
): AggregatedEvent[] {
  let filtered = [...events];

  if (params.q?.trim()) {
    const tokens = tokenizeSearchQuery(params.q);
    if (tokens.length > 0) {
      const scored = filtered.map((ev) => {
        const hay = eventSearchHaystack(ev);
        const matches = tokens.filter((t) => hay.includes(t)).length;
        return { ev, matches };
      });

      const exactAll = scored.filter((s) => s.matches === tokens.length);
      if (exactAll.length > 0) {
        filtered = exactAll.map((s) => s.ev);
      } else {
        // Fallback: show best partial matches (e.g., if a specific matchup isn't scheduled,
        // still show upcoming games for the searched teams sorted by match score)
        filtered = scored
          .filter((s) => s.matches > 0)
          .sort((a, b) => b.matches - a.matches)
          .map((s) => s.ev);
      }
    }
  }

  if (params.category && params.category !== "all") {
    filtered = filtered.filter((ev) => ev.category === params.category);
  }

  if (params.city && params.city !== "all") {
    // Only apply strict city matching in Demo mode; live Tickets.dev queries already
    // target metro-area flagship venues (e.g. Brooklyn for New York, Inglewood for LA).
    const isDemoOnly = filtered.every((ev) => ev.isDemoData);
    if (isDemoOnly) {
      const cityLower = params.city.trim().toLowerCase();
      const cityFiltered = filtered.filter(
        (ev) => ev.city.toLowerCase() === cityLower
      );
      if (cityFiltered.length > 0) {
        filtered = cityFiltered;
      }
    }
  }

  if (params.broker && params.broker !== "all") {
    filtered = filtered.filter((ev) =>
      ev.brokerSummaries.some((b) => b.broker === (params.broker as BrokerId))
    );
  }

  switch (params.sort) {
    case "lowest_price":
      filtered.sort((a, b) => a.lowestAllInPrice - b.lowestAllInPrice);
      break;
    case "biggest_savings":
      filtered.sort((a, b) => b.maxSavings - a.maxSavings);
      break;
    case "popular":
      filtered.sort((a, b) => b.totalListings - a.totalListings);
      break;
    case "soonest":
    default:
      filtered.sort(
        (a, b) =>
          new Date(a.dateTimeIso).getTime() - new Date(b.dateTimeIso).getTime()
      );
      break;
  }

  return filtered;
}

export async function searchAggregatedEvents(
  params: SearchQueryParams = {}
): Promise<{
  events: AggregatedEvent[];
  sourceMode: "live" | "demo";
  cities: string[];
  providers: ProviderStatus[];
}> {
  const providers = getProviderStatuses();
  const requestedMode = params.mode ?? "auto";
  const shouldUseLive =
    requestedMode === "live" ||
    (requestedMode === "auto" && hasAnyLiveProvider());

  const cacheKey = shouldUseLive
    ? `live:${params.q ?? ""}:${params.city ?? ""}:${params.category ?? "all"}`
    : "demo:all";

  const cached = eventCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    const cities = Array.from(new Set(cached.events.map((e) => e.city))).sort();
    return {
      events: filterAndSortEvents(cached.events, params),
      sourceMode: cached.sourceMode,
      cities,
      providers,
    };
  }

  let rawEvents: RawBrokerEvent[] = [];
  let sourceMode: "live" | "demo" = "demo";
  let merged: AggregatedEvent[] = [];

  if (shouldUseLive && hasAnyLiveProvider()) {
    if (isTicketsDevConfigured()) {
      // Free catalog search (0 capture credits); live seat capture runs on-demand when opening an event
      const catalogEvents = await searchTicketsDevCatalog({
        keyword: params.q,
        city: params.city !== "all" ? params.city : undefined,
        category: params.category,
      });
      if (catalogEvents.length > 0) {
        merged = catalogEvents;
        sourceMode = "live";
      }
    }

    if (merged.length === 0) {
      const [tmEvents, sgEvents] = await Promise.all([
        fetchTicketmasterEvents({
          keyword: params.q,
          city: params.city !== "all" ? params.city : undefined,
          category: params.category,
        }),
        fetchSeatGeekEvents({
          keyword: params.q,
          city: params.city !== "all" ? params.city : undefined,
          category: params.category,
        }),
      ]);
      rawEvents = [...tmEvents, ...sgEvents];
      if (rawEvents.length > 0) {
        merged = mergeAndMatchEvents(rawEvents);
        sourceMode = "live";
      }
    }
  }

  // Graceful fallback to rich multi-broker demo data if no live keys or empty response
  if (merged.length === 0) {
    rawEvents = getDemoRawEvents();
    merged = mergeAndMatchEvents(rawEvents);
    sourceMode = "demo";
  }

  eventCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    events: merged,
    sourceMode,
  });

  const cities = Array.from(new Set(merged.map((e) => e.city))).sort();

  return {
    events: filterAndSortEvents(merged, params),
    sourceMode,
    cities,
    providers,
  };
}

export async function getAggregatedEventById(
  id: string,
  mode: "auto" | "live" | "demo" = "auto",
  titleHint?: string
): Promise<{
  event: AggregatedEvent | null;
  sourceMode: "live" | "demo";
  providers: ProviderStatus[];
}> {
  const providers = getProviderStatuses();

  // 1. Check 10-minute live capture cache first
  const cachedDetail = detailCaptureCache.get(id);
  if (cachedDetail && cachedDetail.expiresAt > Date.now()) {
    logEvent("info", "event:detail", "Served from 10m capture cache", {
      id,
      title: cachedDetail.event.title,
    });
    return {
      event: cachedDetail.event,
      sourceMode: cachedDetail.event.isDemoData ? "demo" : "live",
      providers,
    };
  }

  // 2. If explicitly Demo mode, resolve directly from demo events
  if (mode === "demo") {
    const demoEvents = mergeAndMatchEvents(getDemoRawEvents());
    const demoMatch =
      demoEvents.find((e) => e.id === id || e.slug === id) ?? null;
    return {
      event: demoMatch,
      sourceMode: "demo",
      providers,
    };
  }

  // 3. If Tickets.dev is configured, run on-demand multi-broker live capture
  let captureNotice: string | undefined;
  let catalogFallback: AggregatedEvent | undefined;
  if (isTicketsDevConfigured()) {
    const captureResult = await captureTicketsDevEventById(id, titleHint);
    catalogFallback = captureResult.catalogFallback;
    if (captureResult.quotaExceeded) {
      captureNotice =
        "Tickets.dev live capture credits are exhausted (HTTP 402). Direct broker links are still live below — top up credits on tickets.dev to resume real-time seat prices & venue maps.";
    }
    if (captureResult.events.length > 0) {
      const merged = mergeAndMatchEvents(captureResult.events);
      if (merged[0]) {
        const enriched: AggregatedEvent = {
          ...merged[0],
          id,
          slug: id,
          captureNotice,
        };
        detailCaptureCache.set(id, {
          expiresAt: Date.now() + CAPTURE_CACHE_TTL_MS,
          event: enriched,
        });
        return {
          event: enriched,
          sourceMode: "live",
          providers,
        };
      }
    }
  }

  // 4. If Tickets.dev catalog found the event (even if live captures failed/402), return it!
  if (catalogFallback) {
    return {
      event: captureNotice
        ? { ...catalogFallback, captureNotice }
        : catalogFallback,
      sourceMode: "live",
      providers,
    };
  }

  // 5. Check warm catalog cache (Ticketmaster / SeatGeek / Demo)
  for (const entry of eventCache.values()) {
    if (entry.expiresAt > Date.now()) {
      const found = entry.events.find((e) => e.id === id || e.slug === id);
      if (found) {
        return {
          event: captureNotice ? { ...found, captureNotice } : found,
          sourceMode: entry.sourceMode,
          providers,
        };
      }
    }
  }

  // 6. Safety net: check Demo events so clicking a Demo Feed card never 404s even when live keys are set
  const demoFallback = mergeAndMatchEvents(getDemoRawEvents()).find(
    (e) => e.id === id || e.slug === id
  );
  if (demoFallback) {
    logEvent("info", "event:detail", "Resolved event from demo fallback", { id });
    return {
      event: demoFallback,
      sourceMode: "demo",
      providers,
    };
  }

  logEvent("warn", "event:detail", "Event not found (404)", {
    id,
    mode,
    titleHint: titleHint ?? null,
  });

  return {
    event: null,
    sourceMode: hasAnyLiveProvider() ? "live" : "demo",
    providers,
  };
}
