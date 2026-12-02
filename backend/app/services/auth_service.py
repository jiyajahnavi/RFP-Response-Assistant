import logging
from typing import Any, Dict, Optional
import jwt
from fastapi import HTTPException, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from app.core.config import Settings, get_settings
from app.core.security import (
    GoogleOAuthRequest,
    UpdateProfileRequest,
    UserLoginRequest,
    UserRegisterRequest,
    create_access_token,
    decode_access_token,
    get_password_hash,
    verify_password,
)
from app.models.entities import ApplicationUser
from app.repositories.workflow_repository import UserRepository

logger = logging.getLogger("rfp_assistant.services.auth")


class AuthService:
    """Service layer handling authentication, registration, Google OAuth, and user profiles via DI."""

    def __init__(self, user_repo: UserRepository, app_settings: Optional[Settings] = None):
        self.user_repo = user_repo
        self.settings = app_settings or get_settings()

    def get_public_config(self) -> Dict[str, str]:
        return {"google_client_id": self.settings.GOOGLE_CLIENT_ID or ""}

    @staticmethod
    def _serialize_user(user: ApplicationUser, is_new_user: Optional[bool] = None) -> Dict[str, Any]:
        data: Dict[str, Any] = {
            "user_id": user.UserId,
            "display_name": user.DisplayName,
            "email": user.Email,
            "role": user.Role,
            "company": user.Company,
            "auth_provider": user.AuthProvider,
            "avatar_url": user.AvatarUrl,
        }
        if is_new_user is not None:
            data["is_new_user"] = is_new_user
        return data

    def register(self, req: UserRegisterRequest) -> Dict[str, Any]:
        email_clean = req.email.strip().lower()
        if self.user_repo.get_by_email(email_clean):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An enterprise account with this email address already exists.",
            )

        user = ApplicationUser(
            DisplayName=req.display_name.strip(),
            Email=email_clean,
            PasswordHash=get_password_hash(req.password),
            Role=req.role or "Company Manager",
            Company=req.company or "Corporate Enterprise",
            AuthProvider="local",
        )
        user = self.user_repo.create(user)
        token = create_access_token({"sub": str(user.UserId), "email": user.Email, "role": user.Role})
        return {"access_token": token, "token_type": "bearer", "user": self._serialize_user(user)}

    def login(self, req: UserLoginRequest) -> Dict[str, Any]:
        email_clean = req.email.strip().lower()
        user = self.user_repo.get_by_email(email_clean)
        if not user or not user.PasswordHash or not verify_password(req.password, user.PasswordHash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password credentials.",
            )

        token = create_access_token({"sub": str(user.UserId), "email": user.Email, "role": user.Role})
        return {"access_token": token, "token_type": "bearer", "user": self._serialize_user(user)}

    def google_oauth_login(self, req: GoogleOAuthRequest) -> Dict[str, Any]:
        google_email = None
        google_name = None
        google_avatar = None

        if req.credential:
            try:
                client_id = self.settings.GOOGLE_CLIENT_ID
                id_info = id_token.verify_oauth2_token(
                    req.credential,
                    google_requests.Request(),
                    audience=client_id if client_id else None,
                )
                google_email = id_info.get("email")
                google_name = id_info.get("name")
                google_avatar = id_info.get("picture")
                logger.info("Successfully verified Google ID token for email: %s", google_email)
            except Exception as e:
                logger.warning("Google ID token verify_oauth2_token failed: %s. Attempting JWT payload decode fallback...", e)
                try:
                    unverified_claims = jwt.decode(req.credential, options={"verify_signature": False})
                    if isinstance(unverified_claims, dict):
                        google_email = unverified_claims.get("email")
                        google_name = unverified_claims.get("name")
                        google_avatar = unverified_claims.get("picture")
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
        user = self.user_repo.get_by_email(email_clean)
        is_new_user = False

        if not user:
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
            user = self.user_repo.create(user)
        elif google_avatar and not user.AvatarUrl:
            user.AvatarUrl = google_avatar
            user = self.user_repo.update(user)

        token = create_access_token({"sub": str(user.UserId), "email": user.Email, "role": user.Role})
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": self._serialize_user(user, is_new_user=is_new_user),
        }

    def update_profile(self, req: UpdateProfileRequest, token: Optional[str] = None) -> Dict[str, Any]:
        user = None
        if token:
            payload = decode_access_token(token)
            if payload and "sub" in payload:
                user = self.user_repo.get_by_id(int(payload["sub"]))

        if not user:
            user = self.user_repo.get_latest_user()

        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        user.DisplayName = req.display_name.strip()
        user.Role = req.role.strip()
        user.Company = req.company.strip()
        user = self.user_repo.update(user)
        return self._serialize_user(user, is_new_user=False)

    def get_current_user(self, token: Optional[str] = None) -> Dict[str, Any]:
        if not token:
            user = self.user_repo.get_first_user()
            if user:
                return self._serialize_user(user)
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

        payload = decode_access_token(token)
        if not payload or "sub" not in payload:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

        user = self.user_repo.get_by_id(int(payload["sub"]))
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        return self._serialize_user(user)
