import hashlib
import hmac
import logging
import os
import secrets
from datetime import datetime, timedelta, timezone

import sib_api_v3_sdk
from sib_api_v3_sdk.rest import ApiException
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from security import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    create_access_token,
    get_password_hash,
    verify_password,
)
from database import get_db
from dependencies import get_current_user
from models import User
from schemas import (
    PasswordReset,
    PasswordResetRequest,
    Token,
    UserCreate,
    UserLogin,
    UserResponse,
)

logger = logging.getLogger(__name__)

BREVO_API_KEY = os.getenv("BREVO_API_KEY", "")

router = APIRouter(tags=["auth"])

MAX_RESET_ATTEMPTS = 5
# Licznik nieudanych prób per e-mail (w pamięci procesu).
_failed_reset_attempts: dict[str, int] = {}


def _hash_reset_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _send_email(to_address: str, subject: str, html_content: str) -> None:
    configuration = sib_api_v3_sdk.Configuration()
    configuration.api_key["api-key"] = BREVO_API_KEY
    api_instance = sib_api_v3_sdk.TransactionalEmailsApi(sib_api_v3_sdk.ApiClient(configuration))
    send_smtp_email = sib_api_v3_sdk.SendSmtpEmail(
        to=[{"email": to_address}],
        sender={"name": "Wielka Studencka Batalia", "email": os.getenv("BREVO_SENDER_EMAIL", "")},
        subject=subject,
        html_content=html_content,
    )
    api_instance.send_transac_email(send_smtp_email)


@router.get("/")
def read_root():
    return {"message": "Wielka Studencka Batalla API"}


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(user_data: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == user_data.email).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email już zarejestrowany",
        )
    if db.query(User).filter(User.username == user_data.username).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nazwa użytkownika już zajęta",
        )
    new_user = User(
        username=user_data.username,
        email=user_data.email,
        hashed_password=get_password_hash(user_data.password),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    logger.info("Zarejestrowano: %s (ID: %s)", new_user.email, new_user.id)
    return new_user


@router.post("/login", response_model=Token)
def login(user_data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == user_data.email).first()
    if not user or not verify_password(user_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Nieprawidłowy email lub hasło",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = create_access_token(
        data={"sub": user.email},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/verify-token", response_model=UserResponse)
def verify_token(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/password-reset-request")
def request_password_reset(
    reset_request: PasswordResetRequest, db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.email == reset_request.email).first()
    if not user:
        return {"message": "Jeśli email istnieje w systemie, wysłano link do resetowania hasła"}

    reset_token = "".join([str(secrets.randbelow(10)) for _ in range(6)])
    user.reset_token = _hash_reset_token(reset_token)
    user.reset_token_expires = datetime.now(timezone.utc) + timedelta(minutes=15)
    db.commit()
    _failed_reset_attempts.pop(user.email, None)

    if BREVO_API_KEY:
        try:
            _send_email(
                to_address=user.email,
                subject="Wielka Studencka Batalia - Kod resetowania hasła",
                html_content=_build_reset_email_html(reset_token),
            )
            logger.info("Email z kodem wysłany do %s", user.email)
            return {
                "message": "Kod resetowania został wysłany na podany adres email",
                "email_sent": True,
            }
        except ApiException as e:
            logger.error("Błąd wysyłania emaila (Brevo): %s", e)
            return {"message": "Błąd wysyłania emaila", "email_sent": False}
    else:
        logger.debug(
            "Reset token dla %s: %s (ważny do: %s)",
            user.email,
            reset_token,
            user.reset_token_expires,
        )
        return {
            "message": "Jeśli email istnieje w systemie, wysłano link do resetowania hasła",
            "email_sent": False,
        }


@router.post("/password-reset")
def reset_password(reset_data: PasswordReset, db: Session = Depends(get_db)):
    invalid_token = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Nieprawidłowy token resetowania",
    )
    user = db.query(User).filter(User.email == reset_data.email).first()
    if not user or not user.reset_token or not user.reset_token_expires:
        raise invalid_token

    token_expires = user.reset_token_expires
    if token_expires.tzinfo is None:
        token_expires = token_expires.replace(tzinfo=timezone.utc)
    if token_expires < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Token resetowania wygasł",
        )

    if not hmac.compare_digest(user.reset_token, _hash_reset_token(reset_data.token)):
        attempts = _failed_reset_attempts.get(user.email, 0) + 1
        if attempts >= MAX_RESET_ATTEMPTS:
            _failed_reset_attempts.pop(user.email, None)
            user.reset_token = None
            user.reset_token_expires = None
            db.commit()
        else:
            _failed_reset_attempts[user.email] = attempts
        raise invalid_token

    _failed_reset_attempts.pop(user.email, None)
    user.hashed_password = get_password_hash(reset_data.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()
    logger.info("Zresetowano hasło dla: %s", user.email)
    return {"message": "Hasło zostało zresetowane pomyślnie"}


def _build_reset_email_html(reset_token: str) -> str:
    return f"""
    <html>
        <body style="margin: 0; padding: 24px 12px; background-color: #879bce; color: #111111; font-family: Arial, sans-serif;">
            <div style="max-width: 600px; margin: 0 auto; background-color: #ede2ff; border: 4px solid #000000; box-shadow: 8px 8px 0 #000000;">
                <div style="padding: 24px 20px; background-color: #c8a5ff; border-bottom: 4px solid #000000; text-align: center;">
                    <p style="margin: 0 0 10px; color: #111111; font-family: 'Courier New', monospace; font-size: 12px; font-weight: bold; letter-spacing: 2px;">WIADOMOŚĆ SYSTEMOWA</p>
                    <h1 style="margin: 0; color: #111111; font-family: 'Courier New', monospace; font-size: 24px; line-height: 1.3;">🎮 Wielka Studencka Batalia</h1>
                </div>
                <div style="padding: 28px 24px;">
                    <h2 style="margin: 0 0 14px; color: #111111; font-family: 'Courier New', monospace; font-size: 22px;">Resetowanie hasła</h2>
                    <p style="margin: 0; color: #333333; line-height: 1.6;">Otrzymałeś tę wiadomość, ponieważ zażądano zresetowania hasła do Twojego konta.</p>
                    <div style="padding: 22px 16px; background-color: #879bce; border: 3px solid #000000; box-shadow: 4px 4px 0 #000000; text-align: center; margin: 24px 4px;">
                        <p style="margin: 0 0 12px; color: #111111; font-family: 'Courier New', monospace; font-size: 14px; font-weight: bold;">TWÓJ KOD RESETOWANIA</p>
                        <div style="padding: 12px 16px; display: inline-block; background-color: #ffffff; border: 3px solid #000000; box-shadow: 3px 3px 0 #000000;">
                            <span style="color: #3d2780; font-family: 'Courier New', monospace; font-size: 38px; font-weight: bold; letter-spacing: 8px;">{reset_token}</span>
                        </div>
                    </div>
                    <div style="padding: 14px 16px; background-color: #fff3cd; border: 3px solid #000000; box-shadow: 3px 3px 0 #000000; margin: 22px 4px;">
                        <p style="margin: 0; color: #5c4600; line-height: 1.5;"><strong>⏰ Kod jest ważny przez 15 minut.</strong></p>
                    </div>
                    <p style="margin: 0; color: #333333; line-height: 1.6;">Wpisz ten kod w formularzu resetowania hasła, aby ustawić nowe hasło.</p>
                </div>
                <div style="padding: 18px 20px; background-color: #d7c3f5; border-top: 4px solid #000000; text-align: center;">
                    <p style="margin: 0; color: #333333; font-size: 12px; line-height: 1.5;">Jeśli nie prosiłeś o reset hasła, zignoruj tę wiadomość.</p>
                </div>
            </div>
        </body>
    </html>
    """
