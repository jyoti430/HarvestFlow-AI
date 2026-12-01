"""Request/response contract tests for the FastAPI endpoints."""

import unittest

from app.main import app
from app.api.routes import run_simulation
from app.schemas.simulation import SimulationRequest


class ApiContractTests(unittest.TestCase):
    def test_frontend_simulation_request_shape_and_minute_unit(self) -> None:
        # These camelCase property names and slider values match the frontend payload.
        request = SimulationRequest.model_validate(
            {
                "temperature": 24,
                "humidity": 62,
                "rain": 20,
                "truckDelay": 15,
                "storageAvail": 70,
                "marketDemand": 80,
            }
        )
        self.assertEqual(request.truckDelay, 15)
        self.assertIn("minutes", SimulationRequest.model_fields["truckDelay"].description)

    def test_simulation_response_contract_does_not_misname_scores_as_revenue(self) -> None:
        request = SimulationRequest.model_validate(
            {
                "temperature": 24,
                "humidity": 62,
                "rain": 20,
                "truckDelay": 15,
                "storageAvail": 70,
                "marketDemand": 80,
            }
        )
        # Invoke the actual registered route handler and serialize its response schema.
        payload = run_simulation(request).model_dump(by_alias=True)
        self.assertIn("marketOpportunityScore", payload)
        self.assertIsNone(payload["expectedRevenue"])
        self.assertIsNone(payload["revenueEstimate"])
        self.assertIsNone(payload["carbonImpact"])

    def test_openapi_exposes_the_updated_simulation_contract(self) -> None:
        schema = app.openapi()
        operation = schema["paths"]["/api/v1/simulation/run"]["post"]
        request_ref = operation["requestBody"]["content"]["application/json"]["schema"]["$ref"]
        response_ref = operation["responses"]["200"]["content"]["application/json"]["schema"]["$ref"]
        request_name = request_ref.rsplit("/", 1)[-1]
        response_name = response_ref.rsplit("/", 1)[-1]
        request_properties = schema["components"]["schemas"][request_name]["properties"]
        response_properties = schema["components"]["schemas"][response_name]["properties"]

        self.assertIn("truckDelay", request_properties)
        self.assertIn("minutes", request_properties["truckDelay"]["description"])
        self.assertIn("marketOpportunityScore", response_properties)
        self.assertIn("expectedRevenue", response_properties)
        self.assertIn("revenueEstimate", response_properties)
        self.assertIn("carbonImpact", response_properties)

\n