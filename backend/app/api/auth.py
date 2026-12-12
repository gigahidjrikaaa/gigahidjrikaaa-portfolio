from fastapi import APIRouter, Depends, HTTPException, status, Response, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import timedelta
from ..database import get_db, User
from ..auth import (
    authenticate_user,
    create_access_token,
    create_refresh_token,
    get_current_user,
    generate_csrf_token,
    validate_csrf,
    ACCESS_TOKEN_COOKIE_NAME,
    REFRESH_TOKEN_COOKIE_NAME,
    CSRF_COOKIE_NAME,
)
from ..schemas import CsrfResponse, Token, TokenVerificationResponse, UserResponse, UserLogin
from ..config import settings
from jose import JWTError, jwt

router = APIRouter()


def _set_auth_cookies(
    response: Response,
    access_token: str,
    refresh_token: str,
    csrf_token: str,
    access_max_age: int,
    refresh_max_age: int,
) -> None:
    secure_cookie = settings.auth_cookie_secure
    samesite_policy = settings.auth_cookie_samesite

    response.set_cookie(
        key=ACCESS_TOKEN_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=secure_cookie,
        samesite=samesite_policy,
        max_age=access_max_age,
        path="/",
    )
    response.set_cookie(
        key=REFRESH_TOKEN_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=secure_cookie,
        samesite=samesite_policy,
        max_age=refresh_max_age,
        path="/",
    )
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        secure=secure_cookie,
        samesite=samesite_policy,
        max_age=refresh_max_age,
        path="/",
    )


def _set_csrf_cookie(response: Response, csrf_token: str, max_age: int) -> None:
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        secure=settings.auth_cookie_secure,
        samesite=settings.auth_cookie_samesite,
        max_age=max_age,
        path="/",
    )


@router.get("/csrf", response_model=CsrfResponse)
async def get_csrf_token(request: Request, response: Response):
    """
    Hands the page the token it must echo back on writes. The page needs this
    when the API lives on another site and cannot read the cookie itself, and
    after a reload, when the copy it held in memory is gone. No session is
    required: only CORS-approved origins can read the answer, and a token on
    its own grants nothing.
    """
    csrf_token = request.cookies.get(CSRF_COOKIE_NAME)
    if not csrf_token:
        csrf_token = generate_csrf_token()
        _set_csrf_cookie(
            response=response,
            csrf_token=csrf_token,
            max_age=int(timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS).total_seconds()),
        )
    return {"csrf_token": csrf_token}


@router.post("/login", response_model=Token)
async def login_for_access_token(
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    user = authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username, "ver": user.token_version}, expires_delta=access_token_expires
    )

    refresh_token_expires = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    refresh_token = create_refresh_token(
        data={"sub": user.username, "ver": user.token_version}, expires_delta=refresh_token_expires
    )

    csrf_token = generate_csrf_token()
    max_age = int(access_token_expires.total_seconds())
    refresh_max_age = int(refresh_token_expires.total_seconds())

    _set_auth_cookies(
        response=response,
        access_token=access_token,
        refresh_token=refresh_token,
        csrf_token=csrf_token,
        access_max_age=max_age,
        refresh_max_age=refresh_max_age,
    )
    return {"access_token": access_token, "token_type": "bearer", "csrf_token": csrf_token}


@router.post("/login-json", response_model=Token)
async def login_json(
    response: Response,
    user_login: UserLogin,
    db: Session = Depends(get_db),
):
    user = authenticate_user(db, user_login.username, user_login.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user_login.username, "ver": user.token_version}, expires_delta=access_token_expires
    )

    refresh_token_expires = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    refresh_token = create_refresh_token(
        data={"sub": user_login.username, "ver": user.token_version}, expires_delta=refresh_token_expires
    )

    csrf_token = generate_csrf_token()
    max_age = int(access_token_expires.total_seconds())
    refresh_max_age = int(refresh_token_expires.total_seconds())

    _set_auth_cookies(
        response=response,
        access_token=access_token,
        refresh_token=refresh_token,
        csrf_token=csrf_token,
        access_max_age=max_age,
        refresh_max_age=refresh_max_age,
    )
    return {"access_token": access_token, "token_type": "bearer", "csrf_token": csrf_token}


@router.post("/refresh", response_model=Token)
async def refresh_access_token(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    validate_csrf(request)
    refresh_token = request.cookies.get(REFRESH_TOKEN_COOKIE_NAME)
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = jwt.decode(refresh_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        token_type = payload.get("type")
        username = payload.get("sub")
        if token_type != "refresh" or not username:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token",
                headers={"WWW-Authenticate": "Bearer"},
            )
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(User).filter(User.username == username).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )
    # A refresh token from before a logout or password change is stale.
    if payload.get("ver", 0) != user.token_version:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": username, "ver": user.token_version}, expires_delta=access_token_expires
    )

    refresh_token_expires = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    rotated_refresh_token = create_refresh_token(
        data={"sub": username, "ver": user.token_version}, expires_delta=refresh_token_expires
    )

    csrf_token = generate_csrf_token()
    max_age = int(access_token_expires.total_seconds())
    refresh_max_age = int(refresh_token_expires.total_seconds())

    _set_auth_cookies(
        response=response,
        access_token=access_token,
        refresh_token=rotated_refresh_token,
        csrf_token=csrf_token,
        access_max_age=max_age,
        refresh_max_age=refresh_max_age,
    )

    return {"access_token": access_token, "token_type": "bearer", "csrf_token": csrf_token}


@router.get("/me", response_model=UserResponse)
async def read_users_me(current_user: UserResponse = Depends(get_current_user)):
    return current_user


@router.get("/verify-token", response_model=TokenVerificationResponse)
@router.post("/verify-token", response_model=TokenVerificationResponse)
async def verify_token(current_user: UserResponse = Depends(get_current_user)):
    return {"valid": True, "user": current_user}


@router.post("/logout")
async def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    # Clearing cookies is what the browser needs; bumping token_version is what
    # actually revokes the refresh token, so a stolen cookie cannot outlive the
    # logout. Only possible when the request still carries a valid session.
    access_token = request.cookies.get(ACCESS_TOKEN_COOKIE_NAME)
    if access_token:
        try:
            payload = jwt.decode(access_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            username = payload.get("sub")
            if username:
                user = db.query(User).filter(User.username == username).first()
                if user:
                    user.token_version += 1
                    db.commit()
        except JWTError:
            pass  # An expired or bogus cookie still gets its cookies cleared.

    # Clear cookies.
    response.delete_cookie(
        key=ACCESS_TOKEN_COOKIE_NAME,
        path="/",
        secure=settings.auth_cookie_secure,
        samesite=settings.auth_cookie_samesite,
    )
    response.delete_cookie(
        key=REFRESH_TOKEN_COOKIE_NAME,
        path="/",
        secure=settings.auth_cookie_secure,
        samesite=settings.auth_cookie_samesite,
    )
    response.delete_cookie(
        key=CSRF_COOKIE_NAME,
        path="/",
        secure=settings.auth_cookie_secure,
        samesite=settings.auth_cookie_samesite,
    )
    return {"success": True}
