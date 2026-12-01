import { CloudRain, Droplets, Thermometer } from "lucide-react";
import { SectionCard } from "@/components/common/SectionCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { Risk, Tone, WeatherReading } from "@/types";

const riskTone: Record<Risk, Tone> = { low: "primary", moderate: "warning", high: "critical" };

export function WeatherCard({ items }: { items: WeatherReading[] }) {
  return (
    <SectionCard title="Weather by region" subtitle="Live OpenWeather forecast when available; sample values otherwise.">
      {items.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
          No weather information is available for this region.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((w) => (
            <WeatherRow key={w.region} reading={w} />
          ))}
        </div>
      )}
    </SectionCard>
  );
}

function WeatherRow({ reading }: { reading: WeatherReading }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center justify-between gap-3">
        <div className="font-medium">{reading.region}</div>
        <span className="rounded-full border px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
          {reading.source === "live" ? "Live forecast" : "Sample weather"}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Thermometer className="h-3 w-3" />
          {reading.temp}°
        </span>
        <span className="inline-flex items-center gap-1">
          <Droplets className="h-3 w-3" />
          {reading.humidity}%
        </span>
        <span className="inline-flex items-center gap-1">
          <CloudRain className="h-3 w-3" />
          {reading.rain}%
        </span>
        <span className="text-[10px] uppercase tracking-wide">Heuristic risk</span>
        <StatusBadge label={reading.risk} tone={riskTone[reading.risk]} />
      </div>
    </div>
  );
}
