import { NextRequest, NextResponse } from "next/server";
import { getAggregatedEventById } from "@/lib/brokers/aggregator";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const mode =
    (searchParams.get("mode") as "auto" | "live" | "demo") ?? "auto";

  try {
    const result = await getAggregatedEventById(id, mode);
    if (!result.event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/events/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to load event details." },
      { status: 500 }
    );
  }
}
