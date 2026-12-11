from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app.core.security import create_access_token, hash_password, verify_password
from app.database import Base, create_db_engine, get_db
from app.main import app
from app.models.user import User, UserRole


@pytest.fixture
def auth_db_session(tmp_path):
    """Create an isolated temporary SQLite database session for each auth test."""
    db_file = tmp_path / "auth_test.db"
    test_engine = create_db_engine(f"sqlite:///{db_file.as_posix()}")
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    session = TestingSessionLocal()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield session
    finally:
        app.dependency_overrides.clear()
        session.close()
        Base.metadata.drop_all(bind=test_engine)
        test_engine.dispose()


@pytest.fixture
def client(auth_db_session):
    """Return a FastAPI TestClient wired to the isolated temporary database."""
    return TestClient(app)


def _register_payload(**overrides):
    payload = {
        "full_name": "Jane Doe",
        "email": "jane.doe@example.com",
        "password": "StrongPassword123!",
        "confirm_password": "StrongPassword123!",
    }
    payload.update(overrides)
    return payload


def test_register_user_success(client, auth_db_session):
    response = client.post(
        "/api/auth/register",
        json=_register_payload(
            full_name="  Jane Doe  ",
            email="  Jane.Doe@Example.COM ",
        ),
    )

    assert response.status_code == 201
    data = response.json()
    assert data["id"] > 0
    assert data["full_name"] == "Jane Doe"
    assert data["email"] == "jane.doe@example.com"
    assert data["role"] == UserRole.USER.value
    assert data["is_active"] is True
    assert "created_at" in data
    assert "password" not in data
    assert "hashed_password" not in data

    stored = auth_db_session.query(User).filter(User.email == "jane.doe@example.com").one()
    assert stored.hashed_password != "StrongPassword123!"
    assert verify_password("StrongPassword123!", stored.hashed_password) is True


def test_register_rejects_duplicate_email_case_insensitive(client):
    first = client.post("/api/auth/register", json=_register_payload())
    assert first.status_code == 201

    duplicate = client.post(
        "/api/auth/register",
        json=_register_payload(email="JANE.DOE@EXAMPLE.COM"),
    )
    assert duplicate.status_code == 409
    assert "already exists" in duplicate.json()["detail"].lower()


@pytest.mark.parametrize(
    "bad_email",
    [
        "not-an-email",
        "missing-domain@",
        "@missing-local.com",
        "spaces in@example.com",
        "",
    ],
)
def test_register_rejects_invalid_email(client, bad_email):
    response = client.post(
        "/api/auth/register",
        json=_register_payload(email=bad_email),
    )
    assert response.status_code == 422


def test_register_rejects_password_confirmation_mismatch(client):
    response = client.post(
        "/api/auth/register",
        json=_register_payload(confirm_password="DifferentPassword123!"),
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list)
    assert any("match" in item["msg"].lower() for item in detail)


@pytest.mark.parametrize(
    "bad_overrides",
    [
        {"full_name": "A"},
        {"full_name": "   "},
        {"password": "short", "confirm_password": "short"},
        {"password": "x" * 73, "confirm_password": "x" * 73},
        {"password": "€" * 25, "confirm_password": "€" * 25},
    ],
)
def test_register_rejects_invalid_name_or_password_length(client, bad_overrides):
    response = client.post(
        "/api/auth/register",
        json=_register_payload(**bad_overrides),
    )
    assert response.status_code == 422


def test_password_hashing_and_verification():
    plain = "SuperSecretPass99!"
    hashed_one = hash_password(plain)
    hashed_two = hash_password(plain)

    assert hashed_one != plain
    assert hashed_one != hashed_two
    assert verify_password(plain, hashed_one) is True
    assert verify_password("WrongPassword", hashed_one) is False
    assert verify_password("", hashed_one) is False
    assert verify_password(plain, "") is False
    assert verify_password(plain, "not-a-valid-bcrypt-hash") is False


def test_login_success_returns_jwt_and_user_profile(client):
    reg = client.post("/api/auth/register", json=_register_payload())
    assert reg.status_code == 201

    login_resp = client.post(
        "/api/auth/login",
        json={
            "email": "  JANE.DOE@example.com ",
            "password": "StrongPassword123!",
        },
    )
    assert login_resp.status_code == 200
    body = login_resp.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and len(body["access_token"]) > 20
    assert body["user"]["email"] == "jane.doe@example.com"
    assert body["user"]["full_name"] == "Jane Doe"
    assert body["user"]["role"] == UserRole.USER.value


def test_login_rejects_invalid_credentials_and_inactive_user(client, auth_db_session):
    reg = client.post("/api/auth/register", json=_register_payload())
    assert reg.status_code == 201

    wrong_password = client.post(
        "/api/auth/login",
        json={"email": "jane.doe@example.com", "password": "WrongPassword!"},
    )
    assert wrong_password.status_code == 401
    assert wrong_password.json()["detail"] == "Invalid email or password."

    unknown_email = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "StrongPassword123!"},
    )
    assert unknown_email.status_code == 401
    assert unknown_email.json()["detail"] == "Invalid email or password."

    user = auth_db_session.query(User).filter(User.email == "jane.doe@example.com").one()
    user.is_active = False
    auth_db_session.commit()

    inactive_resp = client.post(
        "/api/auth/login",
        json={"email": "jane.doe@example.com", "password": "StrongPassword123!"},
    )
    assert inactive_resp.status_code == 401
    assert inactive_resp.json()["detail"] == "User account is inactive."


def test_me_endpoint_requires_valid_jwt_and_returns_current_user(client):
    # Unauthenticated -> 401
    no_auth = client.get("/api/auth/me")
    assert no_auth.status_code == 401

    # Invalid token -> 401
    bad_token = client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert bad_token.status_code == 401

    # Expired token -> 401
    expired = create_access_token(
        data={"sub": "jane.doe@example.com", "role": "user"},
        expires_delta=timedelta(minutes=-5),
    )
    expired_resp = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {expired}"},
    )
    assert expired_resp.status_code == 401

    # Valid flow: register -> login -> /api/auth/me
    reg = client.post("/api/auth/register", json=_register_payload())
    assert reg.status_code == 201
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "jane.doe@example.com", "password": "StrongPassword123!"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]

    me_resp = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_resp.status_code == 200
    me_data = me_resp.json()
    assert me_data["email"] == "jane.doe@example.com"
    assert me_data["full_name"] == "Jane Doe"
    assert me_data["role"] == "user"
    assert me_data["is_active"] is True
