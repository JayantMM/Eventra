from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app.core.security import hash_password
from app.database import Base, create_db_engine, get_db
from app.main import app
from app.models.event import Event
from app.models.user import User, UserRole


@pytest.fixture
def booking_db_env(tmp_path):
    """Create an isolated temporary SQLite database and session factory for booking tests."""
    db_file = tmp_path / "bookings_test.db"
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
        yield session, TestingSessionLocal
    finally:
        app.dependency_overrides.clear()
        session.close()
        Base.metadata.drop_all(bind=test_engine)
        test_engine.dispose()


@pytest.fixture
def booking_db_session(booking_db_env):
    return booking_db_env[0]


@pytest.fixture
def client(booking_db_env):
    return TestClient(app)


def _create_user_and_headers(client: TestClient, db_session, *, email: str, role: str) -> tuple[User, dict[str, str]]:
    user = User(
        full_name=f"User {email.split('@')[0]}",
        email=email,
        hashed_password=hash_password("StrongPass123!"),
        role=role,
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    resp = client.post(
        "/api/auth/login",
        json={"email": email, "password": "StrongPass123!"},
    )
    assert resp.status_code == 200
    return user, {"Authorization": f"Bearer {resp.json()['access_token']}"}


def _create_event(
    db_session,
    *,
    event_code: str = "EVT-BK-001",
    name: str = "Symphony Gala",
    venue: str = "Royal Concert Hall",
    ticket_price: float = 49.99,
    total_seats: int = 20,
    available_seats: int | None = None,
    days_offset: int = 7,
) -> Event:
    event = Event(
        event_code=event_code,
        name=name,
        description="Live orchestral evening",
        venue=venue,
        category="Music",
        event_date=datetime.now(timezone.utc) + timedelta(days=days_offset),
        ticket_price=ticket_price,
        total_seats=total_seats,
        available_seats=total_seats if available_seats is None else available_seats,
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)
    return event


def test_booking_one_ticket_success(client, booking_db_session):
    _, user_headers = _create_user_and_headers(
        client, booking_db_session, email="buyer1@example.com", role=UserRole.USER.value
    )
    event = _create_event(booking_db_session, ticket_price=75.00, total_seats=10)

    response = client.post(
        "/api/bookings",
        json={"event_id": event.id, "ticket_quantity": 1},
        headers=user_headers,
    )

    assert response.status_code == 201
    data = response.json()
    assert data["booking_reference"].startswith("EVT-")
    assert data["event_id"] == event.id
    assert data["event_name"] == "Symphony Gala"
    assert data["venue"] == "Royal Concert Hall"
    assert data["ticket_quantity"] == 1
    assert data["unit_price"] == 75.00
    assert data["total_price"] == 75.00
    assert data["status"] == "CONFIRMED"
    assert data["cancelled_at"] is None

    booking_db_session.expire_all()
    refreshed_event = booking_db_session.query(Event).filter_by(id=event.id).one()
    assert refreshed_event.available_seats == 9


def test_booking_multiple_tickets_calculates_total_and_reduces_seats(client, booking_db_session):
    _, user_headers = _create_user_and_headers(
        client, booking_db_session, email="buyer2@example.com", role=UserRole.USER.value
    )
    event = _create_event(booking_db_session, ticket_price=49.99, total_seats=15)

    response = client.post(
        "/api/bookings",
        json={"event_id": event.id, "ticket_quantity": 3},
        headers=user_headers,
    )

    assert response.status_code == 201
    data = response.json()
    assert data["ticket_quantity"] == 3
    assert data["unit_price"] == 49.99
    assert data["total_price"] == 149.97

    booking_db_session.expire_all()
    refreshed_event = booking_db_session.query(Event).filter_by(id=event.id).one()
    assert refreshed_event.available_seats == 12


@pytest.mark.parametrize("bad_quantity", [0, -1, -5, 1.5])
def test_booking_rejects_invalid_ticket_quantity(client, booking_db_session, bad_quantity):
    _, user_headers = _create_user_and_headers(
        client, booking_db_session, email="badqty@example.com", role=UserRole.USER.value
    )
    event = _create_event(booking_db_session, total_seats=10)

    response = client.post(
        "/api/bookings",
        json={"event_id": event.id, "ticket_quantity": bad_quantity},
        headers=user_headers,
    )
    assert response.status_code == 422


def test_booking_requires_authentication(client, booking_db_session):
    event = _create_event(booking_db_session, total_seats=10)
    response = client.post(
        "/api/bookings",
        json={"event_id": event.id, "ticket_quantity": 1},
    )
    assert response.status_code == 401


def test_booking_rejects_insufficient_seats(client, booking_db_session):
    _, user_headers = _create_user_and_headers(
        client, booking_db_session, email="shortage@example.com", role=UserRole.USER.value
    )
    event = _create_event(booking_db_session, total_seats=10, available_seats=2)

    response = client.post(
        "/api/bookings",
        json={"event_id": event.id, "ticket_quantity": 3},
        headers=user_headers,
    )
    assert response.status_code == 409

    booking_db_session.expire_all()
    refreshed_event = booking_db_session.query(Event).filter_by(id=event.id).one()
    assert refreshed_event.available_seats == 2


def test_booking_rejects_past_or_started_event(client, booking_db_session):
    _, user_headers = _create_user_and_headers(
        client, booking_db_session, email="late@example.com", role=UserRole.USER.value
    )
    past_event = _create_event(booking_db_session, days_offset=-1, total_seats=10)

    response = client.post(
        "/api/bookings",
        json={"event_id": past_event.id, "ticket_quantity": 1},
        headers=user_headers,
    )
    assert response.status_code == 400


def test_booking_rejects_nonexistent_event(client, booking_db_session):
    _, user_headers = _create_user_and_headers(
        client, booking_db_session, email="missingevt@example.com", role=UserRole.USER.value
    )
    response = client.post(
        "/api/bookings",
        json={"event_id": 99999, "ticket_quantity": 1},
        headers=user_headers,
    )
    assert response.status_code == 404


def test_booking_preserves_ticket_price_when_event_price_changes(client, booking_db_session):
    _, admin_headers = _create_user_and_headers(
        client, booking_db_session, email="admin@example.com", role=UserRole.ADMIN.value
    )
    _, user_headers = _create_user_and_headers(
        client, booking_db_session, email="priceuser@example.com", role=UserRole.USER.value
    )
    event = _create_event(booking_db_session, ticket_price=50.00, total_seats=20)

    booked = client.post(
        "/api/bookings",
        json={"event_id": event.id, "ticket_quantity": 2},
        headers=user_headers,
    )
    assert booked.status_code == 201
    booking_id = booked.json()["id"]
    assert booked.json()["unit_price"] == 50.00
    assert booked.json()["total_price"] == 100.00

    # Admin raises event ticket price afterward
    update_resp = client.put(
        f"/api/events/{event.id}",
        json={"ticket_price": 120.00},
        headers=admin_headers,
    )
    assert update_resp.status_code == 200

    # Existing booking still reflects the original price at booking time
    detail = client.get(f"/api/bookings/{booking_id}", headers=user_headers)
    assert detail.status_code == 200
    assert detail.json()["unit_price"] == 50.00
    assert detail.json()["total_price"] == 100.00


def test_user_booking_history_and_ownership_protection(client, booking_db_session):
    _, user1_headers = _create_user_and_headers(
        client, booking_db_session, email="owner1@example.com", role=UserRole.USER.value
    )
    _, user2_headers = _create_user_and_headers(
        client, booking_db_session, email="owner2@example.com", role=UserRole.USER.value
    )
    event1 = _create_event(booking_db_session, event_code="EVT-H1", name="Jazz Night", total_seats=20)
    event2 = _create_event(booking_db_session, event_code="EVT-H2", name="Tech Expo", total_seats=20)

    b1 = client.post("/api/bookings", json={"event_id": event1.id, "ticket_quantity": 2}, headers=user1_headers)
    b2 = client.post("/api/bookings", json={"event_id": event2.id, "ticket_quantity": 1}, headers=user2_headers)
    assert b1.status_code == 201
    assert b2.status_code == 201
    b1_id = b1.json()["id"]
    b2_id = b2.json()["id"]

    # User 1 sees only their own booking
    my_bookings = client.get("/api/bookings/my", headers=user1_headers)
    assert my_bookings.status_code == 200
    items = my_bookings.json()
    assert len(items) == 1
    assert items[0]["id"] == b1_id
    assert items[0]["event_name"] == "Jazz Night"
    assert items[0]["venue"] == "Royal Concert Hall"
    assert items[0]["status"] == "CONFIRMED"

    # User 1 can view their own booking detail, but NOT User 2's booking
    assert client.get(f"/api/bookings/{b1_id}", headers=user1_headers).status_code == 200
    assert client.get(f"/api/bookings/{b2_id}", headers=user1_headers).status_code == 403
    assert client.get("/api/bookings/99999", headers=user1_headers).status_code == 404


def test_cancel_booking_success_restores_seats_and_rejects_duplicate(client, booking_db_session):
    _, user_headers = _create_user_and_headers(
        client, booking_db_session, email="canceller@example.com", role=UserRole.USER.value
    )
    event = _create_event(booking_db_session, total_seats=10, available_seats=10)

    booked = client.post(
        "/api/bookings",
        json={"event_id": event.id, "ticket_quantity": 4},
        headers=user_headers,
    )
    assert booked.status_code == 201
    booking_id = booked.json()["id"]

    booking_db_session.expire_all()
    assert booking_db_session.query(Event).filter_by(id=event.id).one().available_seats == 6

    # Cancel booking -> restores 4 seats once
    cancel_resp = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
    assert cancel_resp.status_code == 200
    cancel_data = cancel_resp.json()
    assert cancel_data["status"] == "CANCELLED"
    assert cancel_data["cancelled_at"] is not None

    booking_db_session.expire_all()
    assert booking_db_session.query(Event).filter_by(id=event.id).one().available_seats == 10

    # Duplicate cancellation rejected and seats NOT restored a second time
    dup_cancel = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
    assert dup_cancel.status_code == 409

    booking_db_session.expire_all()
    assert booking_db_session.query(Event).filter_by(id=event.id).one().available_seats == 10


def test_cancel_booking_rejects_other_user(client, booking_db_session):
    _, owner_headers = _create_user_and_headers(
        client, booking_db_session, email="realowner@example.com", role=UserRole.USER.value
    )
    _, intruder_headers = _create_user_and_headers(
        client, booking_db_session, email="intruder@example.com", role=UserRole.USER.value
    )
    event = _create_event(booking_db_session, total_seats=10)

    booked = client.post(
        "/api/bookings",
        json={"event_id": event.id, "ticket_quantity": 2},
        headers=owner_headers,
    )
    booking_id = booked.json()["id"]

    forbidden = client.post(f"/api/bookings/{booking_id}/cancel", headers=intruder_headers)
    assert forbidden.status_code == 403

    booking_db_session.expire_all()
    assert booking_db_session.query(Event).filter_by(id=event.id).one().available_seats == 8


def test_cancel_booking_rejects_after_event_starts(client, booking_db_session):
    _, user_headers = _create_user_and_headers(
        client, booking_db_session, email="started@example.com", role=UserRole.USER.value
    )
    event = _create_event(booking_db_session, total_seats=10, days_offset=2)

    booked = client.post(
        "/api/bookings",
        json={"event_id": event.id, "ticket_quantity": 2},
        headers=user_headers,
    )
    assert booked.status_code == 201
    booking_id = booked.json()["id"]

    # Simulate time passing so the event has already started
    event.event_date = datetime.now(timezone.utc) - timedelta(minutes=10)
    booking_db_session.commit()

    cancel_resp = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
    assert cancel_resp.status_code == 400

    booking_db_session.expire_all()
    assert booking_db_session.query(Event).filter_by(id=event.id).one().available_seats == 8


def test_concurrent_bookings_prevent_overselling(client, booking_db_env):
    session, _ = booking_db_env
    event = _create_event(session, event_code="EVT-CONC-1", total_seats=5, available_seats=5)
    event_id = event.id

    user_tokens = []
    for idx in range(10):
        _, headers = _create_user_and_headers(
            client, session, email=f"concurrent{idx}@example.com", role=UserRole.USER.value
        )
        user_tokens.append(headers)

    def attempt_booking(headers):
        thread_client = TestClient(app)
        return thread_client.post(
            "/api/bookings",
            json={"event_id": event_id, "ticket_quantity": 2},
            headers=headers,
        ).status_code

    with ThreadPoolExecutor(max_workers=10) as executor:
        statuses = list(executor.map(attempt_booking, user_tokens))

    # 5 seats available, 2 tickets per request -> at most 2 bookings can succeed (4 seats), 8 must be rejected (409)
    assert statuses.count(201) == 2
    assert statuses.count(409) == 8

    session.expire_all()
    final_event = session.query(Event).filter_by(id=event_id).one()
    assert final_event.available_seats == 1
