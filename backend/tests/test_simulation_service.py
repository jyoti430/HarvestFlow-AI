"""Tests for scenario simulation calculations and response constraints."""

import unittest

from app.schemas.simulation import SimulationRequest
from app.services.simulation_service import SimulationService


def scenario(**updates: float) -> SimulationRequest:
    values = {
        "temperature": 20,
        "humidity": 60,
        "rain": 0,
        "truckDelay": 0,
        "storageAvail": 100,
        "marketDemand": 80,
    }
    values.update(updates)
    return SimulationRequest.model_validate(values)


class SimulationServiceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.service = SimulationService()

    def test_worse_operating_conditions_raise_risk(self) -> None:
        baseline = self.service.run(scenario())
        stressed = self.service.run(scenario(
            temperature=40, humidity=95, rain=100, truckDelay=240, storageAvail=0
        ))
        self.assertGreater(stressed.spoilage_risk, baseline.spoilage_risk)
        self.assertLess(stressed.market_opportunity_score, baseline.market_opportunity_score)
        self.assertLessEqual(stressed.market_opportunity_score, 100)

    def test_market_demand_changes_destination_without_changing_risk(self) -> None:
        low = self.service.run(scenario(marketDemand=10))
        high = self.service.run(scenario(marketDemand=95))
        self.assertEqual(low.spoilage_risk, high.spoilage_risk)
        self.assertNotEqual(low.market, high.market)
        self.assertGreater(high.market_opportunity_score, low.market_opportunity_score)

    def test_capacity_is_free_space_and_missing_emissions_are_not_claimed(self) -> None:
        full = self.service.run(scenario(storageAvail=0))
        available = self.service.run(scenario(storageAvail=100))
        self.assertGreater(full.spoilage_risk, available.spoilage_risk)
        self.assertIn("Not estimated", full.carbon)
        self.assertIsNone(full.carbon_impact)
        self.assertIn("Not estimated", full.revenue)
        self.assertIsNone(full.revenue_estimate)

    def test_frontend_delay_minutes_are_scaled_as_minutes(self) -> None:
        zero = self.service.run(scenario(truckDelay=0))
        default_slider = self.service.run(scenario(truckDelay=15))
        one_hour = self.service.run(scenario(truckDelay=60))
        frontend_max = self.service.run(scenario(truckDelay=240))

        self.assertLess(zero.spoilage_risk, default_slider.spoilage_risk)
        self.assertLess(default_slider.spoilage_risk, one_hour.spoilage_risk)
        self.assertLess(one_hour.spoilage_risk, frontend_max.spoilage_risk)
        self.assertLess(frontend_max.spoilage_risk, 100)

    def test_high_risk_recommendation_does_not_delay_harvest(self) -> None:
        result = self.service.run(scenario(
            temperature=40,
            humidity=95,
            rain=100,
            truckDelay=240,
            storageAvail=0,
            marketDemand=80,
        ))
        self.assertGreaterEqual(result.spoilage_risk, 70)
        self.assertIn("Expedite harvest", result.action)
        self.assertNotIn("Delay harvest", result.action)
        self.assertIn("earliest suitable harvest window", result.harvest_time)

    def test_input_ranges_are_validated(self) -> None:
        with self.assertRaises(ValueError):
            scenario(temperature=100)
        with self.assertRaises(ValueError):
            scenario(rain=float("nan"))

    def test_response_contract_names_scores_and_unavailable_estimates_explicitly(self) -> None:
        response = self.service.run(scenario(truckDelay=15))
        payload = response.model_dump(by_alias=True)

        self.assertIn("marketOpportunityScore", payload)
        self.assertIsNone(payload["expectedRevenue"])
        self.assertNotEqual(payload["expectedRevenue"], payload["marketOpportunityScore"])
        self.assertIsNone(payload["revenueEstimate"])
        self.assertIsNone(payload["carbonImpact"])
        self.assertTrue(payload["revenueEstimateReason"])
        self.assertTrue(payload["carbonEstimateReason"])
