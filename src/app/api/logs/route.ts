import { NextResponse } from "next/server";
import { clearLogs, getRecentLogs } from "@/lib/logger";

export async function GET() {
  return NextResponse.json({
    logs: getRecentLogs(80),
  });
}

export async function DELETE() {
  clearLogs();
  return NextResponse.json({ ok: true });
}
