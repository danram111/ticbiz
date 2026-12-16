import { BROKERS } from "@/lib/brokers/fees";
import { BrokerId } from "@/lib/brokers/types";

interface BrokerBadgeProps {
  broker: BrokerId;
  compact?: boolean;
  className?: string;
}

export function BrokerBadge({
  broker,
  compact = false,
  className = "",
}: BrokerBadgeProps) {
  const meta = BROKERS[broker];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold tracking-tight ${meta.badgeColor} ${className}`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: meta.accentHex }}
      />
      {compact ? meta.shortName : meta.name}
    </span>
  );
}
