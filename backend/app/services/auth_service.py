
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    hash_password,
    verify_password,
)
from app.models.user import User, UserRole
from app.schemas.auth import UserRegister


class EmailAlreadyExistsError(Exception):
    """Raised when an email address is already registered."""


class InvalidCredentialsError(Exception):
    """Raised when login credentials are invalid or the account is inactive."""


def normalize_email(email: str) -> str:
    """Normalize email addresses before storing or searching."""
    return email.strip().lower()


def get_user_by_email(db: Session, email: str) -> User | None:
    """Find a user by normalized email address."""
    normalized_email = normalize_email(email)

    return (
        db.query(User)
        .filter(User.email == normalized_email)
        .first()
    )


def register_user(db: Session, payload: UserRegister) -> User:
    """Register a new user with a valid, unused email address."""

    normalized_email = normalize_email(str(payload.email))

    existing_user = get_user_by_email(db, normalized_email)

    if existing_user is not None:
        raise EmailAlreadyExistsError(
            "A user with this email already exists."
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=normalized_email,
        hashed_password=hash_password(payload.password),
        role=UserRole.USER.value,
        is_active=True,
    )

    db.add(user)

    try:
        db.commit()
        db.refresh(user)

    except IntegrityError as exc:
        db.rollback()
        raise EmailAlreadyExistsError(
            "A user with this email already exists."
        ) from exc

    except Exception:
        db.rollback()
        raise

    return user


def authenticate_user(
    db: Session,
    email: str,
    password: str,
) -> User:
    """Authenticate a user using email and password."""

    normalized_email = normalize_email(email)
    user = get_user_by_email(db, normalized_email)

    if user is None:
        raise InvalidCredentialsError("Invalid email or password.")

    if not verify_password(password, user.hashed_password):
        raise InvalidCredentialsError("Invalid email or password.")

    if not user.is_active:
        raise InvalidCredentialsError("User account is inactive.")

    return user


def create_user_token(user: User) -> str:
    """Generate a JWT access token for the authenticated user."""

    return create_access_token(
        data={
            "sub": user.email,
            "role": user.role,
        }
    )
