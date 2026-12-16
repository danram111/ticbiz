import { NextRequest, NextResponse } from "next/server";

/**
 * Detects the user's approximate city:
 * 1. On Vercel: uses free built-in geolocation headers (x-vercel-ip-city)
 * 2. Locally: falls back to ipapi.co (2.5s timeout)
 * 3. Default: "New York"
 */
export async function GET(request: NextRequest) {
  const vercelCity = request.headers.get("x-vercel-ip-city");
  const vercelRegion = request.headers.get("x-vercel-ip-country-region");

  if (vercelCity) {
    return NextResponse.json({
      city: decodeURIComponent(vercelCity),
      state: vercelRegion ? decodeURIComponent(vercelRegion) : "",
      source: "vercel",
    });
  }

  // Local dev fallback via IP geolocation
  try {
    const res = await fetch("https://ipapi.co/json/", {
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        city?: string;
        region_code?: string;
      };
      if (data.city) {
        return NextResponse.json({
          city: data.city,
          state: data.region_code ?? "",
          source: "ip",
        });
      }
    }
  } catch {
    // Fallback to default
  }

  return NextResponse.json({
    city: "New York",
    state: "NY",
    source: "default",
  });
}
