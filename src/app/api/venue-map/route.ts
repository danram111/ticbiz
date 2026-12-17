import { NextRequest, NextResponse } from "next/server";

const ALLOWED_HOSTS = new Set(["storage.tickets.dev"]);

/**
 * Proxies hosted SVG venue maps from storage.tickets.dev so they render
 * reliably inside the browser without CORS or hotlink issues.
 */
export async function GET(request: NextRequest) {
  const target = request.nextUrl.searchParams.get("url");
  if (!target) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  try {
    const parsed = new URL(target);
    if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {
      return NextResponse.json({ error: "Disallowed map host" }, { status: 403 });
    }

    const upstream = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(10000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Upstream map failed: ${upstream.status}` },
        { status: 502 }
      );
    }

    let svgText = await upstream.text();

    // Strip any script tags or inline event handlers for safe inline DOM rendering
    svgText = svgText
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");

    // SeatGeek / tickets.dev SVGs often omit width & height on the root <svg>,
    // which causes <img class="w-auto"> to collapse to 0x0 in Chrome/Edge/Safari.
    // Inject explicit width/height from viewBox when missing.
    svgText = svgText.replace(/<svg\b([^>]*)>/i, (fullMatch, attrs: string) => {
      const hasWidth = /\bwidth\s*=/i.test(attrs);
      const hasHeight = /\bheight\s*=/i.test(attrs);
      if (hasWidth && hasHeight) return fullMatch;

      const vbMatch = attrs.match(/viewBox\s*=\s*["']([^"']+)["']/i);
      let w = "1000";
      let h = "800";
      if (vbMatch) {
        const parts = vbMatch[1].trim().split(/[\s,]+/);
        if (parts.length === 4 && Number(parts[2]) > 0 && Number(parts[3]) > 0) {
          w = parts[2];
          h = parts[3];
        }
      }
      const addW = hasWidth ? "" : ` width="${w}"`;
      const addH = hasHeight ? "" : ` height="${h}"`;
      return `<svg${attrs}${addW}${addH}>`;
    });

    return new NextResponse(svgText, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (err) {
    console.error("Venue map proxy error:", err);
    return NextResponse.json(
      { error: "Failed to load venue map" },
      { status: 502 }
    );
  }
}
