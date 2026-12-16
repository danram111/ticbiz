"use client";

import { useState } from "react";
import { AggregatedEvent, EventCategory } from "@/lib/brokers/types";
import { HotEventItem, SiteConfig } from "@/lib/siteConfig";
import { EventLogo } from "./EventLogo";

interface ManageSiteModalProps {
  open: boolean;
  onClose: () => void;
  siteConfig: SiteConfig;
  events: AggregatedEvent[];
  onConfigChange: (next: SiteConfig) => void;
}

export function ManageSiteModal({
  open,
  onClose,
  siteConfig,
  events,
  onConfigChange,
}: ManageSiteModalProps) {
  const [tab, setTab] = useState<"hot" | "logos">("hot");
  const [saving, setSaving] = useState(false);

  // Add Hot Event form
  const [title, setTitle] = useState("");
  const [venueName, setVenueName] = useState("");
  const [city, setCity] = useState("");
  const [dateStr, setDateStr] = useState(
    new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );
  const [category, setCategory] = useState<EventCategory>("concerts");
  const [badge, setBadge] = useState("HOT");
  const [hotLogoUrl, setHotLogoUrl] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Update Logo form
  const [selectedEventKey, setSelectedEventKey] = useState("");
  const [customLogoKey, setCustomLogoKey] = useState("");
  const [logoUrlInput, setLogoUrlInput] = useState("");

  if (!open) return null;

  async function callConfigApi(payload: Record<string, unknown>) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const updated = (await res.json()) as SiteConfig;
        onConfigChange(updated);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAddHotEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const item: HotEventItem = {
      id: `hot-${Date.now()}`,
      title: title.trim(),
      venueName: venueName.trim() || "Venue TBA",
      city: city.trim() || "US",
      dateTimeIso: new Date(`${dateStr}T20:00:00Z`).toISOString(),
      category,
      badge: badge.trim() || "HOT",
      logoUrl: hotLogoUrl.trim() || undefined,
      searchQuery: searchQuery.trim() || title.trim(),
    };
    await callConfigApi({ action: "add_hot_event", hotEvent: item });
    setTitle("");
    setVenueName("");
    setCity("");
    setHotLogoUrl("");
    setSearchQuery("");
  }

  async function handleSaveLogo(e: React.FormEvent) {
    e.preventDefault();
    const key = (selectedEventKey || customLogoKey).trim();
    if (!key || !logoUrlInput.trim()) return;
    await callConfigApi({
      action: "set_logo",
      logoKey: key,
      logoUrl: logoUrlInput.trim(),
    });
    setLogoUrlInput("");
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              Manage Homepage &amp; Event Logos
            </h2>
            <p className="text-xs text-zinc-400">
              Pin hot events to the homepage or override the logo for any event.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-zinc-800 px-6 pt-3 gap-4">
          <button
            type="button"
            onClick={() => setTab("hot")}
            className={`pb-2.5 text-sm font-semibold border-b-2 transition cursor-pointer ${
              tab === "hot"
                ? "border-emerald-400 text-emerald-300"
                : "border-transparent text-zinc-400 hover:text-white"
            }`}
          >
            Hot Events ({siteConfig.hotEvents.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("logos")}
            className={`pb-2.5 text-sm font-semibold border-b-2 transition cursor-pointer ${
              tab === "logos"
                ? "border-emerald-400 text-emerald-300"
                : "border-transparent text-zinc-400 hover:text-white"
            }`}
          >
            Event Logos ({Object.keys(siteConfig.eventLogos).length} custom)
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {tab === "hot" ? (
            <>
              {/* Current Hot Events */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
                  Featured on Homepage
                </h3>
                {siteConfig.hotEvents.length === 0 ? (
                  <p className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 text-xs text-zinc-400">
                    No hot events pinned yet. Add one below or click the ★ pin
                    button on any event card.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {siteConfig.hotEvents.map((ev, idx) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <EventLogo
                            eventId={ev.eventId ?? ev.id}
                            title={ev.title}
                            category={ev.category}
                            customLogos={siteConfig.eventLogos}
                            explicitLogoUrl={ev.logoUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">
                              {ev.title}
                            </p>
                            <p className="truncate text-xs text-zinc-400">
                              {ev.venueName} • {ev.city}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0 || saving}
                            onClick={() =>
                              callConfigApi({
                                action: "move_hot_event",
                                hotEventId: ev.id,
                                direction: "up",
                              })
                            }
                            className="rounded-md border border-zinc-800 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                            title="Move up"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={
                              idx === siteConfig.hotEvents.length - 1 || saving
                            }
                            onClick={() =>
                              callConfigApi({
                                action: "move_hot_event",
                                hotEventId: ev.id,
                                direction: "down",
                              })
                            }
                            className="rounded-md border border-zinc-800 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                            title="Move down"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              callConfigApi({
                                action: "remove_hot_event",
                                hotEventId: ev.id,
                              })
                            }
                            className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-xs text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                            title="Remove"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add Hot Event Form */}
              <form
                onSubmit={handleAddHotEvent}
                className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3"
              >
                <h3 className="text-sm font-bold text-white">
                  Add Hot Event to Homepage
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Event title (e.g. Taylor Swift: Eras Tour)"
                    className="sm:col-span-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    placeholder="Venue (e.g. Madison Square Garden)"
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City (e.g. New York)"
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
                  />
                  <input
                    type="date"
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                  />
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as EventCategory)
                    }
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                  >
                    <option value="concerts">Concerts</option>
                    <option value="sports">Sports</option>
                    <option value="comedy">Comedy</option>
                    <option value="theater">Theater</option>
                  </select>
                  <input
                    type="text"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="Badge (e.g. HOT, TRENDING)"
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search keyword when clicked (optional)"
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
                  />
                  <input
                    type="url"
                    value={hotLogoUrl}
                    onChange={(e) => setHotLogoUrl(e.target.value)}
                    placeholder="Custom logo / image URL (optional — auto-detects sports teams)"
                    className="sm:col-span-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 transition cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving..." : "+ Add to Hot Events"}
                </button>
              </form>
            </>
          ) : (
            <>
              {/* Set Logo Form */}
              <form
                onSubmit={handleSaveLogo}
                className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3"
              >
                <h3 className="text-sm font-bold text-white">
                  Update Logo for Any Event
                </h3>
                <p className="text-xs text-zinc-400">
                  NBA, NFL, NHL, and MLB team logos are auto-detected. Use this
                  to override any concert, artist, or event with your own logo
                  URL.
                </p>

                <select
                  value={selectedEventKey}
                  onChange={(e) => {
                    setSelectedEventKey(e.target.value);
                    if (e.target.value) setCustomLogoKey("");
                  }}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                >
                  <option value="">-- Pick a loaded event --</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} ({ev.city})
                    </option>
                  ))}
                  {siteConfig.hotEvents.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      [Hot] {ev.title}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={customLogoKey}
                  onChange={(e) => {
                    setCustomLogoKey(e.target.value);
                    if (e.target.value) setSelectedEventKey("");
                  }}
                  placeholder="...or enter an exact event title (lowercase) or Event ID"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
                />

                <input
                  type="url"
                  required
                  value={logoUrlInput}
                  onChange={(e) => setLogoUrlInput(e.target.value)}
                  placeholder="Paste logo image URL (https://...)"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
                />

                {logoUrlInput.trim() && (
                  <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={logoUrlInput.trim()}
                      alt="Preview"
                      className="h-12 w-12 rounded-lg object-cover border border-zinc-700"
                    />
                    <span className="text-xs text-zinc-400">Live preview</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 transition cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Event Logo"}
                </button>
              </form>

              {/* Saved Custom Logos */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                  Saved Custom Logos
                </h3>
                {Object.keys(siteConfig.eventLogos).length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No custom overrides saved yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {Object.entries(siteConfig.eventLogos).map(([key, url]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={key}
                            className="h-9 w-9 rounded-lg object-cover border border-zinc-700 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">
                              {key}
                            </p>
                            <p className="truncate text-[11px] text-zinc-500">
                              {url}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            callConfigApi({
                              action: "remove_logo",
                              logoKey: key,
                            })
                          }
                          className="rounded-md border border-zinc-800 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
