import { NextResponse } from "next/server";
import {
  getProviderStatuses,
  hasAnyLiveProvider,
} from "@/lib/brokers/aggregator";

export async function GET() {
  return NextResponse.json({
    liveEnabled: hasAnyLiveProvider(),
    providers: getProviderStatuses(),
  });
}
