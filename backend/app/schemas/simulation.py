"""Pydantic models for deterministic scenario simulation."""

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.response import Priority


class SimulationRequest(BaseModel):
    """Scenario controls submitted by the frontend simulation lab."""

    model_config = ConfigDict(populate_by_name=True, allow_inf_nan=False)

    temperature: float = Field(..., ge=-50, le=70)
    humidity: float = Field(..., ge=0, le=100)
    rain: float = Field(..., ge=0, le=100)
    truckDelay: float = Field(..., ge=0, le=720, description="Truck delay duration in minutes.")
    storageAvail: float = Field(..., ge=0, le=100)
    marketDemand: float = Field(..., ge=0, le=100)


class SimulationResponse(BaseModel):
    """Operational recommendation calculated from a simulation scenario."""

    model_config = ConfigDict(populate_by_name=True)

    action: str
    priority: Priority
    harvest_time: str = Field(..., serialization_alias="harvestTime")
    truck: str
    storage: str
    market: str
    confidence: int = Field(..., ge=0, le=100)
    revenue: str
    spoilage: str
    carbon: str
    reasoning: str
    expected_revenue: float | None = Field(
        default=None, serialization_alias="expectedRevenue",
        description="Unavailable; retained as null for compatibility. Never carries a score.",
    )
    market_opportunity_score: int = Field(
        ..., serialization_alias="marketOpportunityScore", ge=0, le=100,
        description="Relative heuristic score; not a currency estimate.",
    )
    spoilage_risk: int = Field(..., serialization_alias="spoilageRisk", ge=0, le=100)
    revenue_estimate: float | None = Field(
        default=None, serialization_alias="revenueEstimate",
        description="Unavailable until crop pricing and a shipment valuation model exist.",
    )
    revenue_estimate_reason: str = Field(..., serialization_alias="revenueEstimateReason")
    carbon_impact: float | None = Field(
        default=None, serialization_alias="carbonImpact",
        description="Unavailable until route emissions inputs are modeled.",
    )
    carbon_estimate_reason: str = Field(..., serialization_alias="carbonEstimateReason")
