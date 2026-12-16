import { BrokerId } from "./types";

interface AffiliateConfig {
  paramName: string;
  envKey: string;
}

const AFFILIATE_CONFIG: Record<BrokerId, AffiliateConfig> = {
  ticketmaster: {
    paramName: "camefrom",
    envKey: "TICKETMASTER_AFFILIATE_ID",
  },
  seatgeek: {
    paramName: "aid",
    envKey: "SEATGEEK_AFFILIATE_ID",
  },
  stubhub: {
    paramName: "gcid",
    envKey: "STUBHUB_AFFILIATE_ID",
  },
  vividseats: {
    paramName: "wsUser",
    envKey: "VIVIDSEATS_AFFILIATE_ID",
  },
  tickpick: {
    paramName: "affiliate",
    envKey: "TICKPICK_AFFILIATE_ID",
  },
};

export function isAffiliateConfigured(broker: BrokerId): boolean {
  const envKey = AFFILIATE_CONFIG[broker].envKey;
  return Boolean(process.env[envKey]?.trim());
}

/**
 * Appends broker affiliate tracking IDs and standardized UTM parameters
 * to outbound ticket links so commissions are properly attributed.
 */
export function buildAffiliateUrl(
  broker: BrokerId,
  rawUrl: string,
  subId?: string
): string {
  try {
    const url = new URL(rawUrl);
    const config = AFFILIATE_CONFIG[broker];
    const affiliateId = process.env[config.envKey]?.trim();

    if (affiliateId) {
      url.searchParams.set(config.paramName, affiliateId);
    }

    url.searchParams.set("utm_source", "ticbiz");
    url.searchParams.set("utm_medium", "aggregator");
    if (subId) {
      url.searchParams.set("utm_campaign", subId);
    }

    return url.toString();
  } catch {
    return rawUrl;
  }
}
