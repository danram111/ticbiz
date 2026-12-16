import { NextRequest, NextResponse } from "next/server";
import { searchAggregatedEvents } from "@/lib/brokers/aggregator";
import { BrokerId, EventCategory, SearchQueryParams } from "@/lib/brokers/types";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const params: SearchQueryParams = {
    q: searchParams.get("q") ?? undefined,
    category: (searchParams.get("category") as EventCategory | "all") ?? "all",
    city: searchParams.get("city") ?? "all",
    broker: (searchParams.get("broker") as BrokerId | "all") ?? "all",
    sort:
      (searchParams.get("sort") as SearchQueryParams["sort"]) ?? "soonest",
    mode:
      (searchParams.get("mode") as SearchQueryParams["mode"]) ?? "auto",
  };

  try {
    const result = await searchAggregatedEvents(params);
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/events error:", error);
    return NextResponse.json(
      { error: "Failed to aggregate ticket listings." },
      { status: 500 }
    );
  }
}
