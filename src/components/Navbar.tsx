"use client";

import Link from "next/link";
import { useState } from "react";
import { ProviderStatus } from "@/lib/brokers/types";

interface NavbarProps {
  sourceMode: "live" | "demo";
  providers: ProviderStatus[];
}

export function Navbar({ sourceMode, providers }: NavbarProps) {
  const [showModal, setShowModal] = useState(false);

  const liveCount = providers.filter((p) => p.mode === "live").length;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-zinc-950 font-black text-lg shadow-lg shadow-emerald-500/20">
              T
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white">
                Tic<span className="text-emerald-400">Biz</span>
              </span>
              <span className="hidden sm:inline-block ml-2 rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-400">
                All-In Ticket Aggregator
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 cursor-pointer"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  sourceMode === "live"
                    ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                    : "bg-amber-400"
                }`}
              />
              <span>
                {sourceMode === "live"
                  ? `Live APIs (${liveCount} Active)`
                  : "Demo Mode (5 Brokers)"}
              </span>
              <span className="hidden sm:inline text-zinc-500">• API Setup</span>
            </button>
          </div>
        </div>
      </header>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Broker API &amp; Affiliate Connection Status
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Add free API keys to{" "}
                  <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-emerald-300">
                    .env.local
                  </code>{" "}
                  to switch from Demo Mode to live Ticketmaster &amp; SeatGeek
                  feeds automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 space-y-2.5">
              {providers.map((p) => (
                <div
                  key={p.broker}
                  className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        {p.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          p.mode === "live"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {p.mode === "live" ? "LIVE" : "DEMO"}
                      </span>
                      {p.affiliateConfigured && (
                        <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[11px] font-medium text-blue-300">
                          Affiliate ID Set
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-500 font-mono">
                      {p.envKeyHint}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 text-xs text-zinc-300">
              <p className="font-semibold text-zinc-200 mb-1.5">
                Quick Start (.env.local):
              </p>
              <pre className="overflow-x-auto font-mono text-[11px] text-emerald-300 leading-relaxed">
{`# Option A: Tickets.dev (All 5 brokers, seat-level + exact fees)
TICKETS_DEV_API_KEY=your_tickets_dev_key

# Option B: Free official APIs (Ticketmaster + SeatGeek)
TICKETMASTER_API_KEY=your_free_key
SEATGEEK_CLIENT_ID=your_free_client_id

# Affiliate tracking IDs (optional)
TICKETMASTER_AFFILIATE_ID=your_affiliate_id
SEATGEEK_AFFILIATE_ID=your_affiliate_id`}
              </pre>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 transition cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
