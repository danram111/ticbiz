"use client";

import { useEffect, useState } from "react";

const BROKER_STEPS = [
  { name: "Ticketmaster", color: "#3b82f6", label: "Checking primary & verified resale..." },
  { name: "SeatGeek", color: "#10b981", label: "Pulling SeatGeek deals & venue SVG..." },
  { name: "StubHub", color: "#a855f7", label: "Scanning StubHub listings & fees..." },
  { name: "Vivid Seats", color: "#f43f5e", label: "Comparing Vivid Seats all-in totals..." },
  { name: "TickPick", color: "#f59e0b", label: "Fetching TickPick $0-fee listings..." },
];

export function EventLoadingAnimation() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [progress, setProgress] = useState(14);

  useEffect(() => {
    const stepTimer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % BROKER_STEPS.length);
    }, 1600);

    const progressTimer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 92) return 92;
        const step = prev < 50 ? 6 : prev < 75 ? 3 : 1;
        return Math.min(92, prev + step);
      });
    }, 450);

    return () => {
      clearInterval(stepTimer);
      clearInterval(progressTimer);
    };
  }, []);

  const currentStep = BROKER_STEPS[activeIndex];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Top Animated Progress Bar */}
      <div className="fixed inset-x-0 top-0 z-50 h-1 bg-zinc-900">
        <div
          className="h-full bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-500 transition-all duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Animated Live Broker Scanner Card */}
        <div className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-zinc-900 via-zinc-950 to-emerald-950/20 p-6 sm:p-10 shadow-2xl">
          <div className="flex flex-col items-center text-center">
            {/* Dual Ring Radar Spinner */}
            <div className="relative flex h-16 w-16 items-center justify-center">
              <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/20" />
              <span className="h-14 w-14 animate-spin rounded-full border-2 border-zinc-800 border-t-emerald-400 border-r-teal-300" />
              <span className="absolute text-sm font-black text-emerald-400">
                T
              </span>
            </div>

            <h2 className="mt-5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Comparing Live Tickets Across Every Broker
            </h2>

            <p className="mt-2 h-5 text-sm font-medium text-emerald-300 transition-opacity duration-300">
              {currentStep.label}
            </p>

            {/* Progress Bar */}
            <div className="mt-5 w-full max-w-md overflow-hidden rounded-full bg-zinc-800/80 h-2">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>

            {/* Broker Status Pills */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {BROKER_STEPS.map((broker, idx) => {
                const isScanning = idx === activeIndex;
                const isDone = idx < activeIndex && progress > 45;

                return (
                  <div
                    key={broker.name}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-300 ${
                      isScanning
                        ? "border-emerald-400/60 bg-emerald-500/15 text-white scale-105 shadow-md shadow-emerald-500/10"
                        : isDone
                        ? "border-zinc-700 bg-zinc-900 text-zinc-200"
                        : "border-zinc-800/80 bg-zinc-950/70 text-zinc-500"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isScanning ? "animate-pulse" : ""
                      }`}
                      style={{ backgroundColor: broker.color }}
                    />
                    <span>{broker.name}</span>
                    {isScanning && (
                      <span className="text-[10px] text-emerald-300">
                        Scanning…
                      </span>
                    )}
                    {isDone && (
                      <span className="text-[10px] text-emerald-400">✓</span>
                    )}
                  </div>
                );
              })}
            </div>

            <p className="mt-4 text-xs text-zinc-500">
              First live scan takes a few seconds — results are cached for 10
              minutes for instant reloads.
            </p>
          </div>
        </div>

        {/* Skeleton: 5 Broker Summary Cards */}
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4 space-y-3 animate-pulse"
            >
              <div className="h-5 w-24 rounded-md bg-zinc-800" />
              <div className="h-8 w-20 rounded-md bg-zinc-800" />
              <div className="h-3 w-32 rounded bg-zinc-800/70" />
              <div className="h-9 w-full rounded-xl bg-zinc-800/80 mt-4" />
            </div>
          ))}
        </div>

        {/* Skeleton: Venue Map + Section Directory */}
        <div className="mt-8 grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 h-80 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 animate-pulse" />
          <div className="lg:col-span-5 h-80 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4 space-y-3 animate-pulse">
            <div className="h-5 w-44 rounded bg-zinc-800" />
            <div className="h-8 w-full rounded-lg bg-zinc-800/70" />
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-12 w-full rounded-xl bg-zinc-800/60"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
