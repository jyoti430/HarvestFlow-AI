import { PageHeader } from "@/components/common/PageHeader";
import { SectionSkeleton } from "@/components/common/SectionSkeleton";
import { WeatherCard } from "@/components/dashboard/WeatherCard";
import { StorageCard } from "@/components/dashboard/StorageCard";
import { TransportCard } from "@/components/dashboard/TransportCard";
import { MarketCard } from "@/components/dashboard/MarketCard";
import { DirectivesFeed } from "@/components/dashboard/DirectivesFeed";
import { SupplyHealthChart } from "@/components/dashboard/SupplyHealthChart";
import { BackendErrorCard } from "@/components/common/BackendErrorCard";
import { useDashboardOverview } from "@/hooks/useHarvestFlow";
import { useRegion } from "@/contexts/RegionContext";
import { filterDirectives, filterStorage, filterTransport, filterWeather } from "@/utils/regionFilters";
import { supplyHealthByRegion } from "@/data";

export function Dashboard() {
  const { data, isLoading, isError, refetch } = useDashboardOverview();
  const { selectedRegion } = useRegion();
  const title = selectedRegion === "All Regions" ? "Planning dashboard" : `${selectedRegion} dashboard`;

  return (
    <div className="space-y-8">
      <PageHeader
        title={title}
        subtitle="Review weather information and planning examples for harvested produce."
      />

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError || !data ? (
        <BackendErrorCard onRetry={() => void refetch()} />
      ) : (
        <>
          <aside role="note" className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm leading-6">
            <strong>Sample information:</strong> weather is marked by source. Market prices, storage figures,
            transport records, recommendations and the weekly chart are examples; they are not verified live
            availability, tracking or measured outcomes.
          </aside>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <WeatherCard items={filterWeather(data.weather, selectedRegion)} />
            <StorageCard items={filterStorage(data.storage, selectedRegion)} />
            <TransportCard items={filterTransport(data.transport, selectedRegion)} />
            <MarketCard items={data.markets} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <DirectivesFeed items={filterDirectives(data.directives, selectedRegion)} />
            </div>
            <SupplyHealthChart data={supplyHealthByRegion[selectedRegion]} />
          </div>
        </>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <SectionSkeleton key={i} />
        ))}
      </div>
    </>
  );
}
