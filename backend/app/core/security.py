from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any
import jwt
import bcrypt
from pydantic import BaseModel
from app.core.config import settings

SECRET_KEY = getattr(settings, "JWT_SECRET", None) or getattr(settings, "SECRET_KEY", "rfp-assistant-enterprise-secret-key-2026")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours


class UserRegisterRequest(BaseModel):
    display_name: str
    email: str
    password: str
    role: Optional[str] = "Company Manager"
    company: Optional[str] = "Corporate Enterprise"


class UserLoginRequest(BaseModel):
    email: str
    password: str


class GoogleOAuthRequest(BaseModel):
    credential: Optional[str] = None  # Google ID Token or mock payload
    email: Optional[str] = None
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    role: Optional[str] = "Company Manager"
    company: Optional[str] = "Corporate Enterprise"


class UpdateProfileRequest(BaseModel):
    display_name: str
    role: str
    company: str


class AuthUserResponse(BaseModel):
    user_id: int
    display_name: str
    email: str
    role: str
    company: Optional[str] = None
    auth_provider: str = "local"
    avatar_url: Optional[str] = None
    is_new_user: Optional[bool] = False


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AuthUserResponse


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        pw_bytes = plain_password.encode("utf-8")[:72]
        hash_bytes = hashed_password.encode("utf-8")
        return bcrypt.checkpw(pw_bytes, hash_bytes)
    except Exception:
        return plain_password == hashed_password


def get_password_hash(password: str) -> str:
    pw_bytes = password.encode("utf-8")[:72]
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(pw_bytes, salt).decode("utf-8")


def create_access_token(data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except Exception:
        return None
