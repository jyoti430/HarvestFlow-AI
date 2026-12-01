import { Warehouse } from "lucide-react";
import { SectionCard } from "@/components/common/SectionCard";
import { ProgressBar } from "@/components/common/ProgressBar";
import { capacityTone } from "@/utils/tones";
import type { StorageFacility } from "@/types";

export function StorageCard({ items }: { items: StorageFacility[] }) {
  return (
    <SectionCard title="Storage examples" subtitle="Sample facility figures only — capacity is not verified live availability.">
      {items.length === 0 ? (
        <div className="flex min-h-24 items-center justify-center gap-2 rounded-md border border-dashed px-3 py-6 text-sm text-muted-foreground">
          <Warehouse className="h-4 w-4" />
          <span>No sample facility records for this region.</span>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((s) => (
            <StorageRow key={s.facility} facility={s} />
          ))}
        </div>
      )}
    </SectionCard>
  );
}

function StorageRow({ facility }: { facility: StorageFacility }) {
  const pct = Math.round((facility.used / facility.capacity) * 100);
  return (
    <div>
      <div className="mb-1.5 flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between">
        <span className="font-medium text-foreground">{facility.facility} · Sample</span>
        <span className="text-muted-foreground tabular-nums">
          Example figures: {facility.used} / {facility.capacity} t · {facility.temp}°C
        </span>
      </div>
      <ProgressBar value={pct} tone={capacityTone(pct)} />
    </div>
  );
}
