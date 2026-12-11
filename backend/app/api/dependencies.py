from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database import get_db
from app.models.user import User, UserRole
from app.services.auth_service import get_user_by_email

bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized_exception(detail: str = "Could not validate credentials") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Resolve and validate the currently authenticated user from a Bearer JWT."""
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise _unauthorized_exception("Authentication credentials were not provided")

    try:
        payload = decode_access_token(credentials.credentials)
        email: str | None = payload.get("sub")
        if not email:
            raise _unauthorized_exception()
    except JWTError as exc:
        raise _unauthorized_exception("Invalid or expired token") from exc

    user = get_user_by_email(db, email)
    if user is None or not user.is_active:
        raise _unauthorized_exception("User not found or inactive")

    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Ensure the authenticated user has administrator privileges."""
    if current_user.role != UserRole.ADMIN.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges are required for this action",
        )
    return current_user
