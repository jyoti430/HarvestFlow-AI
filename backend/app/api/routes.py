"""HTTP routes for HarvestFlow AI."""

from fastapi import APIRouter, status

from app.core.decision_engine import generate_directive
from app.schemas.dashboard import DashboardOverviewResponse
from app.schemas.impact import ImpactOverviewResponse
from app.schemas.request import DecisionRequest
from app.schemas.response import DecisionResponse, HealthResponse, ServiceResponse
from app.schemas.simulation import SimulationRequest, SimulationResponse
from app.services.dashboard_service import DashboardService
from app.services.impact_service import ImpactService
from app.services.simulation_service import SimulationService
from app.services.weather_service import WeatherService, resolve_decision_weather

router = APIRouter()
weather_service = WeatherService()
dashboard_service = DashboardService()
impact_service = ImpactService()
simulation_service = SimulationService()


@router.get("/", response_model=ServiceResponse, tags=["System"])
def root() -> ServiceResponse:
    """Return the service identity and current status."""
    return ServiceResponse()


@router.get("/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    """Confirm that the API process is available."""
    return HealthResponse()


@router.get(
    "/api/v1/dashboard/overview",
    response_model=DashboardOverviewResponse,
    tags=["Dashboard"],
    summary="Get dashboard overview data",
)
async def get_dashboard_overview() -> DashboardOverviewResponse:
    """Return deterministic India-Singapore dashboard data for the MVP."""
    return await dashboard_service.get_overview()


@router.get(
    "/api/v1/impact/overview",
    response_model=ImpactOverviewResponse,
    tags=["Impact"],
    summary="Get impact overview data",
)
def get_impact_overview() -> ImpactOverviewResponse:
    """Return deterministic India-to-Singapore impact data for the MVP."""
    return impact_service.get_overview()


@router.post(
    "/api/v1/simulation/run",
    response_model=SimulationResponse,
    status_code=status.HTTP_200_OK,
    tags=["Simulation"],
    summary="Run an operational scenario simulation",
)
def run_simulation(scenario: SimulationRequest) -> SimulationResponse:
    """Calculate a deterministic India-to-Singapore simulation directive."""
    return simulation_service.run(scenario)


@router.post(
    "/api/v1/decision",
    response_model=DecisionResponse,
    status_code=status.HTTP_200_OK,
    tags=["Decisions"],
    summary="Generate an operational AI directive",
)
async def create_decision(request: DecisionRequest) -> DecisionResponse:
    """Use explicit weather overrides when supplied, otherwise fetch origin weather."""
    has_manual_weather = request.temperature is not None and request.humidity is not None
    weather = None if has_manual_weather else await weather_service.get_current_weather(request.origin)
    enriched_request, weather_source = resolve_decision_weather(request, weather)
    response = generate_directive(enriched_request)
    weather_note = {
        "manual": "Weather inputs were supplied manually.",
        "fallback": "Weather provider was unavailable; fallback readings (30°C and 60% humidity) were used.",
        "live": "Weather inputs came from the live Open-Meteo reading for the origin.",
    }[weather_source]
    return response.model_copy(update={"reasoning": [weather_note, *response.reasoning]})
