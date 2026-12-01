"""Unit tests for decision scoring and weather integration behavior."""

from datetime import date
import unittest

from pydantic import ValidationError

from app.schemas.request import DecisionRequest, MarketDemand
from app.services.weather_service import WeatherData, resolve_decision_weather
from app.core.decision_engine import generate_directive


def sample_request(**updates: object) -> DecisionRequest:
    values: dict[str, object] = {
        "crop": "Tomato",
        "quantity": 10,
        "unit": "tons",
        "origin": "Nashik",
        "target_market": "Singapore Fresh Produce Hub",
        "harvest_date": date.today(),
        "temperature": 30,
        "humidity": 60,
        "storage_available": True,
        "storage_utilization": 50,
        "distance_to_storage_km": 10,
        "truck_delay_hours": 0,
        "travel_distance_km": 500,
        "cold_transport_available": True,
        "export_priority": False,
        "market_demand": MarketDemand.HIGH,
    }
    values.update(updates)
    return DecisionRequest.model_validate(values)


class DecisionEngineTests(unittest.TestCase):
    def test_storage_and_transport_inputs_change_scores(self) -> None:
        baseline = generate_directive(sample_request())
        constrained = generate_directive(
            sample_request(
                storage_available=False,
                storage_utilization=100,
                truck_delay_hours=5,
                cold_transport_available=False,
            )
        )
        self.assertGreater(constrained.overall_score, baseline.overall_score)
        self.assertGreater(constrained.scores.storage, baseline.scores.storage)
        self.assertGreater(constrained.scores.transport, baseline.scores.transport)

    def test_storage_preference_and_harvest_date_reach_recommendation(self) -> None:
        directive = generate_directive(sample_request(
            storage_preference="Pune Reefer Yard",
            harvest_date=date(2027, 1, 12),
        ))
        self.assertEqual(directive.storage, "Use requested storage: Pune Reefer Yard")
        self.assertIn("2027-01-12", directive.harvest_time)

    def test_manual_weather_inputs_are_not_overwritten_by_provider(self) -> None:
        request = sample_request(temperature=42, humidity=92)
        enriched, source = resolve_decision_weather(
            request, WeatherData(temperature=25, humidity=55, weather_code=0)
        )
        self.assertEqual(source, "manual")
        self.assertEqual(enriched.temperature, 42)
        self.assertEqual(enriched.humidity, 92)

    def test_weather_fallback_provenance_is_preserved(self) -> None:
        request = sample_request(temperature=None, humidity=None)
        enriched, source = resolve_decision_weather(
            request, WeatherData(temperature=30, humidity=60, weather_code=0, is_fallback=True)
        )
        self.assertEqual(source, "fallback")
        self.assertEqual(enriched.temperature, 30)
        self.assertEqual(enriched.humidity, 60)

    def test_invalid_quantity_is_rejected(self) -> None:
        with self.assertRaises(ValidationError):
            sample_request(quantity=0)

    def test_non_finite_weather_values_are_rejected(self) -> None:
        with self.assertRaises(ValidationError):
            sample_request(temperature=float("nan"))

    def test_unavailable_impact_estimates_are_null_not_zero(self) -> None:
        directive = generate_directive(sample_request())
        self.assertIsNone(directive.estimated_revenue_gain)
        self.assertIsNone(directive.estimated_spoilage_reduction)
        self.assertIsNone(directive.estimated_carbon_reduction)
