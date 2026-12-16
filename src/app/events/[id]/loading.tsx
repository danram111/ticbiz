export default function EventLoading() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-emerald-500/20 bg-zinc-900/70 p-8 text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-400" />
          <h2 className="mt-4 text-lg font-bold text-white">
            Fetching Live Seat Prices &amp; Exact Fees...
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Scanning Ticketmaster, SeatGeek, StubHub, Vivid Seats, and TickPick
            in real time. This takes a few seconds on first load, then caches
            for 10 minutes.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/60"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
