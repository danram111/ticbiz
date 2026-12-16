export interface CityHub {
  city: string;
  state: string;
  /** Major arenas/venues used to pull real flagship sports & concerts in this city */
  venueQueries: string[];
}

export const MAJOR_CITY_HUBS: CityHub[] = [
  {
    city: "New York",
    state: "NY",
    venueQueries: ["Madison Square Garden", "Barclays Center"],
  },
  {
    city: "Los Angeles",
    state: "CA",
    venueQueries: ["Crypto.com Arena", "Kia Forum"],
  },
  {
    city: "Chicago",
    state: "IL",
    venueQueries: ["United Center"],
  },
  {
    city: "Boston",
    state: "MA",
    venueQueries: ["TD Garden"],
  },
  {
    city: "Miami",
    state: "FL",
    venueQueries: ["Kaseya Center"],
  },
  {
    city: "Dallas",
    state: "TX",
    venueQueries: ["American Airlines Center"],
  },
  {
    city: "Houston",
    state: "TX",
    venueQueries: ["Toyota Center"],
  },
  {
    city: "Atlanta",
    state: "GA",
    venueQueries: ["State Farm Arena"],
  },
  {
    city: "Philadelphia",
    state: "PA",
    venueQueries: ["Wells Fargo Center"],
  },
  {
    city: "San Francisco",
    state: "CA",
    venueQueries: ["Chase Center"],
  },
  {
    city: "Washington",
    state: "DC",
    venueQueries: ["Capital One Arena"],
  },
  {
    city: "Las Vegas",
    state: "NV",
    venueQueries: ["T-Mobile Arena", "Sphere"],
  },
  {
    city: "Seattle",
    state: "WA",
    venueQueries: ["Climate Pledge Arena"],
  },
  {
    city: "Denver",
    state: "CO",
    venueQueries: ["Ball Arena"],
  },
  {
    city: "Austin",
    state: "TX",
    venueQueries: ["Moody Center"],
  },
  {
    city: "Toronto",
    state: "ON",
    venueQueries: ["Scotiabank Arena"],
  },
];

export function getVenueQueriesForCity(city?: string): string[] {
  if (!city || city === "all") {
    return ["Madison Square Garden", "Crypto.com Arena"];
  }
  const lower = city.trim().toLowerCase();
  const match = MAJOR_CITY_HUBS.find(
    (h) =>
      h.city.toLowerCase() === lower ||
      lower.includes(h.city.toLowerCase()) ||
      (lower === "brooklyn" && h.city === "New York") ||
      (lower === "manhattan" && h.city === "New York") ||
      (lower === "inglewood" && h.city === "Los Angeles")
  );
  if (match) return match.venueQueries;
  // For any other city (Nashville, Phoenix, Detroit, etc.), search directly by city name
  return [city.trim()];
}
