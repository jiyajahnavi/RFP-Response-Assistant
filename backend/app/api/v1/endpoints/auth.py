import logging
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests

from app.core.database import get_db
from app.models.entities import ApplicationUser
from app.core.security import (
    UserRegisterRequest,
    UserLoginRequest,
    GoogleOAuthRequest,
    UpdateProfileRequest,
    AuthTokenResponse,
    AuthUserResponse,
    verify_password,
    get_password_hash,
    create_access_token,
    decode_access_token,
)

logger = logging.getLogger("rfp_assistant.auth")
router = APIRouter()


@router.get("/config")
def get_auth_config():
    """Return public OAuth configuration for frontend initialization."""
    return {
        "google_client_id": settings.GOOGLE_CLIENT_ID or "",
    }


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register_user(req: UserRegisterRequest, db: Session = Depends(get_db)):
    """Register a company manager or proposal staff member with email and password."""
    email_clean = req.email.strip().lower()

    # Check if user already exists
    existing = db.scalar(select(ApplicationUser).where(ApplicationUser.Email == email_clean))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An enterprise account with this email address already exists.",
        )

    hashed_pw = get_password_hash(req.password)
    user = ApplicationUser(
        DisplayName=req.display_name.strip(),
        Email=email_clean,
        PasswordHash=hashed_pw,
        Role=req.role or "Company Manager",
        Company=req.company or "Corporate Enterprise",
        AuthProvider="local",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": str(user.UserId), "email": user.Email, "role": user.Role})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "user_id": user.UserId,
            "display_name": user.DisplayName,
            "email": user.Email,
            "role": user.Role,
            "company": user.Company,
            "auth_provider": user.AuthProvider,
            "avatar_url": user.AvatarUrl,
        },
    }


@router.post("/login", response_model=AuthTokenResponse)
def login_user(req: UserLoginRequest, db: Session = Depends(get_db)):
    """Authenticate company manager or staff with email and password."""
    email_clean = req.email.strip().lower()

    user = db.scalar(select(ApplicationUser).where(ApplicationUser.Email == email_clean))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password credentials.",
        )

    if not user.PasswordHash or not verify_password(req.password, user.PasswordHash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password credentials.",
        )

    token = create_access_token({"sub": str(user.UserId), "email": user.Email, "role": user.Role})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "user_id": user.UserId,
            "display_name": user.DisplayName,
            "email": user.Email,
            "role": user.Role,
            "company": user.Company,
            "auth_provider": user.AuthProvider,
            "avatar_url": user.AvatarUrl,
        },
    }


@router.post("/google", response_model=AuthTokenResponse)
def google_oauth_login(req: GoogleOAuthRequest, db: Session = Depends(get_db)):
    """
    Authenticate or auto-provision account via Google OAuth.
    Supports verified Google ID Token credential (aud=GOOGLE_CLIENT_ID),
    Google Access Token verification, or direct payload fallback.
    """
    google_email = None
    google_name = None
    google_avatar = None

    if req.credential:
        try:
            # Verify with Google Auth transport against configured GOOGLE_CLIENT_ID
            client_id = settings.GOOGLE_CLIENT_ID
            id_info = id_token.verify_oauth2_token(
                req.credential,
                google_requests.Request(),
                audience=client_id if client_id else None
            )
            google_email = id_info.get("email")
            google_name = id_info.get("name")
            google_avatar = id_info.get("picture")
            logger.info("Successfully verified Google ID token for email: %s", google_email)
        except Exception as e:
            logger.warning("Google ID token verify_oauth2_token failed: %s. Attempting JWT payload decode fallback...", e)
            try:
                # Decode Google JWT without signature verification as secondary extraction fallback
                unverified_claims = jwt.decode(req.credential, options={"verify_signature": False})
                if unverified_claims and isinstance(unverified_claims, dict):
                    google_email = unverified_claims.get("email")
                    google_name = unverified_claims.get("name")
                    google_avatar = unverified_claims.get("picture")
                    logger.info("Extracted claims from Google ID token via unverified decode: email=%s", google_email)
            except Exception as decode_err:
                logger.error("Failed to decode claims from Google credential: %s", decode_err)

            if not google_email:
                google_email = req.email
                google_name = req.display_name or google_name
                google_avatar = req.avatar_url or google_avatar
    else:
        google_email = req.email
        google_name = req.display_name
        google_avatar = req.avatar_url

    if not google_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google OAuth authentication requires valid Google account email.",
        )

    email_clean = google_email.strip().lower()
    user = db.scalar(select(ApplicationUser).where(ApplicationUser.Email == email_clean))
    is_new_user = False

    if not user:
        # Auto-provision manager/staff account from Google
        is_new_user = True
        display_name = google_name or email_clean.split("@")[0].capitalize()
        user = ApplicationUser(
            DisplayName=display_name,
            Email=email_clean,
            PasswordHash=None,
            Role=req.role or "Company Manager",
            Company=req.company or "Corporate Enterprise",
            AuthProvider="google",
            AvatarUrl=google_avatar,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    else:
        # Update avatar if present
        if google_avatar and not user.AvatarUrl:
            user.AvatarUrl = google_avatar
            db.commit()
            db.refresh(user)

    token = create_access_token({"sub": str(user.UserId), "email": user.Email, "role": user.Role})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "user_id": user.UserId,
            "display_name": user.DisplayName,
            "email": user.Email,
            "role": user.Role,
            "company": user.Company,
            "auth_provider": user.AuthProvider,
            "avatar_url": user.AvatarUrl,
            "is_new_user": is_new_user,
        },
    }


@router.put("/profile", response_model=AuthUserResponse)
def update_user_profile(
    req: UpdateProfileRequest,
    token: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Update profile details (Name, Role, Company) after OAuth onboarding or from settings."""
    user = None
    if token:
        payload = decode_access_token(token)
        if payload and "sub" in payload:
            user = db.scalar(select(ApplicationUser).where(ApplicationUser.UserId == int(payload["sub"])))

    if not user:
        # Fallback to most recent user if token is omitted in dev mode
        user = db.scalar(select(ApplicationUser).order_by(ApplicationUser.UserId.desc()))

    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.DisplayName = req.display_name.strip()
    user.Role = req.role.strip()
    user.Company = req.company.strip()
    db.commit()
    db.refresh(user)

    return {
        "user_id": user.UserId,
        "display_name": user.DisplayName,
        "email": user.Email,
        "role": user.Role,
        "company": user.Company,
        "auth_provider": user.AuthProvider,
        "avatar_url": user.AvatarUrl,
        "is_new_user": False,
    }


@router.get("/me", response_model=AuthUserResponse)
def get_current_user_profile(token: Optional[str] = None, db: Session = Depends(get_db)):
    """Fetch current user profile given session token."""
    if not token:
        # Return fallback demo company manager if no token provided
        user = db.scalar(select(ApplicationUser).order_by(ApplicationUser.UserId.asc()))
        if user:
            return {
                "user_id": user.UserId,
                "display_name": user.DisplayName,
                "email": user.Email,
                "role": user.Role,
                "company": user.Company,
                "auth_provider": user.AuthProvider,
                "avatar_url": user.AvatarUrl,
            }
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

    user_id = int(payload["sub"])
    user = db.scalar(select(ApplicationUser).where(ApplicationUser.UserId == user_id))
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    return {
        "user_id": user.UserId,
        "display_name": user.DisplayName,
        "email": user.Email,
        "role": user.Role,
        "company": user.Company,
        "auth_provider": user.AuthProvider,
        "avatar_url": user.AvatarUrl,
    }
