"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BROKERS, formatCurrency } from "@/lib/brokers/fees";
import {
  AggregatedEvent,
  BrokerId,
  SeatTier,
} from "@/lib/brokers/types";
import { BrokerBadge } from "./BrokerBadge";
import { EventLogo } from "./EventLogo";
import { VenueMapSectionExplorer } from "./VenueMapSectionExplorer";

interface EventComparisonViewProps {
  event: AggregatedEvent;
  customLogos?: Record<string, string>;
}

const TIER_LABELS: Record<SeatTier | "all", string> = {
  all: "All Tiers",
  floor: "Floor / Pit",
  lower: "Lower Bowl",
  club: "Club / Mid",
  upper: "Upper Deck",
};

function formatFullDate(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function EventComparisonView({
  event,
  customLogos,
}: EventComparisonViewProps) {
  const [selectedBroker, setSelectedBroker] = useState<BrokerId | "all">("all");
  const [selectedTier, setSelectedTier] = useState<SeatTier | "all">("all");
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number>(2);
  const [sortBy, setSortBy] = useState<"all_in" | "base" | "deal">("all_in");
  const [showAllIn, setShowAllIn] = useState<boolean>(true);

  const filteredListings = useMemo(() => {
    let items = [...event.listings];

    if (selectedBroker !== "all") {
      items = items.filter((l) => l.broker === selectedBroker);
    }
    if (selectedTier !== "all") {
      items = items.filter((l) => l.tier === selectedTier);
    }
    if (selectedSection) {
      items = items.filter((l) => l.normalizedSection === selectedSection);
    }

    switch (sortBy) {
      case "base":
        items.sort((a, b) => a.fees.basePrice - b.fees.basePrice);
        break;
      case "deal":
        items.sort((a, b) => (b.dealScore ?? 0) - (a.dealScore ?? 0));
        break;
      case "all_in":
      default:
        items.sort((a, b) => a.fees.allInPrice - b.fees.allInPrice);
        break;
    }

    return items;
  }, [event.listings, selectedBroker, selectedTier, selectedSection, sortBy]);

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="mb-4 flex items-center gap-2 text-xs text-zinc-400">
        <Link href="/" className="hover:text-emerald-400 transition">
          ← Back to All Events
        </Link>
        <span>/</span>
        <span className="capitalize">{event.category}</span>
        <span>/</span>
        <span className="truncate text-zinc-300">{event.title}</span>
      </div>

      {/* Optional Quota / Capture Notice */}
      {event.captureNotice && (
        <div className="mb-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <strong className="font-semibold text-amber-300">Notice: </strong>
          {event.captureNotice}
        </div>
      )}

      {/* Event Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900">
        <div className="grid lg:grid-cols-3">
          <div className="relative h-56 lg:h-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={event.imageUrl}
              alt={event.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 via-zinc-900/20 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-zinc-900" />
          </div>

          <div className="p-6 lg:col-span-2 lg:p-8 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-0.5 text-xs font-semibold uppercase text-zinc-200">
                  {event.subcategory ?? event.category}
                </span>
                {event.maxSavings > 0 && (
                  <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                    Save up to {formatCurrency(event.maxSavings * quantity)} on{" "}
                    {quantity} {quantity === 1 ? "ticket" : "tickets"} by
                    comparing brokers
                  </span>
                )}
              </div>

              <div className="mt-3 flex items-center gap-4">
                <EventLogo
                  eventId={event.id}
                  title={event.title}
                  category={event.category}
                  customLogos={customLogos}
                  size="lg"
                />
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                    {event.title}
                  </h1>
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-zinc-300">
                    <span>📅 {formatFullDate(event.dateTimeIso)}</span>
                    <span>
                      📍 {event.venueName} — {event.city}
                      {event.state ? `, ${event.state}` : ""}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Best Deal Callout */}
            {event.lowestAllInPrice > 0 ? (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    Lowest All-In Price Found
                  </p>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="text-3xl font-black text-white tabular-nums">
                      {formatCurrency(event.lowestAllInPrice)}
                    </span>
                    <span className="text-xs text-zinc-300">
                      /ticket all-in (
                      {formatCurrency(event.lowestAllInPrice * quantity)} total
                      for {quantity})
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <BrokerBadge broker={event.cheapestBroker} />
                  {event.brokerSummaries[0] && (
                    <a
                      href={event.brokerSummaries[0].affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
                    >
                      Buy on {event.brokerSummaries[0].brokerName} ↗
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                    Live Price Capture Paused
                  </p>
                  <p className="mt-1 text-sm text-zinc-300">
                    Matched on {event.brokerSummaries.length}{" "}
                    {event.brokerSummaries.length === 1 ? "broker" : "brokers"}{" "}
                    — click any broker below to view live checkout pricing.
                  </p>
                </div>
                {event.brokerSummaries[0] && (
                  <a
                    href={event.brokerSummaries[0].affiliateUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
                  >
                    View on {event.brokerSummaries[0].brokerName} ↗
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Side-by-Side Broker Summary Strip */}
      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              Side-by-Side Broker Breakdown
            </h2>
            <p className="text-xs text-zinc-400">
              Ranked by lowest true all-in price (base ticket + estimated
              service &amp; order fees).
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span>Tickets:</span>
            <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
              {[1, 2, 3, 4, 6].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuantity(q)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    quantity === q
                      ? "bg-emerald-500 text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {event.brokerSummaries.map((b, idx) => {
            const feeDiff = Math.max(
              0,
              Math.round((b.lowestAllInPrice - b.lowestBasePrice) * 100) / 100
            );
            const isCheapest = idx === 0;

            return (
              <div
                key={b.broker}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                  isCheapest
                    ? "border-emerald-500/60 bg-emerald-500/5 shadow-lg shadow-emerald-500/5"
                    : "border-zinc-800 bg-zinc-900/70"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <BrokerBadge broker={b.broker} />
                    {isCheapest && (
                      <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-950">
                        Best
                      </span>
                    )}
                  </div>

                  <div className="mt-3">
                    {b.lowestAllInPrice > 0 ? (
                      <>
                        <p className="text-[11px] text-zinc-400">
                          Lowest All-In / Ticket
                        </p>
                        <p className="text-2xl font-extrabold text-white tabular-nums">
                          {formatCurrency(b.lowestAllInPrice)}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400 tabular-nums">
                          {formatCurrency(b.lowestBasePrice)} base +{" "}
                          <span
                            className={
                              feeDiff === 0
                                ? "text-emerald-400 font-semibold"
                                : "text-amber-300"
                            }
                          >
                            {feeDiff === 0
                              ? "$0 fees"
                              : `${formatCurrency(feeDiff)} est. fees`}
                          </span>
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-[11px] text-zinc-400">
                          Live Price Feed
                        </p>
                        <p className="mt-1 text-base font-bold text-zinc-200">
                          Check on {b.brokerName}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          Direct event page matched
                        </p>
                      </>
                    )}
                  </div>

                  {b.lowestAllInPrice > 0 && (
                    <div className="mt-3 border-t border-zinc-800/80 pt-2 text-[11px] text-zinc-400 flex justify-between">
                      <span>Total ×{quantity}:</span>
                      <span className="font-semibold text-zinc-200 tabular-nums">
                        {formatCurrency(b.lowestAllInPrice * quantity)}
                      </span>
                    </div>
                  )}
                </div>

                <a
                  href={b.affiliateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`mt-4 block w-full rounded-xl py-2 text-center text-xs font-bold transition ${
                    isCheapest
                      ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                      : "border border-zinc-700 bg-zinc-800 text-zinc-100 hover:bg-zinc-700"
                  }`}
                >
                  Shop {b.brokerName} ↗
                </a>
              </div>
            );
          })}
        </div>
      </section>

      {/* Venue Map & Get-In Price by Section */}
      <VenueMapSectionExplorer
        venueName={event.venueName}
        venueMap={event.venueMap}
        sectionGetIns={event.sectionGetIns}
        listings={event.listings}
        quantity={quantity}
        selectedSection={selectedSection}
        onSelectSection={setSelectedSection}
      />

      {/* Same-Section Cross-Broker Arbitrage Comparison */}
      {event.sectionComparisons.length > 0 && (
        <section className="mt-8">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-white">
              Same-Section Price Arbitrage
            </h2>
            <p className="text-xs text-zinc-400">
              Identical sections cross-listed across multiple brokers — see how
              service fees change the winner.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {event.sectionComparisons.slice(0, 4).map((comp) => (
              <div
                key={comp.normalizedSection}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {comp.displaySection}
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      {TIER_LABELS[comp.tier]} • Listed on {comp.offers.length}{" "}
                      brokers
                    </p>
                  </div>
                  {comp.savingsVsHighest > 0 && (
                    <span className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-xs font-bold text-emerald-300">
                      Save {formatCurrency(comp.savingsVsHighest)}/ea
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-2">
                  {comp.offers.map((offer, idx) => (
                    <div
                      key={offer.listingId}
                      className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs ${
                        idx === 0
                          ? "border border-emerald-500/30 bg-emerald-500/10"
                          : "bg-zinc-950/60"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <BrokerBadge broker={offer.broker} compact />
                        <span className="text-zinc-300 truncate">
                          Row {offer.row}
                        </span>
                        <span className="hidden sm:inline text-zinc-500 tabular-nums">
                          ({formatCurrency(offer.basePrice)} +{" "}
                          {formatCurrency(offer.serviceFee)} fee)
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`text-sm font-bold tabular-nums ${
                            idx === 0 ? "text-emerald-300" : "text-zinc-200"
                          }`}
                        >
                          {formatCurrency(offer.allInPrice)}
                        </span>
                        <a
                          href={offer.affiliateUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            idx === 0
                              ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                              : "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                          }`}
                        >
                          Buy ↗
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Full Listings Table with Fee Breakdown */}
      <section className="mt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-white">
                All Available Listings ({filteredListings.length})
              </h2>
              {selectedSection && (
                <button
                  type="button"
                  onClick={() => setSelectedSection(null)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                >
                  <span>
                    Section:{" "}
                    {event.sectionGetIns.find(
                      (s) => s.normalizedSection === selectedSection
                    )?.displaySection ?? selectedSection}
                  </span>
                  <span>✕</span>
                </button>
              )}
            </div>
            <p className="text-xs text-zinc-400">
              Click any Buy button to complete checkout directly on the broker
              with affiliate attribution.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAllIn((v) => !v)}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-700 cursor-pointer"
            >
              {showAllIn ? "Price View: All-In" : "Price View: Base + Fees"}
            </button>

            <select
              value={selectedBroker}
              onChange={(e) =>
                setSelectedBroker(e.target.value as BrokerId | "all")
              }
              aria-label="Filter by broker"
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 outline-none focus:border-emerald-500"
            >
              <option value="all">All Brokers</option>
              {event.brokerSummaries.map((b) => (
                <option key={b.broker} value={b.broker}>
                  {b.brokerName}
                </option>
              ))}
            </select>

            <select
              value={selectedTier}
              onChange={(e) =>
                setSelectedTier(e.target.value as SeatTier | "all")
              }
              aria-label="Filter by tier"
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 outline-none focus:border-emerald-500"
            >
              {Object.entries(TIER_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "all_in" | "base" | "deal")
              }
              aria-label="Sort listings"
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 outline-none focus:border-emerald-500"
            >
              <option value="all_in">Sort: Lowest All-In</option>
              <option value="base">Sort: Lowest Base</option>
              <option value="deal">Sort: Best Deal Score</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900/60">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 bg-zinc-950/70 text-[11px] uppercase tracking-wider text-zinc-400">
                <th className="px-4 py-3">Section &amp; Row</th>
                <th className="px-4 py-3">Broker</th>
                <th className="px-4 py-3">Delivery</th>
                <th className="px-4 py-3 text-right">Base</th>
                <th className="px-4 py-3 text-right">Fees</th>
                <th className="px-4 py-3 text-right">
                  {showAllIn ? "All-In / Ea" : "Total / Ea"}
                </th>
                <th className="px-4 py-3 text-right">
                  Total (×{quantity})
                </th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {filteredListings.map((listing, idx) => {
                const totalFeesPerTicket =
                  Math.round(
                    (listing.fees.serviceFee + listing.fees.orderFeePerTicket) *
                      100
                  ) / 100;
                const isBest = idx === 0 && sortBy === "all_in";

                return (
                  <tr
                    key={listing.id}
                    className={`transition hover:bg-zinc-800/40 ${
                      isBest ? "bg-emerald-500/5" : ""
                    }`}
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">
                          {listing.section}
                        </span>
                        {isBest && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            BEST DEAL
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400">
                        Row {listing.row} • {TIER_LABELS[listing.tier]}
                        {listing.dealScore ? ` • Deal ${listing.dealScore}/10` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <BrokerBadge broker={listing.broker} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-zinc-300">
                      {listing.deliveryType}
                    </td>
                    <td className="px-4 py-3.5 text-right text-zinc-300 tabular-nums">
                      {formatCurrency(listing.fees.basePrice)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs tabular-nums">
                      {totalFeesPerTicket === 0 ? (
                        <span className="font-semibold text-emerald-400">
                          $0 (Included)
                        </span>
                      ) : (
                        <span className="text-amber-300">
                          +{formatCurrency(totalFeesPerTicket)} (
                          {listing.fees.feePercentage}%)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-white tabular-nums">
                      {formatCurrency(listing.fees.allInPrice)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-emerald-300 tabular-nums">
                      {formatCurrency(listing.fees.allInPrice * quantity)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <a
                        href={listing.affiliateUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
                      >
                        Buy on {BROKERS[listing.broker].shortName} ↗
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-xs text-zinc-500">
          * Disclaimer: TicBiz is an independent ticket comparison engine. When
          live broker APIs do not return itemized checkout fees, service and
          order fees are estimated using typical broker fee rates. Final prices
          are confirmed on the broker&apos;s checkout page.
        </p>
      </section>
    </main>
  );
}
