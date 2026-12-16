"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ProviderStatus } from "@/lib/brokers/types";
import { AppLogEntry } from "@/lib/logger";

interface NavbarProps {
  sourceMode: "live" | "demo";
  providers: ProviderStatus[];
}

export function Navbar({ sourceMode, providers }: NavbarProps) {
  const [showModal, setShowModal] = useState(false);
  const [tab, setTab] = useState<"apis" | "logs">("apis");
  const [logs, setLogs] = useState<AppLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const liveCount = providers.filter((p) => p.mode === "live").length;

  const fetchLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const res = await fetch("/api/logs");
      if (res.ok) {
        const data = (await res.json()) as { logs: AppLogEntry[] };
        setLogs(data.logs ?? []);
      }
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    if (showModal && tab === "logs") {
      fetchLogs();
    }
  }, [showModal, tab, fetchLogs]);

  async function handleClearLogs() {
    await fetch("/api/logs", { method: "DELETE" });
    setLogs([]);
  }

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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTab("logs");
                setShowModal(true);
              }}
              className="rounded-full border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 cursor-pointer"
            >
              Logs
            </button>

            <button
              type="button"
              onClick={() => {
                setTab("apis");
                setShowModal(true);
              }}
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
            className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-zinc-800 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {tab === "apis"
                    ? "Broker API & Affiliate Status"
                    : "Server Activity & Error Logs"}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {tab === "apis"
                    ? "Live provider connections loaded from environment variables."
                    : "Recent searches, live captures, 402/404s, and timeouts (also printed to Vercel Runtime Logs)."}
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

            <div className="flex gap-4 border-b border-zinc-800 px-6 pt-3">
              <button
                type="button"
                onClick={() => setTab("apis")}
                className={`border-b-2 pb-2.5 text-xs font-semibold transition cursor-pointer ${
                  tab === "apis"
                    ? "border-emerald-400 text-emerald-300"
                    : "border-transparent text-zinc-400 hover:text-white"
                }`}
              >
                API Status
              </button>
              <button
                type="button"
                onClick={() => setTab("logs")}
                className={`border-b-2 pb-2.5 text-xs font-semibold transition cursor-pointer ${
                  tab === "logs"
                    ? "border-emerald-400 text-emerald-300"
                    : "border-transparent text-zinc-400 hover:text-white"
                }`}
              >
                Live Logs ({logs.length})
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {tab === "apis" ? (
                <>
                  <div className="space-y-2.5">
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
                      Environment Variables (.env.local / Vercel):
                    </p>
                    <pre className="overflow-x-auto font-mono text-[11px] text-emerald-300 leading-relaxed">
{`# Option A: Tickets.dev (All 5 brokers, seat-level + exact fees)
TICKETS_DEV_API_KEY=your_tickets_dev_key

# Option B: Free official APIs (Ticketmaster + SeatGeek)
TICKETMASTER_API_KEY=your_free_key
SEATGEEK_CLIENT_ID=your_free_client_id

# Affiliate tracking IDs (optional)
TICKETMASTER_AFFILIATE_ID=your_affiliate_id
SEATGEEK_AFFILIATE_ID=your_affiliate_id
TICKPICK_AFFILIATE_ID=your_affiliate_id`}
                    </pre>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-zinc-400">
                      Endpoint:{" "}
                      <code className="text-emerald-300">/api/logs</code>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={fetchLogs}
                        className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                      >
                        {loadingLogs ? "Refreshing..." : "Refresh"}
                      </button>
                      <button
                        type="button"
                        onClick={handleClearLogs}
                        className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1 text-xs font-medium text-zinc-400 hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {logs.length === 0 ? (
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-8 text-center text-xs text-zinc-500">
                      No logs recorded yet. Search for an event or open an event
                      page to see live traces here.
                    </div>
                  ) : (
                    <div className="space-y-2 font-mono text-[11px]">
                      {logs.map((entry) => (
                        <div
                          key={entry.id}
                          className={`rounded-xl border p-3 ${
                            entry.level === "error"
                              ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                              : entry.level === "warn"
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                              : "border-zinc-800 bg-zinc-950/70 text-zinc-300"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold uppercase">
                              [{entry.level}] {entry.scope}
                            </span>
                            <span className="text-[10px] opacity-70">
                              {new Date(entry.timestamp).toLocaleTimeString()}
                            </span>
                          </div>
                          <p className="mt-1">{entry.message}</p>
                          {entry.meta && (
                            <pre className="mt-1.5 overflow-x-auto rounded bg-black/30 p-2 text-[10px] opacity-85">
                              {JSON.stringify(entry.meta, null, 2)}
                            </pre>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
