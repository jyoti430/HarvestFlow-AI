"""Farmer registration, login, refresh, logout, and identity endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, require_csrf
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import create_csrf_token
from app.models import User
from app.schemas.auth import CsrfResponse, LoginRequest, RegisterRequest, UserResponse
from app.services.auth_service import (
    DuplicateEmail,
    InvalidCredentials,
    authenticate_user,
    create_login_session,
    register_user,
    revoke_refresh_session,
    rotate_refresh_session,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


def _cookie_options() -> dict:
    settings = get_settings()
    return {
        "secure": settings.effective_cookie_secure,
        "samesite": settings.effective_cookie_samesite,
        "path": "/",
    }


def _set_auth_cookies(response: Response, access: str, refresh: str) -> None:
    settings = get_settings()
    options = _cookie_options()
    response.set_cookie(
        "access_token", access, httponly=True, max_age=settings.access_token_minutes * 60, **options
    )
    response.set_cookie(
        "refresh_token", refresh, httponly=True, max_age=settings.refresh_token_days * 86400, **options
    )


def _clear_auth_cookies(response: Response) -> None:
    options = _cookie_options()
    response.delete_cookie("access_token", **options)
    response.delete_cookie("refresh_token", **options)


@router.get("/csrf", response_model=CsrfResponse)
def csrf_token(response: Response) -> CsrfResponse:
    """Issue a short-lived double-submit CSRF value before browser mutations."""
    token = create_csrf_token()
    response.set_cookie("csrf_token", token, httponly=False, max_age=3600, **_cookie_options())
    return CsrfResponse(csrf_token=token)


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    response: Response,
    _csrf: None = Depends(require_csrf),
    db: Session = Depends(get_db),
) -> User:
    try:
        user = register_user(db, payload.full_name, str(payload.email), payload.password)
    except DuplicateEmail:
        raise HTTPException(status_code=409, detail="An account with this email already exists") from None
    access, refresh = create_login_session(db, user)
    _set_auth_cookies(response, access, refresh)
    return user


@router.post("/login", response_model=UserResponse)
def login(
    payload: LoginRequest,
    response: Response,
    _csrf: None = Depends(require_csrf),
    db: Session = Depends(get_db),
) -> User:
    try:
        user = authenticate_user(db, str(payload.email), payload.password)
    except InvalidCredentials:
        raise HTTPException(status_code=401, detail="Email or password is incorrect") from None
    access, refresh = create_login_session(db, user)
    _set_auth_cookies(response, access, refresh)
    return user


@router.post("/refresh", response_model=UserResponse)
def refresh(
    request: Request,
    response: Response,
    _csrf: None = Depends(require_csrf),
    db: Session = Depends(get_db),
) -> User:
    token = request.cookies.get("refresh_token")
    if not token:
        _clear_auth_cookies(response)
        raise HTTPException(status_code=401, detail="Authentication required")
    try:
        user, access, next_refresh = rotate_refresh_session(db, token)
    except InvalidCredentials:
        _clear_auth_cookies(response)
        raise HTTPException(status_code=401, detail="Authentication required") from None
    _set_auth_cookies(response, access, next_refresh)
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    response: Response,
    _csrf: None = Depends(require_csrf),
    db: Session = Depends(get_db),
) -> Response:
    revoke_refresh_session(db, request.cookies.get("refresh_token"))
    _clear_auth_cookies(response)
    response.delete_cookie("csrf_token", path="/")
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)) -> User:
    return user
