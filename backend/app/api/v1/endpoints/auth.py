from typing import Optional
from fastapi import APIRouter, status
from fastapi.responses import RedirectResponse

from app.core.dependencies import AuthServiceDep
from app.core.security import (
    AuthTokenResponse,
    AuthUserResponse,
    GoogleOAuthRequest,
    UpdateProfileRequest,
    UserLoginRequest,
    UserRegisterRequest,
)

router = APIRouter()


@router.get("/config")
def get_auth_config(auth_service: AuthServiceDep):
    """Return public OAuth configuration for frontend initialization."""
    return auth_service.get_public_config()


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register_user(req: UserRegisterRequest, auth_service: AuthServiceDep):
    """Register a company manager or proposal staff member with email and password."""
    return auth_service.register(req)


@router.post("/login", response_model=AuthTokenResponse)
def login_user(req: UserLoginRequest, auth_service: AuthServiceDep):
    """Authenticate company manager or staff with email and password."""
    return auth_service.login(req)


@router.post("/google", response_model=AuthTokenResponse)
def google_oauth_login(req: GoogleOAuthRequest, auth_service: AuthServiceDep):
    """Authenticate or auto-provision account via Google OAuth."""
    return auth_service.google_oauth_login(req)


@router.get("/google/authorize")
def google_oauth_authorize(auth_service: AuthServiceDep, origin: Optional[str] = None):
    """Generate Google OAuth 2.0 authorization URL for redirect flow."""
    return auth_service.get_google_authorize_url(frontend_origin=origin)


@router.get("/google/callback")
def google_oauth_callback(
    auth_service: AuthServiceDep,
    code: Optional[str] = None,
    state: Optional[str] = None,
    error: Optional[str] = None,
):
    """Handle Google OAuth 2.0 authorization code callback and redirect back to frontend."""
    redirect_url = auth_service.handle_google_callback(code=code, state=state, error=error)
    return RedirectResponse(url=redirect_url)


@router.put("/profile", response_model=AuthUserResponse)
def update_user_profile(
    req: UpdateProfileRequest,
    auth_service: AuthServiceDep,
    token: Optional[str] = None,
):
    """Update profile details (Name, Role, Company) after OAuth onboarding or from settings."""
    return auth_service.update_profile(req, token=token)


@router.get("/me", response_model=AuthUserResponse)
def get_current_user_profile(
    auth_service: AuthServiceDep,
    token: Optional[str] = None,
):
    """Fetch current user profile given session token."""
    return auth_service.get_current_user(token=token)
