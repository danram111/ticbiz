"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatCurrency } from "@/lib/brokers/fees";
import {
  AggregatedEvent,
  EventCategory,
  ProviderStatus,
} from "@/lib/brokers/types";
import { MAJOR_CITY_HUBS } from "@/lib/location";
import { HotEventItem, SiteConfig } from "@/lib/siteConfig";
import { BrokerBadge } from "./BrokerBadge";
import { EventLogo } from "./EventLogo";
import { ManageSiteModal } from "./ManageSiteModal";

interface EventExplorerProps {
  initialEvents: AggregatedEvent[];
  initialCities: string[];
  initialSourceMode: "live" | "demo";
  providers: ProviderStatus[];
  initialSiteConfig: SiteConfig;
  initialUserCity: string;
}

const CATEGORIES: { value: EventCategory | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "sports", label: "Sports" },
  { value: "concerts", label: "Concerts" },
  { value: "comedy", label: "Comedy" },
  { value: "theater", label: "Theater" },
];

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function EventExplorer({
  initialEvents,
  initialSourceMode,
  initialSiteConfig,
  initialUserCity,
}: EventExplorerProps) {
  const [events, setEvents] = useState<AggregatedEvent[]>(initialEvents);
  const [sourceMode, setSourceMode] = useState<"live" | "demo">(
    initialSourceMode
  );
  const [feedMode, setFeedMode] = useState<"auto" | "demo">("auto");
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(initialSiteConfig);
  const [manageOpen, setManageOpen] = useState(false);

  const [userCity, setUserCity] = useState<string>(initialUserCity);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<EventCategory | "all">("all");
  const [loading, setLoading] = useState(false);

  // Auto-detect user's city once on mount (respects saved preference in localStorage)
  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? window.localStorage.getItem("ticbiz_city")
        : null;
    if (saved) {
      setUserCity(saved);
      return;
    }
    fetch("/api/location")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { city?: string } | null) => {
        if (data?.city) {
          setUserCity(data.city);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (category !== "all") params.set("category", category);
        if (userCity && userCity !== "all") params.set("city", userCity);
        params.set("sort", "soonest");
        params.set("mode", feedMode);

        const res = await fetch(`/api/events?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          events: AggregatedEvent[];
          sourceMode: "live" | "demo";
        };
        setEvents(data.events);
        setSourceMode(data.sourceMode);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error(err);
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, category, feedMode, userCity]);

  function handleCityChange(nextCity: string) {
    setUserCity(nextCity);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("ticbiz_city", nextCity);
    }
  }

  async function togglePinHotEvent(ev: AggregatedEvent, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    const existing = siteConfig.hotEvents.find(
      (h) => h.eventId === ev.id || h.title.toLowerCase() === ev.title.toLowerCase()
    );

    const payload = existing
      ? { action: "remove_hot_event", hotEventId: existing.id }
      : {
          action: "add_hot_event",
          hotEvent: {
            id: `hot-${ev.id}`,
            eventId: ev.id,
            title: ev.title,
            venueName: ev.venueName,
            city: ev.city,
            state: ev.state,
            dateTimeIso: ev.dateTimeIso,
            category: ev.category,
            badge: "HOT",
            searchQuery: ev.title,
          } satisfies HotEventItem,
        };

    const res = await fetch("/api/admin/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setSiteConfig((await res.json()) as SiteConfig);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
      {/* Simplified Clean Search Hero */}
      <section className="mx-auto max-w-3xl text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
          Compare every ticket broker{" "}
          <span className="text-emerald-400">in one place.</span>
        </h1>
        <p className="mt-2.5 text-sm text-zinc-400">
          Ticketmaster, SeatGeek, StubHub, Vivid Seats, and TickPick — true
          all-in prices.
        </p>

        {/* Search Input */}
        <div className="mt-6 relative">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search team, artist, venue, or city..."
            className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/90 py-4 pl-5 pr-12 text-sm text-white placeholder-zinc-500 shadow-lg outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
          />
          {loading ? (
            <span
              className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin rounded-full border-2 border-zinc-700 border-t-emerald-400"
              aria-label="Searching"
            />
          ) : (
            query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            )
          )}
        </div>

        {/* Category Pills + Quick Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-emerald-500 text-zinc-950"
                    : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white"
                }`}
              >
                {cat.label}
              </button>
            );
          })}

          <span className="mx-1 h-4 w-px bg-zinc-800 hidden sm:inline-block" />

          <select
            value={userCity}
            onChange={(e) => handleCityChange(e.target.value)}
            aria-label="Your location"
            className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-emerald-300 outline-none hover:border-zinc-700 cursor-pointer"
          >
            {!MAJOR_CITY_HUBS.some(
              (h) => h.city.toLowerCase() === userCity.toLowerCase()
            ) &&
              userCity !== "all" && (
                <option value={userCity}>📍 Near {userCity}</option>
              )}
            {MAJOR_CITY_HUBS.map((hub) => (
              <option key={hub.city} value={hub.city}>
                📍 Near {hub.city}
              </option>
            ))}
            <option value="all">🌎 Top US Events</option>
          </select>

          <button
            type="button"
            onClick={() =>
              setFeedMode((m) => (m === "auto" ? "demo" : "auto"))
            }
            className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white cursor-pointer"
            title="Switch between Live APIs and instant Demo pricing"
          >
            {sourceMode === "live" ? "Live Feed" : "Demo Feed"} ⇄
          </button>

          <button
            type="button"
            onClick={() => setManageOpen(true)}
            className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer"
          >
            ⚙ Manage Hot Events &amp; Logos
          </button>
        </div>
      </section>

      {/* Hot Events Featured Strip */}
      {siteConfig.hotEvents.length > 0 && !query.trim() && (
        <section className="mt-10">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <span className="text-amber-400">🔥</span> Hot Events
            </h2>
            <button
              type="button"
              onClick={() => setManageOpen(true)}
              className="text-xs font-medium text-zinc-400 hover:text-emerald-400 transition cursor-pointer"
            >
              Edit Hot Events →
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {siteConfig.hotEvents.map((hot) => {
              const cardContent = (
                <div className="group flex items-center gap-3.5 rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-3.5 transition hover:border-emerald-500/50 hover:bg-zinc-900 h-full">
                  <EventLogo
                    eventId={hot.eventId ?? hot.id}
                    title={hot.title}
                    category={hot.category}
                    customLogos={siteConfig.eventLogos}
                    explicitLogoUrl={hot.logoUrl}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    {hot.badge && (
                      <span className="inline-block rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300 mb-1">
                        {hot.badge}
                      </span>
                    )}
                    <p className="truncate text-sm font-bold text-white group-hover:text-emerald-300 transition">
                      {hot.title}
                    </p>
                    <p className="truncate text-xs text-zinc-400">
                      {formatShortDate(hot.dateTimeIso)} • {hot.city}
                    </p>
                  </div>
                </div>
              );

              if (hot.eventId) {
                return (
                  <Link
                    key={hot.id}
                    href={`/events/${hot.eventId}?title=${encodeURIComponent(hot.title)}`}
                    className="block"
                  >
                    {cardContent}
                  </Link>
                );
              }

              return (
                <button
                  key={hot.id}
                  type="button"
                  onClick={() => setQuery(hot.searchQuery || hot.title)}
                  className="block w-full text-left cursor-pointer"
                >
                  {cardContent}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Simplified Events List / Grid */}
      <section className="mt-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-white">
            {query.trim()
              ? `Results for "${query.trim()}" (${events.length})`
              : userCity && userCity !== "all"
              ? `Recommended Near ${userCity}`
              : "Upcoming Events"}
          </h2>
          {loading && (
            <span className="text-xs text-zinc-400 animate-pulse">
              Updating...
            </span>
          )}
        </div>

        {loading && events.length === 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="flex items-center gap-3.5 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4 animate-pulse"
              >
                <div className="h-14 w-14 shrink-0 rounded-xl bg-zinc-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/4 rounded bg-zinc-800" />
                  <div className="h-3 w-1/2 rounded bg-zinc-800/70" />
                  <div className="h-4 w-1/3 rounded bg-zinc-800/60" />
                </div>
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-10 text-center">
            <p className="text-sm font-semibold text-white">
              No matching events found
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("all");
              }}
              className="mt-3 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
            >
              Reset Search
            </button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => {
              const isPinned = siteConfig.hotEvents.some(
                (h) =>
                  h.eventId === event.id ||
                  h.title.toLowerCase() === event.title.toLowerCase()
              );

              const eventHref = `/events/${event.slug}?title=${encodeURIComponent(
                event.title
              )}${event.isDemoData ? "&mode=demo" : ""}`;

              return (
                <Link
                  key={event.id}
                  href={eventHref}
                  className="group relative flex items-center gap-3.5 rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-4 transition hover:border-emerald-500/50 hover:bg-zinc-900"
                >
                  <EventLogo
                    eventId={event.id}
                    title={event.title}
                    category={event.category}
                    customLogos={siteConfig.eventLogos}
                    size="md"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-1 text-sm font-bold text-white group-hover:text-emerald-300 transition">
                        {event.title}
                      </h3>
                      <button
                        type="button"
                        onClick={(e) => togglePinHotEvent(event, e)}
                        title={
                          isPinned
                            ? "Remove from Hot Events"
                            : "Pin to Hot Events"
                        }
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-xs transition cursor-pointer ${
                          isPinned
                            ? "text-amber-400 bg-amber-500/15"
                            : "text-zinc-600 hover:text-amber-300 hover:bg-zinc-800"
                        }`}
                      >
                        {isPinned ? "★" : "☆"}
                      </button>
                    </div>

                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {formatShortDate(event.dateTimeIso)} • {event.venueName}
                    </p>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      {event.lowestAllInPrice > 0 ? (
                        <div className="flex items-center gap-2">
                          <span className="text-base font-extrabold text-white tabular-nums">
                            {formatCurrency(event.lowestAllInPrice)}
                          </span>
                          <BrokerBadge broker={event.cheapestBroker} compact />
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-400">
                          Compare {event.brokerSummaries.length} brokers →
                        </span>
                      )}

                      {event.maxSavings > 0 && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          Save {formatCurrency(event.maxSavings)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <ManageSiteModal
        open={manageOpen}
        onClose={() => setManageOpen(false)}
        siteConfig={siteConfig}
        events={events}
        onConfigChange={setSiteConfig}
      />
    </main>
  );
}
