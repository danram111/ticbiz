"use client";

import { useMemo, useState } from "react";
import { BROKERS, formatCurrency } from "@/lib/brokers/fees";
import {
  SeatTier,
  SectionGetInPrice,
  VenueMapData,
} from "@/lib/brokers/types";
import { BrokerBadge } from "./BrokerBadge";

interface VenueMapSectionExplorerProps {
  venueName: string;
  venueMap?: VenueMapData;
  sectionGetIns: SectionGetInPrice[];
  quantity: number;
  selectedSection: string | null;
  onSelectSection: (normalizedSection: string | null) => void;
}

const TIER_LABELS: Record<SeatTier | "all", string> = {
  all: "All",
  upper: "Upper",
  club: "Club",
  lower: "Lower",
  floor: "Floor",
};

function getPriceHeatClass(price: number, min: number, max: number): string {
  if (max <= min) {
    return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
  }
  const ratio = (price - min) / (max - min);
  if (ratio <= 0.33) {
    return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
  }
  if (ratio <= 0.66) {
    return "border-amber-500/40 bg-amber-500/15 text-amber-300";
  }
  return "border-rose-500/40 bg-rose-500/15 text-rose-300";
}

function toProxiedMapUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("https://storage.tickets.dev/")) {
    return `/api/venue-map?url=${encodeURIComponent(url)}`;
  }
  return url;
}

export function VenueMapSectionExplorer({
  venueName,
  venueMap,
  sectionGetIns,
  quantity,
  selectedSection,
  onSelectSection,
}: VenueMapSectionExplorerProps) {
  const hasExternalMap = Boolean(
    venueMap?.sectionLevelUrl || venueMap?.seatLevelUrl
  );

  const [viewMode, setViewMode] = useState<"live_svg" | "interactive">(
    hasExternalMap ? "live_svg" : "interactive"
  );
  const [mapLayer, setMapLayer] = useState<"section" | "seat">(
    venueMap?.sectionLevelUrl ? "section" : "seat"
  );
  const [svgFailed, setSvgFailed] = useState(false);
  const [zoom, setZoom] = useState<number>(1);
  const [lightBg, setLightBg] = useState<boolean>(true);
  const [tierFilter, setTierFilter] = useState<SeatTier | "all">("all");
  const [sectionSearch, setSectionSearch] = useState<string>("");

  const rawMapUrl =
    mapLayer === "seat" && venueMap?.seatLevelUrl
      ? venueMap.seatLevelUrl
      : venueMap?.sectionLevelUrl ?? venueMap?.seatLevelUrl;

  const activeMapUrl = toProxiedMapUrl(rawMapUrl);
  const showLiveSvg = viewMode === "live_svg" && Boolean(activeMapUrl) && !svgFailed;

  const { minPrice, maxPrice, tierLowest } = useMemo(() => {
    if (sectionGetIns.length === 0) {
      return {
        minPrice: 0,
        maxPrice: 0,
        tierLowest: {} as Partial<Record<SeatTier, number>>,
      };
    }
    const prices = sectionGetIns.map((s) => s.lowestAllInPrice);
    const tLowest: Partial<Record<SeatTier, number>> = {};
    for (const s of sectionGetIns) {
      if (
        tLowest[s.tier] === undefined ||
        s.lowestAllInPrice < tLowest[s.tier]!
      ) {
        tLowest[s.tier] = s.lowestAllInPrice;
      }
    }
    return {
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      tierLowest: tLowest,
    };
  }, [sectionGetIns]);

  const filteredSections = useMemo(() => {
    return sectionGetIns.filter((sec) => {
      if (tierFilter !== "all" && sec.tier !== tierFilter) return false;
      if (sectionSearch.trim()) {
        const q = sectionSearch.trim().toLowerCase();
        return (
          sec.displaySection.toLowerCase().includes(q) ||
          sec.normalizedSection.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sectionGetIns, tierFilter, sectionSearch]);

  return (
    <section className="mt-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Venue Map &amp; Get-In Price by Section
          </h2>
          <p className="text-xs text-zinc-400">
            Click any bowl tier on the map or any section on the right to filter
            tickets at{" "}
            <span className="text-zinc-200 font-medium">{venueName}</span>.
          </p>
        </div>

        {/* Heat Legend */}
        <div className="flex items-center gap-3 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            Best Value
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            Mid-Range
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            Premium
          </span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Venue Map Viewer (ALWAYS renders) */}
        <div className="lg:col-span-7 flex flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70">
          {/* Map Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/70 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-zinc-200">{venueName}</span>
              {showLiveSvg && venueMap?.sourceBroker && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                  Live SVG ({BROKERS[venueMap.sourceBroker].name})
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {hasExternalMap && !svgFailed && (
                <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("live_svg")}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      viewMode === "live_svg"
                        ? "bg-emerald-500 text-zinc-950"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    Venue SVG
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("interactive")}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      viewMode === "interactive"
                        ? "bg-emerald-500 text-zinc-950"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    Interactive Tiers
                  </button>
                </div>
              )}

              {showLiveSvg &&
                venueMap?.sectionLevelUrl &&
                venueMap?.seatLevelUrl && (
                  <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
                    <button
                      type="button"
                      onClick={() => setMapLayer("section")}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                        mapLayer === "section"
                          ? "bg-zinc-700 text-white"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      Sections
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapLayer("seat")}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                        mapLayer === "seat"
                          ? "bg-zinc-700 text-white"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      Seats
                    </button>
                  </div>
                )}

              {showLiveSvg && (
                <>
                  <button
                    type="button"
                    onClick={() => setLightBg((v) => !v)}
                    className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                  >
                    {lightBg ? "Dark BG" : "Light BG"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.75, z - 0.25))}
                    className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 font-bold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                    aria-label="Zoom out"
                  >
                    −
                  </button>
                  <span className="w-10 text-center text-[11px] text-zinc-400 tabular-nums">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
                    className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 font-bold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                    aria-label="Zoom in"
                  >
                    +
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Map Canvas */}
          <div
            className={`relative flex min-h-[380px] flex-1 items-center justify-center overflow-auto p-4 transition-colors ${
              showLiveSvg && lightBg ? "bg-zinc-100" : "bg-zinc-950/90"
            }`}
          >
            {showLiveSvg && activeMapUrl ? (
              <div
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: "center center",
                }}
                className="flex h-[420px] w-full items-center justify-center transition-transform duration-200"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeMapUrl}
                  alt={`${venueName} seating chart`}
                  onError={() => {
                    setSvgFailed(true);
                    setViewMode("interactive");
                  }}
                  className="h-full w-full max-h-[420px] object-contain select-none"
                />
              </div>
            ) : (
              /* Interactive Arena / Concert Bowl Map */
              <div className="w-full max-w-md py-2">
                <svg
                  viewBox="0 0 420 300"
                  className="w-full h-auto select-none"
                  role="img"
                  aria-label={`${venueName} interactive seating tiers`}
                >
                  {/* Upper Deck Ring */}
                  <rect
                    x="15"
                    y="15"
                    width="390"
                    height="270"
                    rx="70"
                    onClick={() =>
                      setTierFilter(tierFilter === "upper" ? "all" : "upper")
                    }
                    className={`cursor-pointer transition ${
                      tierFilter === "upper"
                        ? "fill-emerald-500/35 stroke-emerald-400"
                        : "fill-emerald-500/12 stroke-emerald-500/45 hover:fill-emerald-500/22"
                    }`}
                    strokeWidth="2"
                  />
                  <text
                    x="210"
                    y="38"
                    textAnchor="middle"
                    className="fill-emerald-300 text-[11px] font-bold pointer-events-none"
                  >
                    UPPER DECK{" "}
                    {tierLowest.upper
                      ? `• From ${formatCurrency(tierLowest.upper)}`
                      : ""}
                  </text>

                  {/* Club / Mid Ring */}
                  <rect
                    x="55"
                    y="52"
                    width="310"
                    height="196"
                    rx="52"
                    onClick={() =>
                      setTierFilter(tierFilter === "club" ? "all" : "club")
                    }
                    className={`cursor-pointer transition ${
                      tierFilter === "club"
                        ? "fill-amber-500/35 stroke-amber-400"
                        : "fill-amber-500/12 stroke-amber-500/45 hover:fill-amber-500/22"
                    }`}
                    strokeWidth="2"
                  />
                  <text
                    x="210"
                    y="74"
                    textAnchor="middle"
                    className="fill-amber-300 text-[11px] font-bold pointer-events-none"
                  >
                    CLUB / MID{" "}
                    {tierLowest.club
                      ? `• From ${formatCurrency(tierLowest.club)}`
                      : ""}
                  </text>

                  {/* Lower Bowl Ring */}
                  <rect
                    x="95"
                    y="88"
                    width="230"
                    height="124"
                    rx="34"
                    onClick={() =>
                      setTierFilter(tierFilter === "lower" ? "all" : "lower")
                    }
                    className={`cursor-pointer transition ${
                      tierFilter === "lower"
                        ? "fill-sky-500/35 stroke-sky-400"
                        : "fill-sky-500/12 stroke-sky-500/45 hover:fill-sky-500/22"
                    }`}
                    strokeWidth="2"
                  />
                  <text
                    x="210"
                    y="109"
                    textAnchor="middle"
                    className="fill-sky-300 text-[11px] font-bold pointer-events-none"
                  >
                    LOWER BOWL{" "}
                    {tierLowest.lower
                      ? `• From ${formatCurrency(tierLowest.lower)}`
                      : ""}
                  </text>

                  {/* Floor / Court / Stage */}
                  <rect
                    x="138"
                    y="124"
                    width="144"
                    height="56"
                    rx="14"
                    onClick={() =>
                      setTierFilter(tierFilter === "floor" ? "all" : "floor")
                    }
                    className={`cursor-pointer transition ${
                      tierFilter === "floor"
                        ? "fill-rose-500/40 stroke-rose-400"
                        : "fill-rose-500/15 stroke-rose-500/50 hover:fill-rose-500/28"
                    }`}
                    strokeWidth="2"
                  />
                  <text
                    x="210"
                    y="149"
                    textAnchor="middle"
                    className="fill-white text-[11px] font-extrabold pointer-events-none"
                  >
                    FLOOR / STAGE
                  </text>
                  <text
                    x="210"
                    y="165"
                    textAnchor="middle"
                    className="fill-rose-200 text-[10px] font-semibold pointer-events-none"
                  >
                    {tierLowest.floor
                      ? `From ${formatCurrency(tierLowest.floor)}`
                      : "Click tier to filter"}
                  </text>
                </svg>
                <p className="mt-2 text-center text-[11px] text-zinc-400">
                  Interactive bowl map — click any ring to filter sections by
                  tier.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Get-In Price by Section Directory */}
        <div className="lg:col-span-5 flex flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70">
          <div className="border-b border-zinc-800 bg-zinc-950/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Get-In Price by Section ({filteredSections.length})
              </h3>
              {selectedSection && (
                <button
                  type="button"
                  onClick={() => onSelectSection(null)}
                  className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  Clear selection
                </button>
              )}
            </div>

            <input
              type="text"
              value={sectionSearch}
              onChange={(e) => setSectionSearch(e.target.value)}
              placeholder="Search section (e.g. 111, 330, Floor)..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
            />

            <div className="flex flex-wrap gap-1.5">
              {(["all", "upper", "club", "lower", "floor"] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTierFilter(t)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      tierFilter === t
                        ? "bg-emerald-500 text-zinc-950"
                        : "border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {TIER_LABELS[t]}
                    {t !== "all" && tierLowest[t]
                      ? ` (${formatCurrency(tierLowest[t]!)})`
                      : ""}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="max-h-[400px] overflow-y-auto divide-y divide-zinc-800/70">
            {sectionGetIns.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400 space-y-2">
                <p className="font-semibold text-zinc-200">
                  Live section-level prices are currently unavailable
                </p>
                <p>
                  Top up your <code className="text-emerald-300">tickets.dev</code>{" "}
                  capture credits (or switch to Demo Mode) to populate live
                  get-in prices for every section. Direct broker links above are
                  still active.
                </p>
              </div>
            ) : filteredSections.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                No sections match that filter.
              </div>
            ) : (
              filteredSections.map((sec) => {
                const isSelected = selectedSection === sec.normalizedSection;
                const heatClass = getPriceHeatClass(
                  sec.lowestAllInPrice,
                  minPrice,
                  maxPrice
                );

                return (
                  <div
                    key={sec.normalizedSection}
                    onClick={() =>
                      onSelectSection(
                        isSelected ? null : sec.normalizedSection
                      )
                    }
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 transition cursor-pointer ${
                      isSelected
                        ? "bg-emerald-500/15 border-l-2 border-l-emerald-400"
                        : "hover:bg-zinc-800/40"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-white">
                          {sec.displaySection}
                        </span>
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase text-zinc-400">
                          {TIER_LABELS[sec.tier]}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                        <BrokerBadge broker={sec.cheapestBroker} compact />
                        <span>
                          {sec.brokerCount}{" "}
                          {sec.brokerCount === 1 ? "broker" : "brokers"}
                        </span>
                        {sec.savingsVsHighest > 0 && (
                          <span className="font-semibold text-emerald-400">
                            Save {formatCurrency(sec.savingsVsHighest)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <span
                          className={`inline-block rounded-lg border px-2 py-0.5 text-sm font-extrabold tabular-nums ${heatClass}`}
                        >
                          {formatCurrency(sec.lowestAllInPrice)}
                        </span>
                        <p className="mt-0.5 text-[10px] text-zinc-500 tabular-nums">
                          {formatCurrency(sec.lowestAllInPrice * quantity)} ×
                          {quantity}
                        </p>
                      </div>
                      <a
                        href={sec.cheapestAffiliateUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="rounded-lg bg-zinc-800 px-2.5 py-1.5 text-[11px] font-bold text-zinc-100 hover:bg-emerald-500 hover:text-zinc-950 transition"
                      >
                        Buy ↗
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
