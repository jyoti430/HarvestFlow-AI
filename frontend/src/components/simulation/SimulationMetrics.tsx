import { Gauge, ShieldCheck, TrendingUp } from "lucide-react";
import { MetricTile } from "@/components/common/MetricTile";
import type { SimulationResult } from "@/types";

export function SimulationMetrics({ result }: { result: SimulationResult }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <MetricTile
        icon={TrendingUp}
        label="Market Opportunity Score"
        value={`${result.marketOpportunityScore}/100`}
        tone="primary"
      />
      <MetricTile
        icon={ShieldCheck}
        label="Spoilage Risk"
        value={`${result.spoilageRisk}%`}
        tone="critical"
      />
      <MetricTile
        icon={Gauge}
        label="Heuristic Confidence"
        value={`${result.confidence}%`}
        tone="ai"
      />
    </div>
  );
}
