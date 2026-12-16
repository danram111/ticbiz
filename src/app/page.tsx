import { headers } from "next/headers";
import { EventExplorer } from "@/components/EventExplorer";
import { Navbar } from "@/components/Navbar";
import { searchAggregatedEvents } from "@/lib/brokers/aggregator";
import { readSiteConfig } from "@/lib/siteConfig";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const hdrs = await headers();
  const vercelCity = hdrs.get("x-vercel-ip-city");
  const detectedCity = vercelCity ? decodeURIComponent(vercelCity) : "New York";

  const [{ events, sourceMode, cities, providers }, siteConfig] =
    await Promise.all([
      searchAggregatedEvents({ city: detectedCity, sort: "soonest" }),
      Promise.resolve(readSiteConfig()),
    ]);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar sourceMode={sourceMode} providers={providers} />
      <EventExplorer
        initialEvents={events}
        initialCities={cities}
        initialSourceMode={sourceMode}
        providers={providers}
        initialSiteConfig={siteConfig}
        initialUserCity={detectedCity}
      />
      <footer className="mt-16 border-t border-zinc-800/80 py-6 text-center text-xs text-zinc-500">
        <div className="mx-auto max-w-6xl px-4">
          TicBiz — Independent Sports &amp; Concert Ticket Price Aggregator.
        </div>
      </footer>
    </div>
  );
}
