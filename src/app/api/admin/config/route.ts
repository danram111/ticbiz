import { NextRequest, NextResponse } from "next/server";
import {
  HotEventItem,
  readSiteConfig,
  writeSiteConfig,
} from "@/lib/siteConfig";

export async function GET() {
  const config = readSiteConfig();
  return NextResponse.json(config);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action:
        | "add_hot_event"
        | "remove_hot_event"
        | "move_hot_event"
        | "set_logo"
        | "remove_logo";
      hotEvent?: HotEventItem;
      hotEventId?: string;
      direction?: "up" | "down";
      logoKey?: string;
      logoUrl?: string;
    };

    const config = readSiteConfig();

    switch (body.action) {
      case "add_hot_event": {
        if (!body.hotEvent?.title?.trim()) {
          return NextResponse.json(
            { error: "Hot event title is required." },
            { status: 400 }
          );
        }
        const item: HotEventItem = {
          ...body.hotEvent,
          id:
            body.hotEvent.id ||
            `hot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: body.hotEvent.title.trim(),
          venueName: body.hotEvent.venueName?.trim() || "Venue TBA",
          city: body.hotEvent.city?.trim() || "US",
          dateTimeIso:
            body.hotEvent.dateTimeIso || new Date().toISOString(),
          category: body.hotEvent.category || "concerts",
        };
        // Avoid duplicate eventId/id
        const filtered = config.hotEvents.filter(
          (e) =>
            e.id !== item.id &&
            (!item.eventId || e.eventId !== item.eventId)
        );
        const saved = writeSiteConfig({
          ...config,
          hotEvents: [item, ...filtered],
        });
        return NextResponse.json(saved);
      }

      case "remove_hot_event": {
        if (!body.hotEventId) {
          return NextResponse.json(
            { error: "hotEventId is required." },
            { status: 400 }
          );
        }
        const saved = writeSiteConfig({
          ...config,
          hotEvents: config.hotEvents.filter((e) => e.id !== body.hotEventId),
        });
        return NextResponse.json(saved);
      }

      case "move_hot_event": {
        if (!body.hotEventId || !body.direction) {
          return NextResponse.json(
            { error: "hotEventId and direction are required." },
            { status: 400 }
          );
        }
        const list = [...config.hotEvents];
        const idx = list.findIndex((e) => e.id === body.hotEventId);
        if (idx !== -1) {
          const targetIdx = body.direction === "up" ? idx - 1 : idx + 1;
          if (targetIdx >= 0 && targetIdx < list.length) {
            const [item] = list.splice(idx, 1);
            list.splice(targetIdx, 0, item);
          }
        }
        const saved = writeSiteConfig({ ...config, hotEvents: list });
        return NextResponse.json(saved);
      }

      case "set_logo": {
        const key = body.logoKey?.trim();
        const url = body.logoUrl?.trim();
        if (!key || !url) {
          return NextResponse.json(
            { error: "logoKey and logoUrl are required." },
            { status: 400 }
          );
        }
        const nextLogos = { ...config.eventLogos, [key]: url };
        const nextHot = config.hotEvents.map((ev) =>
          ev.id === key ||
          ev.eventId === key ||
          ev.title.toLowerCase().trim() === key.toLowerCase()
            ? { ...ev, logoUrl: url }
            : ev
        );
        const saved = writeSiteConfig({
          ...config,
          eventLogos: nextLogos,
          hotEvents: nextHot,
        });
        return NextResponse.json(saved);
      }

      case "remove_logo": {
        const key = body.logoKey?.trim();
        if (!key) {
          return NextResponse.json(
            { error: "logoKey is required." },
            { status: 400 }
          );
        }
        const nextLogos = { ...config.eventLogos };
        delete nextLogos[key];
        const saved = writeSiteConfig({ ...config, eventLogos: nextLogos });
        return NextResponse.json(saved);
      }

      default:
        return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
  } catch (err) {
    console.error("POST /api/admin/config error:", err);
    return NextResponse.json(
      { error: "Failed to update site config." },
      { status: 500 }
    );
  }
}
