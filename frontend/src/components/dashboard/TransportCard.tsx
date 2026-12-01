import { Truck } from "lucide-react";
import { SectionCard } from "@/components/common/SectionCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { Tone, TransportLeg, TransportStatus } from "@/types";

const statusTone: Record<TransportStatus, Tone> = {
  "in-transit": "ai",
  loading: "primary",
  delayed: "critical",
};

export function TransportCard({ items }: { items: TransportLeg[] }) {
  return (
    <SectionCard title="Transport examples" subtitle="Simulated records only — no live fleet availability or tracking.">
      {items.length === 0 ? (
        <div className="flex min-h-24 items-center justify-center gap-2 rounded-md border border-dashed px-3 py-6 text-sm text-muted-foreground">
          <Truck className="h-4 w-4" />
          <span>No sample transport records for this region.</span>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((t) => (
            <TransportRow key={t.id} leg={t} />
          ))}
        </div>
      )}
    </SectionCard>
  );
}

function TransportRow({ leg }: { leg: TransportLeg }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border p-3 text-sm sm:flex-row sm:items-center sm:gap-3">
      <div className="h-8 w-8 rounded-md bg-muted flex items-center justify-center shrink-0">
        <Truck className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium truncate">{leg.route}</div>
        <div className="text-xs text-muted-foreground truncate">
          {leg.id} · {leg.load}
        </div>
      </div>
      <div className="text-right">
        <StatusBadge label={`Sample · ${leg.status}`} tone={statusTone[leg.status]} />
        <div className="mt-0.5 text-xs text-muted-foreground">Example ETA {leg.eta}</div>
      </div>
    </div>
  );
}
