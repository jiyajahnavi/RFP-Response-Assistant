import logging
from datetime import timedelta
from typing import Any, Dict, Optional
from urllib.parse import urlencode
import httpx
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

    def get_public_config(self) -> Dict[str, Any]:
        return {
            "google_client_id": self.settings.GOOGLE_CLIENT_ID or "",
            "google_oauth_enabled": bool(self.settings.GOOGLE_CLIENT_ID),
        }

    def _safe_frontend_origin(self, origin: Optional[str]) -> str:
        allowed = [o.rstrip("/") for o in (self.settings.CORS_ORIGINS or [])]
        if origin and origin.rstrip("/") in allowed:
            return origin.rstrip("/")
        return allowed[0] if allowed else "http://localhost:4200"

    def get_google_authorize_url(self, frontend_origin: Optional[str] = None) -> Dict[str, str]:
        client_id = (self.settings.GOOGLE_CLIENT_ID or "").strip()
        if not client_id:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Google OAuth is not configured (missing GOOGLE_CLIENT_ID).",
            )
        redirect_uri = (
            (self.settings.GOOGLE_REDIRECT_URI or "").strip()
            or "http://localhost:8000/api/auth/google/callback"
        )
        safe_origin = self._safe_frontend_origin(frontend_origin)
        state = create_access_token(
            {"purpose": "google_oauth_state", "origin": safe_origin},
            expires_delta=timedelta(minutes=10),
        )
        params = urlencode(
            {
                "client_id": client_id,
                "redirect_uri": redirect_uri,
                "response_type": "code",
                "scope": "openid email profile",
                "access_type": "offline",
                "prompt": "select_account",
                "state": state,
            }
        )
        return {"authorization_url": f"https://accounts.google.com/o/oauth2/v2/auth?{params}"}

    def handle_google_callback(
        self,
        code: Optional[str] = None,
        state: Optional[str] = None,
        error: Optional[str] = None,
    ) -> str:
        frontend_origin = self._safe_frontend_origin(None)
        if state:
            decoded_state = decode_access_token(state)
            if isinstance(decoded_state, dict) and decoded_state.get("purpose") == "google_oauth_state":
                frontend_origin = self._safe_frontend_origin(decoded_state.get("origin"))

        if error or not code:
            err_msg = error or "Authorization code was not returned by Google."
            return f"{frontend_origin}/login#{urlencode({'oauth_error': err_msg})}"

        client_id = (self.settings.GOOGLE_CLIENT_ID or "").strip()
        client_secret = (self.settings.GOOGLE_CLIENT_SECRET or "").strip()
        redirect_uri = (
            (self.settings.GOOGLE_REDIRECT_URI or "").strip()
            or "http://localhost:8000/api/auth/google/callback"
        )
        if not client_id or not client_secret:
            return f"{frontend_origin}/login#{urlencode({'oauth_error': 'Google OAuth credentials are not configured on the server.'})}"

        try:
            with httpx.Client(timeout=15.0) as client:
                token_res = client.post(
                    "https://oauth2.googleapis.com/token",
                    data={
                        "code": code,
                        "client_id": client_id,
                        "client_secret": client_secret,
                        "redirect_uri": redirect_uri,
                        "grant_type": "authorization_code",
                    },
                )
                token_data = token_res.json()
                if token_res.status_code >= 400:
                    err_desc = token_data.get("error_description") or token_data.get("error") or "Token exchange failed"
                    return f"{frontend_origin}/login#{urlencode({'oauth_error': err_desc})}"

                raw_id_token = token_data.get("id_token")
                access_tok = token_data.get("access_token")
                email = None
                name = None
                picture = None

                if raw_id_token:
                    try:
                        id_info = id_token.verify_oauth2_token(
                            raw_id_token,
                            google_requests.Request(),
                            audience=client_id,
                        )
                        email = id_info.get("email")
                        name = id_info.get("name")
                        picture = id_info.get("picture")
                    except Exception:
                        claims = jwt.decode(raw_id_token, options={"verify_signature": False})
                        email = claims.get("email")
                        name = claims.get("name")
                        picture = claims.get("picture")

                if not email and access_tok:
                    ui_res = client.get(
                        "https://www.googleapis.com/oauth2/v3/userinfo",
                        headers={"Authorization": f"Bearer {access_tok}"},
                    )
                    if ui_res.status_code == 200:
                        ui_data = ui_res.json()
                        email = ui_data.get("email")
                        name = name or ui_data.get("name")
                        picture = picture or ui_data.get("picture")

            if not email:
                return f"{frontend_origin}/login#{urlencode({'oauth_error': 'Could not read email address from Google account.'})}"

            auth_payload = self.google_oauth_login(
                GoogleOAuthRequest(
                    credential=raw_id_token,
                    email=email,
                    display_name=name,
                    avatar_url=picture,
                )
            )
            frag = urlencode(
                {
                    "oauth_token": auth_payload["access_token"],
                    "is_new_user": "true" if auth_payload["user"].get("is_new_user") else "false",
                }
            )
            return f"{frontend_origin}/login#{frag}"
        except Exception as exc:
            logger.error("Google OAuth callback error: %s", exc, exc_info=True)
            return f"{frontend_origin}/login#{urlencode({'oauth_error': 'Google sign-in failed. Please try again.'})}"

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
