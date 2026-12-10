from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import HTTPException, status, Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from .database import get_db, User
from .config import settings
import secrets

MAX_LOGIN_ATTEMPTS = 5
LOCKOUT_DURATION_MINUTES = 15

# Password hashing
# Use bcrypt_sha256 to avoid bcrypt's 72-byte password limit.
pwd_context = CryptContext(schemes=["bcrypt_sha256", "bcrypt"], deprecated="auto")
# Burned for unknown usernames so login takes the same time either way.
_DUMMY_HASH = pwd_context.hash("timing-equalizer-not-a-real-password")
security = HTTPBearer(auto_error=False)

ACCESS_TOKEN_COOKIE_NAME = "access_token"
REFRESH_TOKEN_COOKIE_NAME = "refresh_token"
CSRF_COOKIE_NAME = "csrf_token"


def generate_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def should_require_csrf(request: Request) -> bool:
    # Enforce CSRF only for cookie-based auth on state-changing methods.
    return request.method.upper() in {"POST", "PUT", "PATCH", "DELETE"}


def validate_csrf(request: Request) -> None:
    if not should_require_csrf(request):
        return
    csrf_cookie = request.cookies.get(CSRF_COOKIE_NAME) or ""
    csrf_header = request.headers.get("X-CSRF-Token") or ""
    if not csrf_cookie or not csrf_header or csrf_cookie != csrf_header:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF token missing or invalid",
        )

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def is_account_locked(user: User) -> bool:
    """Check if account is currently locked."""
    if user.locked_until and user.locked_until > datetime.utcnow():
        return True
    return False

def record_failed_login(db: Session, user: User):
    """Record failed login attempt and lock account if needed."""
    if user.failed_login_attempts is None:
        user.failed_login_attempts = 0
    user.failed_login_attempts += 1

    if user.failed_login_attempts >= MAX_LOGIN_ATTEMPTS:
        user.locked_until = datetime.utcnow() + timedelta(minutes=LOCKOUT_DURATION_MINUTES)
        user.failed_login_attempts = 0

    db.commit()

def reset_login_attempts(db: Session, user: User):
    """Reset login attempts on successful login."""
    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login = datetime.utcnow()
    db.commit()

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    to_encode.setdefault("type", "access")
    # Unique id: tokens minted in the same second must not be identical strings.
    to_encode.setdefault("jti", secrets.token_urlsafe(8))
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt


def create_refresh_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    to_encode.setdefault("type", "refresh")
    to_encode.setdefault("jti", secrets.token_urlsafe(8))
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(days=14)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def authenticate_user(db: Session, username: str, password: str):
    user = db.query(User).filter(User.username == username).first()
    if not user:
        # Match the cost of a real check so response timing cannot reveal
        # whether the username exists.
        pwd_context.verify(password, _DUMMY_HASH)
        return None

    if is_account_locked(user):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Account locked due to too many failed attempts. Try again later.",
        )

    if not verify_password(password, user.hashed_password):
        record_failed_login(db, user)
        return None

    reset_login_attempts(db, user)
    return user

async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    db: Session = Depends(get_db)
):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    token: str | None = None
    used_cookie = False

    if credentials and credentials.credentials:
        token = credentials.credentials
    else:
        cookie_token = request.cookies.get(ACCESS_TOKEN_COOKIE_NAME)
        if cookie_token:
            token = cookie_token
            used_cookie = True

    if not token:
        raise credentials_exception

    # CSRF protection for cookie-authenticated state changes.
    if used_cookie and should_require_csrf(request):
        validate_csrf(request)

    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        username_from_payload = payload.get("sub")
        token_type = payload.get("type", "access")
        if username_from_payload is None:
            raise credentials_exception
        if token_type != "access":
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    user = db.query(User).filter(User.username == username_from_payload).first()
    if user is None:
        raise credentials_exception
    # A token minted before the current token_version (logout, password change)
    # is stale and must not work, even though its signature is still valid.
    if payload.get("ver", 0) != user.token_version:
        raise credentials_exception
    return user

async def get_current_admin_user(current_user: User = Depends(get_current_user)):
    if current_user.is_admin is not True:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions"
        )
    return current_user