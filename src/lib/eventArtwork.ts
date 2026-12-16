import { EventCategory } from "./brokers/types";

export interface TeamBrand {
  abbr: string;
  name: string;
  league: "nba" | "nfl" | "nhl" | "mlb";
  color: string;
  logoUrl: string;
}

function espnLogo(league: "nba" | "nfl" | "nhl" | "mlb", code: string): string {
  return `https://a.espncdn.com/i/teamlogos/${league}/500/${code}.png`;
}

const TEAM_BRANDS: TeamBrand[] = [
  // NBA
  { abbr: "LAL", name: "lakers", league: "nba", color: "#552583", logoUrl: espnLogo("nba", "lal") },
  { abbr: "BOS", name: "celtics", league: "nba", color: "#007A33", logoUrl: espnLogo("nba", "bos") },
  { abbr: "NYK", name: "knicks", league: "nba", color: "#F58426", logoUrl: espnLogo("nba", "ny") },
  { abbr: "MIA", name: "heat", league: "nba", color: "#98002E", logoUrl: espnLogo("nba", "mia") },
  { abbr: "GSW", name: "warriors", league: "nba", color: "#1D428A", logoUrl: espnLogo("nba", "gs") },
  { abbr: "CHI", name: "bulls", league: "nba", color: "#CE1141", logoUrl: espnLogo("nba", "chi") },
  { abbr: "DAL", name: "mavericks", league: "nba", color: "#00538C", logoUrl: espnLogo("nba", "dal") },
  { abbr: "PHX", name: "suns", league: "nba", color: "#1D1160", logoUrl: espnLogo("nba", "phx") },
  { abbr: "MIL", name: "bucks", league: "nba", color: "#00471B", logoUrl: espnLogo("nba", "mil") },
  { abbr: "PHI", name: "76ers", league: "nba", color: "#006BB6", logoUrl: espnLogo("nba", "phi") },
  { abbr: "DEN", name: "nuggets", league: "nba", color: "#0E2240", logoUrl: espnLogo("nba", "den") },
  { abbr: "LAC", name: "clippers", league: "nba", color: "#C8102E", logoUrl: espnLogo("nba", "lac") },
  { abbr: "BKN", name: "nets", league: "nba", color: "#27272a", logoUrl: espnLogo("nba", "bkn") },
  { abbr: "UTA", name: "jazz", league: "nba", color: "#002B5C", logoUrl: espnLogo("nba", "utah") },
  { abbr: "NOP", name: "pelicans", league: "nba", color: "#0C2340", logoUrl: espnLogo("nba", "no") },
  { abbr: "HOU", name: "rockets", league: "nba", color: "#CE1141", logoUrl: espnLogo("nba", "hou") },
  { abbr: "SAS", name: "spurs", league: "nba", color: "#3f3f46", logoUrl: espnLogo("nba", "sa") },
  { abbr: "MIN", name: "timberwolves", league: "nba", color: "#0C2340", logoUrl: espnLogo("nba", "min") },
  { abbr: "OKC", name: "thunder", league: "nba", color: "#007AC1", logoUrl: espnLogo("nba", "okc") },
  { abbr: "CLE", name: "cavaliers", league: "nba", color: "#860038", logoUrl: espnLogo("nba", "cle") },
  { abbr: "ATL", name: "hawks", league: "nba", color: "#E03A3E", logoUrl: espnLogo("nba", "atl") },
  { abbr: "TOR", name: "raptors", league: "nba", color: "#CE1141", logoUrl: espnLogo("nba", "tor") },
  { abbr: "ORL", name: "magic", league: "nba", color: "#0077C0", logoUrl: espnLogo("nba", "orl") },
  { abbr: "SAC", name: "kings", league: "nba", color: "#5A2D81", logoUrl: espnLogo("nba", "sac") },
  // NFL
  { abbr: "KC", name: "chiefs", league: "nfl", color: "#E31837", logoUrl: espnLogo("nfl", "kc") },
  { abbr: "BUF", name: "bills", league: "nfl", color: "#00338D", logoUrl: espnLogo("nfl", "buf") },
  { abbr: "DAL", name: "cowboys", league: "nfl", color: "#041E42", logoUrl: espnLogo("nfl", "dal") },
  { abbr: "PHI", name: "eagles", league: "nfl", color: "#004C54", logoUrl: espnLogo("nfl", "phi") },
  { abbr: "SF", name: "49ers", league: "nfl", color: "#AA0000", logoUrl: espnLogo("nfl", "sf") },
  { abbr: "BAL", name: "ravens", league: "nfl", color: "#241773", logoUrl: espnLogo("nfl", "bal") },
  { abbr: "DET", name: "lions", league: "nfl", color: "#0076B6", logoUrl: espnLogo("nfl", "det") },
  { abbr: "GB", name: "packers", league: "nfl", color: "#203731", logoUrl: espnLogo("nfl", "gb") },
  { abbr: "NYG", name: "giants", league: "nfl", color: "#0B2265", logoUrl: espnLogo("nfl", "nyg") },
  { abbr: "NYJ", name: "jets", league: "nfl", color: "#125740", logoUrl: espnLogo("nfl", "nyj") },
  { abbr: "LAR", name: "rams", league: "nfl", color: "#003594", logoUrl: espnLogo("nfl", "lar") },
  { abbr: "MIA", name: "dolphins", league: "nfl", color: "#008E97", logoUrl: espnLogo("nfl", "mia") },
  { abbr: "NE", name: "patriots", league: "nfl", color: "#002244", logoUrl: espnLogo("nfl", "ne") },
  // NHL
  { abbr: "BOS", name: "bruins", league: "nhl", color: "#FFB81C", logoUrl: espnLogo("nhl", "bos") },
  { abbr: "TOR", name: "maple leafs", league: "nhl", color: "#00205B", logoUrl: espnLogo("nhl", "tor") },
  { abbr: "NYR", name: "rangers", league: "nhl", color: "#0038A8", logoUrl: espnLogo("nhl", "nyr") },
  { abbr: "CHI", name: "blackhawks", league: "nhl", color: "#CF0A2C", logoUrl: espnLogo("nhl", "chi") },
  { abbr: "LAK", name: "la kings", league: "nhl", color: "#27272a", logoUrl: espnLogo("nhl", "la") },
  // MLB
  { abbr: "NYY", name: "yankees", league: "mlb", color: "#0C2340", logoUrl: espnLogo("mlb", "nyy") },
  { abbr: "LAD", name: "dodgers", league: "mlb", color: "#005A9C", logoUrl: espnLogo("mlb", "lad") },
  { abbr: "BOS", name: "red sox", league: "mlb", color: "#BD3039", logoUrl: espnLogo("mlb", "bos") },
  { abbr: "CHC", name: "cubs", league: "mlb", color: "#0E3386", logoUrl: espnLogo("mlb", "chc") },
  { abbr: "NYM", name: "mets", league: "mlb", color: "#002D72", logoUrl: espnLogo("mlb", "nym") },
];

export interface ResolvedEventLogo {
  type: "custom" | "matchup" | "team" | "monogram";
  customUrl?: string;
  teams?: TeamBrand[];
  accentColor: string;
  monogram: string;
}

const CATEGORY_COLORS: Record<EventCategory, string> = {
  concerts: "#10b981",
  sports: "#3b82f6",
  comedy: "#f59e0b",
  theater: "#a855f7",
};

export function resolveEventLogo(params: {
  id?: string;
  title: string;
  category: EventCategory;
  customLogos?: Record<string, string>;
  explicitLogoUrl?: string;
}): ResolvedEventLogo {
  const { id, title, category, customLogos, explicitLogoUrl } = params;

  const override =
    explicitLogoUrl?.trim() ||
    (id && customLogos?.[id]?.trim()) ||
    customLogos?.[title.toLowerCase().trim()]?.trim();

  if (override) {
    return {
      type: "custom",
      customUrl: override,
      accentColor: CATEGORY_COLORS[category] ?? "#10b981",
      monogram: title.slice(0, 2).toUpperCase(),
    };
  }

  const lowerTitle = title.toLowerCase();
  const matchedTeams = TEAM_BRANDS.filter((team) =>
    lowerTitle.includes(team.name)
  ).slice(0, 2);

  if (matchedTeams.length === 2) {
    return {
      type: "matchup",
      teams: matchedTeams,
      accentColor: matchedTeams[0].color,
      monogram: `${matchedTeams[0].abbr}/${matchedTeams[1].abbr}`,
    };
  }

  if (matchedTeams.length === 1) {
    return {
      type: "team",
      teams: matchedTeams,
      accentColor: matchedTeams[0].color,
      monogram: matchedTeams[0].abbr,
    };
  }

  const words = title
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const monogram =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : title.slice(0, 2).toUpperCase();

  return {
    type: "monogram",
    accentColor: CATEGORY_COLORS[category] ?? "#10b981",
    monogram,
  };
}
