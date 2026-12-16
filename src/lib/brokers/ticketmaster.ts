import { buildAffiliateUrl } from "./affiliate";
import { calculateFeeBreakdown } from "./fees";
import { BrokerListing, EventCategory, RawBrokerEvent } from "./types";

interface TicketmasterEventResponse {
  _embedded?: {
    events?: TicketmasterRawEvent[];
  };
}

interface TicketmasterRawEvent {
  id: string;
  name: string;
  url: string;
  images?: { url: string; width: number; ratio?: string }[];
  dates?: {
    start?: {
      dateTime?: string;
      localDate?: string;
      localTime?: string;
    };
  };
  classifications?: {
    segment?: { name?: string };
    genre?: { name?: string };
  }[];
  priceRanges?: {
    type?: string;
    currency?: string;
    min?: number;
    max?: number;
  }[];
  _embedded?: {
    venues?: {
      name?: string;
      city?: { name?: string };
      state?: { stateCode?: string };
    }[];
    attractions?: { name?: string }[];
  };
}

function mapCategory(segmentName?: string, genreName?: string): EventCategory {
  const seg = (segmentName ?? "").toLowerCase();
  const genre = (genreName ?? "").toLowerCase();
  if (seg.includes("sport")) return "sports";
  if (genre.includes("comedy")) return "comedy";
  if (seg.includes("arts") || seg.includes("theatre") || seg.includes("theater")) {
    return "theater";
  }
  return "concerts";
}

function pickBestImage(
  images?: { url: string; width: number; ratio?: string }[]
): string | undefined {
  if (!images || images.length === 0) return undefined;
  const wide = images
    .filter((img) => img.ratio === "16_9" && img.width >= 600)
    .sort((a, b) => b.width - a.width);
  if (wide.length > 0) return wide[0].url;
  return [...images].sort((a, b) => b.width - a.width)[0]?.url;
}

export function isTicketmasterConfigured(): boolean {
  return Boolean(process.env.TICKETMASTER_API_KEY?.trim());
}

export async function fetchTicketmasterEvents(params: {
  keyword?: string;
  city?: string;
  category?: EventCategory | "all";
  size?: number;
}): Promise<RawBrokerEvent[]> {
  const apiKey = process.env.TICKETMASTER_API_KEY?.trim();
  if (!apiKey) return [];

  const url = new URL("https://app.ticketmaster.com/discovery/v2/events.json");
  url.searchParams.set("apikey", apiKey);
  url.searchParams.set("countryCode", "US");
  url.searchParams.set("sort", "date,asc");
  url.searchParams.set("size", String(params.size ?? 24));

  if (params.keyword) {
    url.searchParams.set("keyword", params.keyword);
  }
  if (params.city) {
    url.searchParams.set("city", params.city);
  }
  if (params.category && params.category !== "all") {
    const segmentMap: Record<EventCategory, string> = {
      concerts: "Music",
      sports: "Sports",
      comedy: "Arts & Theatre",
      theater: "Arts & Theatre",
    };
    url.searchParams.set("classificationName", segmentMap[params.category]);
  }

  try {
    const res = await fetch(url.toString(), {
      next: { revalidate: 120 },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      console.error(`Ticketmaster API error: ${res.status} ${res.statusText}`);
      return [];
    }

    const data = (await res.json()) as TicketmasterEventResponse;
    const rawEvents = data._embedded?.events ?? [];

    return rawEvents
      .map((ev): RawBrokerEvent | null => {
        const venue = ev._embedded?.venues?.[0];
        const dateTimeIso =
          ev.dates?.start?.dateTime ??
          (ev.dates?.start?.localDate
            ? `${ev.dates.start.localDate}T${ev.dates.start.localTime ?? "19:30:00"}Z`
            : null);

        if (!venue?.name || !dateTimeIso) return null;

        const segment = ev.classifications?.[0]?.segment?.name;
        const genre = ev.classifications?.[0]?.genre?.name;
        const priceRange = ev.priceRanges?.[0];
        const minBase = priceRange?.min ?? 65;
        const maxBase = priceRange?.max ?? Math.round(minBase * 3.5);

        const affiliateUrl = buildAffiliateUrl(
          "ticketmaster",
          ev.url,
          `tm_${ev.id}`
        );

        // Discovery API returns event-level price ranges rather than individual seats.
        // We represent the primary box-office entry tier and premium tier transparently.
        const listings: BrokerListing[] = [
          {
            id: `tm-${ev.id}-entry`,
            broker: "ticketmaster",
            section: "Standard Admission (Lowest Tier)",
            normalizedSection: "UPPER",
            row: "Varies",
            tier: "upper",
            quantityAvailable: [1, 2, 3, 4],
            deliveryType: "Mobile Entry",
            isVerifiedPrimary: true,
            notes: "Official primary box office range from Ticketmaster Discovery API",
            fees: calculateFeeBreakdown("ticketmaster", minBase, {
              isEstimated: true,
            }),
            rawUrl: ev.url,
            affiliateUrl,
          },
        ];

        if (maxBase > minBase * 1.4) {
          const midBase = Math.round((minBase + maxBase) / 2);
          listings.push({
            id: `tm-${ev.id}-mid`,
            broker: "ticketmaster",
            section: "Lower / Preferred Seating",
            normalizedSection: "LOWER",
            row: "Varies",
            tier: "lower",
            quantityAvailable: [1, 2, 4],
            deliveryType: "Mobile Entry",
            isVerifiedPrimary: true,
            notes: "Mid-tier primary box office estimate",
            fees: calculateFeeBreakdown("ticketmaster", midBase, {
              isEstimated: true,
            }),
            rawUrl: ev.url,
            affiliateUrl,
          });
        }

        return {
          sourceId: ev.id,
          broker: "ticketmaster",
          title: ev.name,
          performers:
            ev._embedded?.attractions
              ?.map((a) => a.name)
              .filter((n): n is string => Boolean(n)) ?? [ev.name],
          category: mapCategory(segment, genre),
          subcategory: genre,
          dateTimeIso,
          venueName: venue.name,
          city: venue.city?.name ?? "Unknown",
          state: venue.state?.stateCode ?? "",
          imageUrl: pickBestImage(ev.images),
          eventUrl: ev.url,
          minBasePrice: minBase,
          maxBasePrice: maxBase,
          listingCount: listings.length,
          listings,
          isDemoData: false,
        };
      })
      .filter((e): e is RawBrokerEvent => e !== null);
  } catch (err) {
    console.error("Failed to fetch Ticketmaster events:", err);
    return [];
  }
}
