"""FastAPI application entry point."""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from dotenv import load_dotenv

load_dotenv()

from app.api.auth_routes import router as auth_router
from app.api.routes import router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title="HarvestFlow AI Backend",
    version="0.1.0",
    description="MVP API for operational harvest directives.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Return a consistent and readable validation error response."""
    return JSONResponse(
        status_code=422,
        # Pydantic's full error objects include the submitted `input`, which could
        # contain a password. Return only structural validation details.
        content={
            "detail": "Invalid request data",
            "errors": [
                {key: error[key] for key in ("loc", "msg", "type") if key in error}
                for error in exc.errors()
            ],
        },
    )


app.include_router(router)
app.include_router(auth_router)
