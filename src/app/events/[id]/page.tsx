import { notFound } from "next/navigation";
import { EventComparisonView } from "@/components/EventComparisonView";
import { Navbar } from "@/components/Navbar";
import { getAggregatedEventById } from "@/lib/brokers/aggregator";
import { readSiteConfig } from "@/lib/siteConfig";

export const dynamic = "force-dynamic";

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ title?: string; mode?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const mode =
    sp.mode === "demo" || sp.mode === "live" ? sp.mode : "auto";

  const [{ event, sourceMode, providers }, siteConfig] = await Promise.all([
    getAggregatedEventById(id, mode, sp.title),
    Promise.resolve(readSiteConfig()),
  ]);

  if (!event) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar sourceMode={sourceMode} providers={providers} />
      <EventComparisonView event={event} customLogos={siteConfig.eventLogos} />
      <footer className="mt-16 border-t border-zinc-800/80 py-6 text-center text-xs text-zinc-500">
        <div className="mx-auto max-w-7xl px-4">
          TicBiz — Independent Sports &amp; Concert Ticket Price Aggregator.
        </div>
      </footer>
    </div>
  );
}
