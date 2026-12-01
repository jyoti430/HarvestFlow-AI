"""Deterministic scenario simulation service for the HarvestFlow MVP."""

from app.schemas.response import Priority
from app.schemas.simulation import SimulationRequest, SimulationResponse


class SimulationService:
    """Calculate heuristic risk and routing guidance from scenario controls."""

    def run(self, scenario: SimulationRequest) -> SimulationResponse:
        """Return a deterministic risk estimate and recommendations.

        Inputs are percentages except truckDelay (minutes). Storage availability means
        free capacity, not utilization. The market opportunity score is relative, not
        currency. Revenue and carbon estimates remain unavailable without baselines.
        """
        temperature_risk = self._scale(scenario.temperature, 20, 40)
        humidity_risk = self._scale(scenario.humidity, 60, 100)
        # The frontend slider sends minutes. Six hours (360 minutes) reaches max risk.
        delay_risk = self._scale(scenario.truckDelay, 0, 360)
        storage_pressure = 100 - scenario.storageAvail
        spoilage_risk = round(
            temperature_risk * 0.30
            + humidity_risk * 0.15
            + scenario.rain * 0.15
            + delay_risk * 0.25
            + storage_pressure * 0.15
        )

        confidence = self._clamp(round(70 + abs(spoilage_risk - 50) * 0.55), 70, 98)
        market_opportunity = round(scenario.marketDemand * (1 - spoilage_risk / 125))
        action, market = self._recommend_route(spoilage_risk, scenario.marketDemand)
        priority = self._priority_for_risk(spoilage_risk)
        harvest_time = "Prioritize the earliest suitable harvest window" if spoilage_risk >= 50 else "Follow the planned harvest window"
        truck = "Prioritize refrigerated transport" if spoilage_risk >= 35 else "Assign a suitable available carrier"
        storage = "Confirm partner cold-storage capacity" if scenario.storageAvail < 15 else "Use available cold storage"

        return SimulationResponse(
            action=action,
            priority=priority,
            harvest_time=harvest_time,
            truck=truck,
            storage=storage,
            market=market,
            confidence=confidence,
            revenue="Not estimated (crop prices and shipment valuation are unavailable)",
            spoilage=f"{spoilage_risk}% modeled risk",
            carbon="Not estimated (route emissions data is unavailable)",
            reasoning=(
                f"Heuristic spoilage risk {spoilage_risk}/100 combines temperature "
                f"({temperature_risk:.0f}/100), humidity ({humidity_risk:.0f}/100), "
                f"rain ({scenario.rain:.0f}/100), truck delay ({delay_risk:.0f}/100), "
                f"and storage pressure ({storage_pressure:.0f}/100) using 30/15/15/25/15 "
                "percent weights. Demand affects market choice and opportunity score. "
                "Confidence is a heuristic indicator, not a calibrated probability."
            ),
            market_opportunity_score=market_opportunity,
            spoilage_risk=spoilage_risk,
            revenue_estimate=None,
            revenue_estimate_reason="Crop prices and a shipment valuation baseline are unavailable.",
            carbon_impact=None,
            carbon_estimate_reason="Route distance, transport mode, fuel, and emissions factors are unavailable.",
        )

    @staticmethod
    def _recommend_route(risk: float, market_demand: float) -> tuple[str, str]:
        """Choose a market channel from scenario risk and relative demand."""
        if risk >= 70:
            return (
                "Expedite harvest, pre-cool at packhouse, and use the domestic contingency channel",
                "Mumbai APMC - domestic contingency channel",
            )
        if risk >= 40:
            return (
                "Split shipment, prioritize refrigerated transport, and protect the cold chain",
                "Changi Cold Logistics - refrigerated intake",
            )
        if market_demand > 75:
            return (
                "Prioritize export shipment through JNPT Port",
                "Singapore Fresh Produce Hub",
            )
        return (
            "Consolidate shipment for the next reefer export window",
            "Jurong Food Hub",
        )

    @staticmethod
    def _priority_for_risk(risk: int) -> Priority:
        """Map modeled spoilage risk to an urgency level."""
        if risk >= 80:
            return Priority.CRITICAL
        if risk >= 60:
            return Priority.HIGH
        if risk >= 35:
            return Priority.MEDIUM
        return Priority.LOW

    @staticmethod
    def _scale(value: float, low: float, high: float) -> float:
        """Map an operational input into a bounded 0-100 risk contribution."""
        return max(0, min(100, (value - low) / (high - low) * 100))

    @staticmethod
    def _clamp(value: int, minimum: int, maximum: int) -> int:
        """Constrain an integer value to a safe inclusive range."""
        return max(minimum, min(value, maximum))
