"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BROKERS, formatCurrency } from "@/lib/brokers/fees";
import {
  BrokerListing,
  SeatTier,
  SectionGetInPrice,
  VenueMapData,
} from "@/lib/brokers/types";
import { BrokerBadge } from "./BrokerBadge";

interface VenueMapSectionExplorerProps {
  venueName: string;
  venueMap?: VenueMapData;
  sectionGetIns: SectionGetInPrice[];
  listings: BrokerListing[];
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

function normalizeMapSectionKey(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/\bSECTION\b|\bSEC\.?\b/g, "")
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function getPriceHeatColors(
  price: number,
  min: number,
  max: number
): { fill: string; stroke: string; badgeClass: string } {
  if (max <= min) {
    return {
      fill: "#10b981",
      stroke: "#047857",
      badgeClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    };
  }
  const ratio = (price - min) / (max - min);
  if (ratio <= 0.3) {
    return {
      fill: "#10b981", // Emerald (Best value)
      stroke: "#059669",
      badgeClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    };
  }
  if (ratio <= 0.6) {
    return {
      fill: "#3b82f6", // Ticketmaster Blue (Great value)
      stroke: "#2563eb",
      badgeClass: "border-blue-500/40 bg-blue-500/15 text-blue-300",
    };
  }
  if (ratio <= 0.85) {
    return {
      fill: "#f59e0b", // Amber (Mid-High)
      stroke: "#d97706",
      badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    };
  }
  return {
    fill: "#f43f5e", // Rose (Premium / Floor)
    stroke: "#e11d48",
    badgeClass: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  };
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
  listings,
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
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [svgLoading, setSvgLoading] = useState<boolean>(false);
  const [svgFailed, setSvgFailed] = useState<boolean>(false);

  // Pan & Zoom state (Ticketmaster-style)
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const draggedDistanceRef = useRef<number>(0);

  // Hover tooltip & bidirectional section highlight
  const [hoveredSectionKey, setHoveredSectionKey] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  // Right-hand section directory filters
  const [tierFilter, setTierFilter] = useState<SeatTier | "all">("all");
  const [sectionSearch, setSectionSearch] = useState<string>("");

  const svgContainerRef = useRef<HTMLDivElement | null>(null);
  const mapViewportRef = useRef<HTMLDivElement | null>(null);

  const rawMapUrl =
    mapLayer === "seat" && venueMap?.seatLevelUrl
      ? venueMap.seatLevelUrl
      : venueMap?.sectionLevelUrl ?? venueMap?.seatLevelUrl;

  const activeMapUrl = toProxiedMapUrl(rawMapUrl);

  // Lookup map: normalizedSection -> SectionGetInPrice
  const sectionLookup = useMemo(() => {
    const map = new Map<string, SectionGetInPrice>();
    for (const sec of sectionGetIns) {
      map.set(sec.normalizedSection, sec);
      const stripped = sec.normalizedSection.replace(/^SEC_/, "");
      if (!map.has(stripped)) map.set(stripped, sec);
      const numericOnly = sec.displaySection.replace(/^Section\s+/i, "").trim().toUpperCase();
      if (numericOnly && !map.has(numericOnly)) map.set(numericOnly, sec);
    }
    return map;
  }, [sectionGetIns]);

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

  // Fetch the raw SVG markup so we can inject it inline and make every [data-section] interactive!
  useEffect(() => {
    if (!activeMapUrl || viewMode !== "live_svg") return;

    let cancelled = false;
    setSvgLoading(true);
    setSvgFailed(false);

    fetch(activeMapUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (cancelled) return;
        if (!text.includes("<svg")) {
          throw new Error("Invalid SVG payload");
        }
        setSvgMarkup(text);
        setSvgLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setSvgFailed(true);
        setSvgLoading(false);
        setViewMode("interactive");
      });

    return () => {
      cancelled = true;
    };
  }, [activeMapUrl, viewMode]);

  // Paint every [data-section] inside the inline SVG with live price heat colors + hover/selected states
  useEffect(() => {
    const container = svgContainerRef.current;
    if (!container || !svgMarkup) return;

    const svgEl = container.querySelector("svg");
    if (!svgEl) return;

    svgEl.style.width = "100%";
    svgEl.style.height = "100%";
    svgEl.style.maxHeight = "460px";
    svgEl.style.display = "block";

    const sectionGroups = svgEl.querySelectorAll<SVGGElement>(
      "g[data-section], path[data-section]"
    );

    sectionGroups.forEach((el) => {
      // Skip individual row overlays when coloring the parent section polygon
      if (el.classList.contains("sg-row")) return;

      const rawSec = el.getAttribute("data-section") ?? "";
      const normKey = normalizeMapSectionKey(rawSec);
      const matched =
        sectionLookup.get(normKey) ??
        sectionLookup.get(rawSec.toUpperCase().trim());

      const isSelected =
        Boolean(selectedSection) &&
        (selectedSection === normKey ||
          selectedSection === matched?.normalizedSection);
      const isHovered =
        Boolean(hoveredSectionKey) &&
        (hoveredSectionKey === normKey ||
          hoveredSectionKey === matched?.normalizedSection);

      const targetPaths =
        el.tagName.toLowerCase() === "path"
          ? [el]
          : Array.from(el.querySelectorAll<SVGElement>("path:not(.sg-row)"));

      if (matched) {
        const colors = getPriceHeatColors(
          matched.lowestAllInPrice,
          minPrice,
          maxPrice
        );
        el.style.cursor = "pointer";
        targetPaths.forEach((p) => {
          p.style.transition = "fill 140ms ease, stroke 140ms ease, opacity 140ms ease";
          p.style.fill = colors.fill;
          p.style.fillOpacity = isSelected ? "1" : isHovered ? "0.95" : "0.78";
          p.style.stroke = isSelected
            ? "#ffffff"
            : isHovered
            ? "#ffffff"
            : colors.stroke;
          p.style.strokeWidth = isSelected ? "5" : isHovered ? "3.5" : "1.8";
        });
      } else {
        el.style.cursor = "default";
        targetPaths.forEach((p) => {
          p.style.fill = "#27272a";
          p.style.fillOpacity = "0.55";
          p.style.stroke = "#3f3f46";
          p.style.strokeWidth = "1.2";
        });
      }
    });

    // Make dark-mode labels legible
    const labels = svgEl.querySelectorAll<SVGTextElement>(
      ".sg-seclabel, .sg-objlabel"
    );
    labels.forEach((lbl) => {
      lbl.style.pointerEvents = "none";
      lbl.style.fill = "#f4f4f5";
      lbl.style.fontWeight = "700";
    });

    const outline = svgEl.querySelectorAll<SVGPathElement>(".sg-outline");
    outline.forEach((o) => {
      o.style.fill = "#18181b";
      o.style.stroke = "#27272a";
    });
    const field = svgEl.querySelectorAll<SVGPathElement>(".sg-field, .sg-obj");
    field.forEach((f) => {
      f.style.fill = "#27272a";
      f.style.stroke = "#3f3f46";
    });
  }, [
    svgMarkup,
    sectionLookup,
    minPrice,
    maxPrice,
    selectedSection,
    hoveredSectionKey,
  ]);

  // Event delegation on the inline SVG container for hover + click
  function findSectionFromTarget(target: EventTarget | null): SectionGetInPrice | null {
    if (!(target instanceof Element)) return null;
    const secEl = target.closest("[data-section]");
    if (!secEl) return null;
    const rawSec = secEl.getAttribute("data-section") ?? "";
    const normKey = normalizeMapSectionKey(rawSec);
    return (
      sectionLookup.get(normKey) ??
      sectionLookup.get(rawSec.toUpperCase().trim()) ??
      null
    );
  }

  function handleSvgMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (isDragging && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      draggedDistanceRef.current = Math.hypot(dx, dy);
      setPan({
        x: dragStartRef.current.panX + dx,
        y: dragStartRef.current.panY + dy,
      });
      return;
    }

    const matched = findSectionFromTarget(e.target);
    if (matched && mapViewportRef.current) {
      const rect = mapViewportRef.current.getBoundingClientRect();
      setHoveredSectionKey(matched.normalizedSection);
      setTooltipPos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    } else {
      setHoveredSectionKey(null);
      setTooltipPos(null);
    }
  }

  function handleSvgMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    setIsDragging(true);
    draggedDistanceRef.current = 0;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  }

  function handleSvgMouseUp(e: React.MouseEvent<HTMLDivElement>) {
    setIsDragging(false);
    dragStartRef.current = null;

    // Only treat as a section click if the user didn't drag-pan
    if (draggedDistanceRef.current < 6) {
      const matched = findSectionFromTarget(e.target);
      if (matched) {
        onSelectSection(
          selectedSection === matched.normalizedSection
            ? null
            : matched.normalizedSection
        );
      }
    }
  }

  function handleWheel(e: React.WheelEvent<HTMLDivElement>) {
    if (!showLiveSvg) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    setZoom((z) => Math.min(4, Math.max(0.8, Math.round((z + delta) * 100) / 100)));
  }

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  const showLiveSvg =
    viewMode === "live_svg" && Boolean(activeMapUrl) && !svgFailed;

  const hoveredSectionData = hoveredSectionKey
    ? sectionLookup.get(hoveredSectionKey) ?? null
    : null;

  const filteredSections = useMemo(() => {
    return sectionGetIns.filter((sec) => {
      if (selectedSection && sec.normalizedSection !== selectedSection) {
        return false;
      }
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
  }, [sectionGetIns, selectedSection, tierFilter, sectionSearch]);

  const selectedSectionListings = useMemo(() => {
    if (!selectedSection) return [];
    return listings
      .filter((l) => l.normalizedSection === selectedSection)
      .sort((a, b) => a.fees.allInPrice - b.fees.allInPrice);
  }, [listings, selectedSection]);

  const selectedSectionSummary = selectedSection
    ? sectionLookup.get(selectedSection) ?? null
    : null;

  return (
    <section className="mt-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Interactive Venue Map &amp; Get-In Price by Section
          </h2>
          <p className="text-xs text-zinc-400">
            Hover any colored section to see its cheapest all-in price, scroll
            to zoom, drag to pan, and click a section to filter tickets at{" "}
            <span className="text-zinc-200 font-medium">{venueName}</span>.
          </p>
        </div>

        {/* Ticketmaster-Style Price Heat Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Best Value
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
            Great
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Mid-High
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Premium
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            Unavailable
          </span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Interactive Stadium Map Canvas */}
        <div className="lg:col-span-7 flex flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70">
          {/* Map Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/80 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-zinc-200">{venueName}</span>
              {showLiveSvg && venueMap?.sourceBroker && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                  Interactive Map ({BROKERS[venueMap.sourceBroker].name})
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
                    Stadium Map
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
                    Bowl Tiers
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
            </div>
          </div>

          {/* Interactive Pan & Zoom Viewport */}
          <div
            ref={mapViewportRef}
            onWheel={handleWheel}
            onMouseMove={showLiveSvg ? handleSvgMouseMove : undefined}
            onMouseDown={showLiveSvg ? handleSvgMouseDown : undefined}
            onMouseUp={showLiveSvg ? handleSvgMouseUp : undefined}
            onMouseLeave={() => {
              setIsDragging(false);
              setHoveredSectionKey(null);
              setTooltipPos(null);
            }}
            className={`relative flex h-[470px] w-full items-center justify-center overflow-hidden bg-zinc-950 select-none ${
              showLiveSvg
                ? isDragging
                  ? "cursor-grabbing"
                  : "cursor-grab"
                : ""
            }`}
          >
            {showLiveSvg ? (
              <>
                {svgLoading && (
                  <div className="flex flex-col items-center gap-3 text-xs text-zinc-400">
                    <span className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-emerald-400" />
                    <span>Loading interactive stadium map...</span>
                  </div>
                )}

                {!svgLoading && svgMarkup && (
                  <div
                    ref={svgContainerRef}
                    style={{
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                      transformOrigin: "center center",
                    }}
                    className="h-full w-full p-4 transition-transform duration-75 will-change-transform"
                    dangerouslySetInnerHTML={{ __html: svgMarkup }}
                  />
                )}

                {/* Floating Ticketmaster-Style Zoom HUD */}
                <div
                  className="absolute bottom-3 right-3 z-20 flex flex-col gap-1 rounded-xl border border-zinc-800 bg-zinc-900/95 p-1 shadow-xl backdrop-blur"
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => Math.min(4, Math.round((z + 0.35) * 100) / 100))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                    aria-label="Zoom in"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => Math.max(0.8, Math.round((z - 0.35) * 100) / 100))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                    aria-label="Zoom out"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={resetView}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[10px] font-bold text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
                    title="Reset zoom & pan"
                  >
                    1:1
                  </button>
                </div>

                {/* Selected Section Floating Pill */}
                {selectedSection && (
                  <div
                    className="absolute top-3 left-3 z-20 flex items-center gap-2 rounded-full border border-emerald-400/50 bg-zinc-900/95 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur"
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    <span>
                      {sectionLookup.get(selectedSection)?.displaySection ??
                        selectedSection}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectSection(null)}
                      className="ml-1 rounded-full bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300 hover:text-white cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {/* Ticketmaster-Style Floating Hover Price Card */}
                {hoveredSectionData && tooltipPos && !isDragging && (
                  <div
                    style={{
                      left: Math.min(
                        Math.max(12, tooltipPos.x + 14),
                        (mapViewportRef.current?.clientWidth ?? 500) - 215
                      ),
                      top: Math.max(12, tooltipPos.y - 88),
                    }}
                    className="pointer-events-none absolute z-30 w-52 rounded-xl border border-zinc-700 bg-zinc-900/95 p-3 shadow-2xl backdrop-blur-md"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white">
                        {hoveredSectionData.displaySection}
                      </span>
                      <BrokerBadge
                        broker={hoveredSectionData.cheapestBroker}
                        compact
                      />
                    </div>
                    <div className="mt-1.5 flex items-baseline gap-1.5">
                      <span className="text-lg font-black text-emerald-400 tabular-nums">
                        {formatCurrency(hoveredSectionData.lowestAllInPrice)}
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        all-in / ea
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-zinc-400 tabular-nums">
                      {formatCurrency(
                        hoveredSectionData.lowestAllInPrice * quantity
                      )}{" "}
                      for {quantity} • {hoveredSectionData.brokerCount}{" "}
                      {hoveredSectionData.brokerCount === 1
                        ? "broker"
                        : "brokers"}
                    </p>
                    <p className="mt-1.5 text-[10px] font-semibold text-emerald-300">
                      Click section to filter listings →
                    </p>
                  </div>
                )}
              </>
            ) : (
              /* Interactive Arena / Concert Bowl Fallback */
              <div className="w-full max-w-md px-4 py-2">
                <svg
                  viewBox="0 0 420 300"
                  className="w-full h-auto select-none"
                  role="img"
                  aria-label={`${venueName} interactive seating tiers`}
                >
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
                        ? "fill-blue-500/35 stroke-blue-400"
                        : "fill-blue-500/12 stroke-blue-500/45 hover:fill-blue-500/22"
                    }`}
                    strokeWidth="2"
                  />
                  <text
                    x="210"
                    y="109"
                    textAnchor="middle"
                    className="fill-blue-300 text-[11px] font-bold pointer-events-none"
                  >
                    LOWER BOWL{" "}
                    {tierLowest.lower
                      ? `• From ${formatCurrency(tierLowest.lower)}`
                      : ""}
                  </text>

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

        {/* Side Panel: Filtered Tickets for Selected Section OR All Sections */}
        <div className="lg:col-span-5 flex flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70">
          {selectedSection ? (
            <>
              <div className="border-b border-zinc-800 bg-zinc-950/80 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectSection(null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-zinc-200 hover:border-emerald-500/40 hover:text-emerald-300 transition cursor-pointer"
                  >
                    ← All Sections
                  </button>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                    {selectedSectionListings.length}{" "}
                    {selectedSectionListings.length === 1
                      ? "listing"
                      : "listings"}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2 pt-1">
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      {selectedSectionSummary?.displaySection ?? selectedSection}
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Sorted by lowest all-in price across all brokers
                    </p>
                  </div>
                  {selectedSectionSummary && (
                    <div className="text-right">
                      <span className="text-lg font-black text-emerald-400 tabular-nums">
                        {formatCurrency(selectedSectionSummary.lowestAllInPrice)}
                      </span>
                      <p className="text-[10px] text-zinc-500">lowest / ea</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="max-h-[420px] overflow-y-auto divide-y divide-zinc-800/70">
                {selectedSectionListings.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-400">
                    No listings currently available in this section.
                  </div>
                ) : (
                  selectedSectionListings.map((listing, idx) => {
                    const totalFee =
                      Math.round(
                        (listing.fees.serviceFee +
                          listing.fees.orderFeePerTicket) *
                          100
                      ) / 100;

                    return (
                      <div
                        key={listing.id}
                        className={`flex items-center justify-between gap-3 px-3.5 py-3 transition hover:bg-zinc-800/40 ${
                          idx === 0 ? "bg-emerald-500/5" : ""
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-white">
                              Row {listing.row}
                            </span>
                            <BrokerBadge broker={listing.broker} compact />
                            {idx === 0 && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                BEST
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[11px] text-zinc-400 tabular-nums">
                            {formatCurrency(listing.fees.basePrice)} base +{" "}
                            <span
                              className={
                                totalFee === 0
                                  ? "text-emerald-400 font-semibold"
                                  : "text-amber-300"
                              }
                            >
                              {totalFee === 0
                                ? "$0 fee"
                                : `${formatCurrency(totalFee)} fee`}
                            </span>{" "}
                            • {listing.deliveryType}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="text-right">
                            <p className="text-base font-extrabold text-white tabular-nums">
                              {formatCurrency(listing.fees.allInPrice)}
                            </p>
                            <p className="text-[10px] text-zinc-400 tabular-nums">
                              {formatCurrency(
                                listing.fees.allInPrice * quantity
                              )}{" "}
                              ×{quantity}
                            </p>
                          </div>
                          <a
                            href={listing.affiliateUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                              idx === 0
                                ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                                : "bg-zinc-800 text-zinc-100 hover:bg-emerald-500 hover:text-zinc-950"
                            }`}
                          >
                            Buy ↗
                          </a>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <>
              <div className="border-b border-zinc-800 bg-zinc-950/70 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    Get-In Price by Section ({filteredSections.length})
                  </h3>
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

              <div className="max-h-[410px] overflow-y-auto divide-y divide-zinc-800/70">
                {sectionGetIns.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-400 space-y-2">
                    <p className="font-semibold text-zinc-200">
                      Live section-level prices are currently unavailable
                    </p>
                    <p>
                      Top up your{" "}
                      <code className="text-emerald-300">tickets.dev</code>{" "}
                      capture credits (or switch to Demo Feed) to populate live
                      get-in prices for every section.
                    </p>
                  </div>
                ) : filteredSections.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-400">
                    No sections match that filter.
                  </div>
                ) : (
                  filteredSections.map((sec) => {
                    const isHovered =
                      hoveredSectionKey === sec.normalizedSection;
                    const colors = getPriceHeatColors(
                      sec.lowestAllInPrice,
                      minPrice,
                      maxPrice
                    );

                    return (
                      <div
                        key={sec.normalizedSection}
                        onMouseEnter={() =>
                          setHoveredSectionKey(sec.normalizedSection)
                        }
                        onMouseLeave={() => setHoveredSectionKey(null)}
                        onClick={() => onSelectSection(sec.normalizedSection)}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 transition cursor-pointer ${
                          isHovered ? "bg-zinc-800/60" : "hover:bg-zinc-800/40"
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
                              className={`inline-block rounded-lg border px-2 py-0.5 text-sm font-extrabold tabular-nums ${colors.badgeClass}`}
                            >
                              {formatCurrency(sec.lowestAllInPrice)}
                            </span>
                            <p className="mt-0.5 text-[10px] text-zinc-500 tabular-nums">
                              {formatCurrency(sec.lowestAllInPrice * quantity)}{" "}
                              ×{quantity}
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
            </>
          )}
        </div>
      </div>
    </section>
  );
}
