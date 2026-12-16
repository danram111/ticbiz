# TicBiz — Sports & Concert Ticket Price Aggregator

TicBiz aggregates sporting event, concert, comedy, and theater ticket listings across **Ticketmaster, SeatGeek, StubHub, Vivid Seats, and TickPick** into one unified search and side-by-side all-in price comparison app.

## Features

- **Unified Event Matching Engine** ([`src/lib/brokers/matcher.ts`](src/lib/brokers/matcher.ts)): Automatically deduplicates and merges the same event across multiple brokers (normalizing event titles, venues, and dates).
- **All-In Pricing & Fee Transparency** ([`src/lib/brokers/fees.ts`](src/lib/brokers/fees.ts)): Exposes base price, estimated/exact service & order fees, and true all-in totals (including `$0` buyer fees for TickPick) with a 1-click toggle and quantity multiplier (1–6 tickets).
- **Same-Section Cross-Broker Arbitrage**: Side-by-side comparison of identical sections listed across multiple brokers so buyers immediately see which broker is cheapest after fees.
- **Affiliate Deep-Linking** ([`src/lib/brokers/affiliate.ts`](src/lib/brokers/affiliate.ts)): Automatically appends partner affiliate IDs and UTM parameters to outbound checkout links.
- **Flexible Data Sources**:
  - **Instant Demo Mode** (zero config): Realistic 5-broker inventory out of the box.
  - **Free Official APIs**: Ticketmaster Discovery API + SeatGeek Platform API.
  - **Tickets.dev Unified API** (optional paid): Single key (`TICKETS_DEV_API_KEY`) for live seat-level listings and exact fees across Ticketmaster, StubHub, SeatGeek, Vivid Seats, and TickPick.

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the dev server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

3. *(Optional)* Connect live APIs by copying `.env.example` to `.env.local` and adding your keys:
   - `TICKETS_DEV_API_KEY` — Live seat-level listings & exact fees across all 5 brokers ([tickets.dev](https://tickets.dev/))
   - `TICKETMASTER_API_KEY` — Free Ticketmaster Discovery API ([developer.ticketmaster.com](https://developer.ticketmaster.com/))
   - `SEATGEEK_CLIENT_ID` — Free SeatGeek Platform API ([seatgeek.com/account/develop](https://seatgeek.com/account/develop))
   - Affiliate IDs (`TICKETMASTER_AFFILIATE_ID`, `SEATGEEK_AFFILIATE_ID`, `STUBHUB_AFFILIATE_ID`, `VIVIDSEATS_AFFILIATE_ID`, `TICKPICK_AFFILIATE_ID`)
