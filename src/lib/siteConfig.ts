import fs from "node:fs";
import path from "node:path";
import { EventCategory } from "./brokers/types";

export interface HotEventItem {
  id: string;
  eventId?: string; // Links directly to /events/[eventId] if present
  title: string;
  subtitle?: string;
  venueName: string;
  city: string;
  state?: string;
  dateTimeIso: string;
  category: EventCategory;
  logoUrl?: string;
  badge?: string; // e.g. "HOT", "SELLING FAST", "PLAYOFFS"
  searchQuery?: string; // If no eventId, clicking searches this term
}

export interface SiteConfig {
  hotEvents: HotEventItem[];
  /** Custom logo/artwork overrides keyed by eventId OR lowercase event title */
  eventLogos: Record<string, string>;
  updatedAt: string;
}

const DATA_DIR = path.join(process.cwd(), "data");
const CONFIG_PATH = path.join(DATA_DIR, "site-config.json");

const DEFAULT_CONFIG: SiteConfig = {
  hotEvents: [
    {
      id: "hot-lakers-vs-celtics",
      title: "Los Angeles Lakers vs. Boston Celtics",
      subtitle: "NBA Rivalry Matchup",
      venueName: "Crypto.com Arena",
      city: "Los Angeles",
      state: "CA",
      dateTimeIso: new Date(Date.now() + 6 * 86400_000).toISOString(),
      category: "sports",
      badge: "HOT",
      searchQuery: "Lakers",
    },
    {
      id: "hot-the-weeknd",
      title: "The Weeknd: After Hours Til Dawn Tour",
      subtitle: "World Stadium Tour",
      venueName: "Madison Square Garden",
      city: "New York",
      state: "NY",
      dateTimeIso: new Date(Date.now() + 11 * 86400_000).toISOString(),
      category: "concerts",
      badge: "TRENDING",
      searchQuery: "The Weeknd",
    },
    {
      id: "hot-knicks-heat",
      title: "New York Knicks vs. Miami Heat",
      subtitle: "Eastern Conference Clash",
      venueName: "Madison Square Garden",
      city: "New York",
      state: "NY",
      dateTimeIso: new Date(Date.now() + 4 * 86400_000).toISOString(),
      category: "sports",
      badge: "SELLING FAST",
      searchQuery: "Knicks",
    },
    {
      id: "hot-chiefs-bills",
      title: "Kansas City Chiefs vs. Buffalo Bills",
      subtitle: "Prime Time NFL",
      venueName: "Arrowhead Stadium",
      city: "Kansas City",
      state: "MO",
      dateTimeIso: new Date(Date.now() + 9 * 86400_000).toISOString(),
      category: "sports",
      badge: "HOT",
      searchQuery: "Chiefs",
    },
  ],
  eventLogos: {},
  updatedAt: new Date().toISOString(),
};

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readSiteConfig(): SiteConfig {
  try {
    ensureDataDir();
    if (!fs.existsSync(CONFIG_PATH)) {
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(DEFAULT_CONFIG, null, 2), "utf8");
      return DEFAULT_CONFIG;
    }
    const raw = fs.readFileSync(CONFIG_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<SiteConfig>;
    return {
      hotEvents: Array.isArray(parsed.hotEvents)
        ? parsed.hotEvents
        : DEFAULT_CONFIG.hotEvents,
      eventLogos:
        parsed.eventLogos && typeof parsed.eventLogos === "object"
          ? parsed.eventLogos
          : {},
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    };
  } catch (err) {
    console.error("Failed to read site-config.json:", err);
    return DEFAULT_CONFIG;
  }
}

export function writeSiteConfig(config: SiteConfig): SiteConfig {
  ensureDataDir();
  const next: SiteConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2), "utf8");
  return next;
}
