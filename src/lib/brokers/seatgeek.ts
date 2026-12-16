import { buildAffiliateUrl } from "./affiliate";
import { calculateFeeBreakdown } from "./fees";
import { BrokerListing, EventCategory, RawBrokerEvent } from "./types";

interface SeatGeekEventsResponse {
  events?: SeatGeekRawEvent[];
}

interface SeatGeekRawEvent {
  id: number;
  title: string;
  short_title?: string;
  type: string;
  url: string;
  datetime_utc: string;
  datetime_local?: string;
  venue?: {
    name?: string;
    city?: string;
    state?: string;
  };
  performers?: {
    name?: string;
    image?: string;
  }[];
  stats?: {
    listing_count?: number | null;
    average_price?: number | null;
    lowest_price?: number | null;
    lowest_price_good_deals?: number | null;
    highest_price?: number | null;
  };
}

function mapCategory(type: string): EventCategory {
  const t = type.toLowerCase();
  if (
    t.includes("nba") ||
    t.includes("nfl") ||
    t.includes("mlb") ||
    t.includes("nhl") ||
    t.includes("mls") ||
    t.includes("ncaa") ||
    t.includes("sport") ||
    t.includes("boxing") ||
    t.includes("mma") ||
    t.includes("tennis")
  ) {
    return "sports";
  }
  if (t.includes("comedy")) return "comedy";
  if (t.includes("theater") || t.includes("broadway") || t.includes("musical")) {
    return "theater";
  }
  return "concerts";
}

export function isSeatGeekConfigured(): boolean {
  return Boolean(process.env.SEATGEEK_CLIENT_ID?.trim());
}

export async function fetchSeatGeekEvents(params: {
  keyword?: string;
  city?: string;
  category?: EventCategory | "all";
  perPage?: number;
}): Promise<RawBrokerEvent[]> {
  const clientId = process.env.SEATGEEK_CLIENT_ID?.trim();
  if (!clientId) return [];

  const url = new URL("https://api.seatgeek.com/2/events");
  url.searchParams.set("client_id", clientId);
  const clientSecret = process.env.SEATGEEK_CLIENT_SECRET?.trim();
  if (clientSecret) {
    url.searchParams.set("client_secret", clientSecret);
  }
  url.searchParams.set("per_page", String(params.perPage ?? 24));
  url.searchParams.set("sort", "datetime_utc.asc");

  if (params.keyword) {
    url.searchParams.set("q", params.keyword);
  }
  if (params.city) {
    url.searchParams.set("venue.city", params.city);
  }
  if (params.category && params.category !== "all") {
    const typeMap: Record<EventCategory, string> = {
      concerts: "concert",
      sports: "sports",
      comedy: "comedy",
      theater: "theater",
    };
    url.searchParams.set("taxonomies.name", typeMap[params.category]);
  }

  try {
    const res = await fetch(url.toString(), {
      next: { revalidate: 120 },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      console.error(`SeatGeek API error: ${res.status} ${res.statusText}`);
      return [];
    }

    const data = (await res.json()) as SeatGeekEventsResponse;
    const rawEvents = data.events ?? [];

    return rawEvents
      .map((ev): RawBrokerEvent | null => {
        if (!ev.venue?.name || !ev.datetime_utc) return null;

        const lowest =
          ev.stats?.lowest_price_good_deals ?? ev.stats?.lowest_price ?? null;
        const average = ev.stats?.average_price ?? null;
        const highest = ev.stats?.highest_price ?? null;
        const baseMin = lowest ?? average ?? 75;

        const affiliateUrl = buildAffiliateUrl(
          "seatgeek",
          ev.url,
          `sg_${ev.id}`
        );

        const listings: BrokerListing[] = [
          {
            id: `sg-${ev.id}-lowest`,
            broker: "seatgeek",
            section: "Best Deal Entry Tier",
            normalizedSection: "UPPER",
            row: "Varies",
            tier: "upper",
            quantityAvailable: [1, 2, 3, 4],
            deliveryType: "Mobile Transfer",
            dealScore: 8.6,
            notes: "Live lowest price from SeatGeek API",
            fees: calculateFeeBreakdown("seatgeek", baseMin, {
              isEstimated: true,
            }),
            rawUrl: ev.url,
            affiliateUrl,
          },
        ];

        if (average && average > baseMin * 1.15) {
          listings.push({
            id: `sg-${ev.id}-avg`,
            broker: "seatgeek",
            section: "Average Marketplace Tier",
            normalizedSection: "LOWER",
            row: "Varies",
            tier: "lower",
            quantityAvailable: [2, 4],
            deliveryType: "Mobile Transfer",
            dealScore: 7.4,
            notes: "Live average price across SeatGeek listings",
            fees: calculateFeeBreakdown("seatgeek", average, {
              isEstimated: true,
            }),
            rawUrl: ev.url,
            affiliateUrl,
          });
        }

        const primaryImage = ev.performers?.find((p) => p.image)?.image;

        return {
          sourceId: String(ev.id),
          broker: "seatgeek",
          title: ev.title,
          performers:
            ev.performers
              ?.map((p) => p.name)
              .filter((n): n is string => Boolean(n)) ?? [ev.title],
          category: mapCategory(ev.type),
          subcategory: ev.type.replace(/_/g, " ").toUpperCase(),
          dateTimeIso: ev.datetime_utc,
          venueName: ev.venue.name,
          city: ev.venue.city ?? "Unknown",
          state: ev.venue.state ?? "",
          imageUrl: primaryImage,
          eventUrl: ev.url,
          minBasePrice: baseMin,
          maxBasePrice: highest ?? undefined,
          listingCount: ev.stats?.listing_count ?? listings.length,
          listings,
          isDemoData: false,
        };
      })
      .filter((e): e is RawBrokerEvent => e !== null);
  } catch (err) {
    console.error("Failed to fetch SeatGeek events:", err);
    return [];
  }
}
