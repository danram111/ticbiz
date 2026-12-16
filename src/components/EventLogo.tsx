"use client";

import { useState } from "react";
import { EventCategory } from "@/lib/brokers/types";
import { resolveEventLogo } from "@/lib/eventArtwork";

interface EventLogoProps {
  eventId?: string;
  title: string;
  category: EventCategory;
  customLogos?: Record<string, string>;
  explicitLogoUrl?: string;
  size?: "sm" | "md" | "lg";
}

export function EventLogo({
  eventId,
  title,
  category,
  customLogos,
  explicitLogoUrl,
  size = "md",
}: EventLogoProps) {
  const [imgError, setImgError] = useState(false);

  const resolved = resolveEventLogo({
    id: eventId,
    title,
    category,
    customLogos,
    explicitLogoUrl,
  });

  const boxClass =
    size === "sm"
      ? "h-11 w-11 rounded-xl"
      : size === "lg"
      ? "h-20 w-20 rounded-2xl"
      : "h-14 w-14 rounded-xl";

  if (resolved.type === "custom" && resolved.customUrl && !imgError) {
    return (
      <div
        className={`${boxClass} shrink-0 overflow-hidden border border-zinc-700/80 bg-zinc-900 flex items-center justify-center`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolved.customUrl}
          alt={title}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  if (resolved.type === "matchup" && resolved.teams && resolved.teams.length === 2) {
    const [t1, t2] = resolved.teams;
    const teamImgSize =
      size === "sm" ? "h-6 w-6" : size === "lg" ? "h-10 w-10" : "h-8 w-8";

    return (
      <div
        className={`${boxClass} shrink-0 relative overflow-hidden border border-zinc-700/80 flex items-center justify-center`}
        style={{
          background: `linear-gradient(135deg, ${t1.color}55 0%, #18181b 50%, ${t2.color}55 100%)`,
        }}
      >
        <div className="flex items-center -space-x-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={t1.logoUrl}
            alt={t1.abbr}
            className={`${teamImgSize} object-contain drop-shadow`}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={t2.logoUrl}
            alt={t2.abbr}
            className={`${teamImgSize} object-contain drop-shadow`}
          />
        </div>
      </div>
    );
  }

  if (resolved.type === "team" && resolved.teams?.[0]) {
    const team = resolved.teams[0];
    return (
      <div
        className={`${boxClass} shrink-0 border border-zinc-700/80 p-1.5 flex items-center justify-center`}
        style={{
          background: `linear-gradient(135deg, ${team.color}55 0%, #18181b 100%)`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={team.logoUrl}
          alt={team.abbr}
          className="h-full w-full object-contain drop-shadow"
        />
      </div>
    );
  }

  return (
    <div
      className={`${boxClass} shrink-0 border border-zinc-700/80 flex items-center justify-center font-black tracking-tight text-white`}
      style={{
        background: `linear-gradient(135deg, ${resolved.accentColor}66 0%, #18181b 100%)`,
      }}
    >
      <span className={size === "lg" ? "text-xl" : "text-sm"}>
        {resolved.monogram}
      </span>
    </div>
  );
}
