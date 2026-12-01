import { TrendingDown, TrendingUp, Minus, type LucideIcon } from "lucide-react";
import { SectionCard } from "@/components/common/SectionCard";
import { ProgressBar } from "@/components/common/ProgressBar";
import type { MarketSignal, Trend } from "@/types";

const trendIcon: Record<Trend, LucideIcon> = { up: TrendingUp, down: TrendingDown, flat: Minus };
const trendTone: Record<Trend, string> = {
  up: "text-primary",
  down: "text-critical",
  flat: "text-muted-foreground",
};

export function MarketCard({ items }: { items: MarketSignal[] }) {
  return (
    <SectionCard title="Market examples" subtitle="Illustrative mandi prices and demand scores — not current market quotes.">
      {items.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
          No sample market records are available.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((m) => (
            <MarketRow key={m.market} signal={m} />
          ))}
        </div>
      )}
    </SectionCard>
  );
}

function MarketRow({ signal }: { signal: MarketSignal }) {
  const Icon = trendIcon[signal.trend];
  return (
    <div className="grid grid-cols-1 gap-2 border-b pb-3 text-sm last:border-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <div className="font-medium">{signal.market}</div>
        <div className="text-xs text-muted-foreground">Example price: {signal.price} · illustrative</div>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>Example demand score: {signal.demand}</span>
        <ProgressBar value={signal.demand} tone="ai" className="w-20" />
        <Icon className={"h-4 w-4 " + trendTone[signal.trend]} aria-label={`Sample trend ${signal.trend}`} />
      </div>
    </div>
  );
}
