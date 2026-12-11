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
def event_db_session(tmp_path):
    """Create an isolated temporary SQLite database session for each event test."""
    db_file = tmp_path / "events_test.db"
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
def client(event_db_session):
    """Return a FastAPI TestClient wired to the isolated temporary database."""
    return TestClient(app)


def _create_user_and_token(client: TestClient, db_session, *, email: str, role: str) -> str:
    user = User(
        full_name="Test Account",
        email=email,
        hashed_password=hash_password("StrongPass123!"),
        role=role,
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()

    resp = client.post(
        "/api/auth/login",
        json={"email": email, "password": "StrongPass123!"},
    )
    assert resp.status_code == 200
    return resp.json()["access_token"]


@pytest.fixture
def admin_headers(client, event_db_session):
    token = _create_user_and_token(
        client,
        event_db_session,
        email="admin@example.com",
        role=UserRole.ADMIN.value,
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def user_headers(client, event_db_session):
    token = _create_user_and_token(
        client,
        event_db_session,
        email="user@example.com",
        role=UserRole.USER.value,
    )
    return {"Authorization": f"Bearer {token}"}


def _future_iso(days: int = 10) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def _event_payload(**overrides):
    payload = {
        "event_code": "EVT-2027-001",
        "name": "Global Tech Summit",
        "description": "Annual engineering and AI conference.",
        "venue": "Grand Convention Center",
        "category": "Technology",
        "event_date": _future_iso(15),
        "ticket_price": 99.50,
        "total_seats": 200,
    }
    payload.update(overrides)
    return payload


def test_admin_can_create_event(client, admin_headers):
    response = client.post("/api/events", json=_event_payload(), headers=admin_headers)

    assert response.status_code == 201
    data = response.json()
    assert data["id"] > 0
    assert data["event_code"] == "EVT-2027-001"
    assert data["name"] == "Global Tech Summit"
    assert data["venue"] == "Grand Convention Center"
    assert data["category"] == "Technology"
    assert data["ticket_price"] == 99.50
    assert data["total_seats"] == 200
    assert data["available_seats"] == 200
    assert "created_at" in data
    assert "updated_at" in data


def test_unauthorized_user_cannot_create_update_or_delete_event(client, admin_headers, user_headers):
    # Unauthenticated request -> 401
    unauth = client.post("/api/events", json=_event_payload())
    assert unauth.status_code == 401

    # Standard user -> 403
    forbidden = client.post("/api/events", json=_event_payload(), headers=user_headers)
    assert forbidden.status_code == 403

    # Create as admin, then verify regular user cannot update or delete
    created = client.post("/api/events", json=_event_payload(), headers=admin_headers)
    assert created.status_code == 201
    event_id = created.json()["id"]

    update_forbidden = client.put(
        f"/api/events/{event_id}",
        json={"name": "Hijacked Event"},
        headers=user_headers,
    )
    assert update_forbidden.status_code == 403

    delete_forbidden = client.delete(f"/api/events/{event_id}", headers=user_headers)
    assert delete_forbidden.status_code == 403


def test_create_event_rejects_duplicate_event_code(client, admin_headers):
    first = client.post("/api/events", json=_event_payload(event_code="evt-dup-1"), headers=admin_headers)
    assert first.status_code == 201

    duplicate = client.post("/api/events", json=_event_payload(event_code="EVT-DUP-1"), headers=admin_headers)
    assert duplicate.status_code == 409


@pytest.mark.parametrize(
    "bad_overrides",
    [
        {"name": "   "},
        {"venue": ""},
        {"category": " "},
        {"event_code": "A"},
        {"ticket_price": -10.0},
        {"total_seats": 0},
        {"total_seats": -5},
        {"total_seats": 50, "available_seats": 51},
        {"total_seats": 50, "available_seats": -1},
        {"event_date": (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()},
    ],
)
def test_create_event_rejects_invalid_details(client, admin_headers, bad_overrides):
    response = client.post(
        "/api/events",
        json=_event_payload(**bad_overrides),
        headers=admin_headers,
    )
    assert response.status_code == 422


def test_admin_can_update_event_and_maintains_seat_consistency(client, admin_headers, event_db_session):
    created = client.post(
        "/api/events",
        json=_event_payload(total_seats=100, available_seats=80),
        headers=admin_headers,
    )
    assert created.status_code == 201
    event_id = created.json()["id"]

    # Increasing total_seats from 100 to 120 preserves the 20 booked seats -> 100 available
    update_ok = client.put(
        f"/api/events/{event_id}",
        json={"name": "Global Tech Summit 2.0", "total_seats": 120, "ticket_price": 125.0},
        headers=admin_headers,
    )
    assert update_ok.status_code == 200
    updated_data = update_ok.json()
    assert updated_data["name"] == "Global Tech Summit 2.0"
    assert updated_data["total_seats"] == 120
    assert updated_data["available_seats"] == 100
    assert updated_data["ticket_price"] == 125.0

    # Reducing total_seats below already booked seats (20) must be rejected
    inconsistent_seats = client.put(
        f"/api/events/{event_id}",
        json={"total_seats": 15},
        headers=admin_headers,
    )
    assert inconsistent_seats.status_code == 400

    # Setting available_seats > total_seats must be rejected
    exceed_seats = client.put(
        f"/api/events/{event_id}",
        json={"available_seats": 150},
        headers=admin_headers,
    )
    assert exceed_seats.status_code == 400

    # Updating to a past date must be rejected
    past_date = client.put(
        f"/api/events/{event_id}",
        json={"event_date": (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat()},
        headers=admin_headers,
    )
    assert past_date.status_code == 422

    # Duplicate event code on another event must be rejected
    other = client.post(
        "/api/events",
        json=_event_payload(event_code="EVT-OTHER-2"),
        headers=admin_headers,
    )
    assert other.status_code == 201
    dup_update = client.put(
        f"/api/events/{other.json()['id']}",
        json={"event_code": "EVT-2027-001"},
        headers=admin_headers,
    )
    assert dup_update.status_code == 409


def test_admin_can_delete_event(client, admin_headers):
    created = client.post("/api/events", json=_event_payload(), headers=admin_headers)
    event_id = created.json()["id"]

    delete_resp = client.delete(f"/api/events/{event_id}", headers=admin_headers)
    assert delete_resp.status_code == 200

    get_after = client.get(f"/api/events/{event_id}")
    assert get_after.status_code == 404


def test_list_upcoming_events_excludes_past_events(client, admin_headers, event_db_session):
    # Seed one past event directly in DB
    past_event = Event(
        event_code="EVT-PAST-001",
        name="Past Jazz Night",
        description="Already happened",
        venue="Old Hall",
        category="Music",
        event_date=datetime.now(timezone.utc) - timedelta(days=5),
        ticket_price=40.0,
        total_seats=50,
        available_seats=10,
    )
    event_db_session.add(past_event)
    event_db_session.commit()

    # Create one upcoming event via API
    client.post(
        "/api/events",
        json=_event_payload(event_code="EVT-UP-001", name="Future Jazz Night"),
        headers=admin_headers,
    )

    resp = client.get("/api/events")
    assert resp.status_code == 200
    body = resp.json()
    names = [item["name"] for item in body["items"]]
    assert "Future Jazz Night" in names
    assert "Past Jazz Night" not in names
    assert body["total"] == 1


def test_get_event_details_and_invalid_ids(client, admin_headers):
    created = client.post("/api/events", json=_event_payload(), headers=admin_headers)
    event_id = created.json()["id"]

    detail_resp = client.get(f"/api/events/{event_id}")
    assert detail_resp.status_code == 200
    assert detail_resp.json()["event_code"] == "EVT-2027-001"

    assert client.get("/api/events/99999").status_code == 404
    assert client.put("/api/events/99999", json={"name": "Nope"}, headers=admin_headers).status_code == 404
    assert client.delete("/api/events/99999", headers=admin_headers).status_code == 404
    assert client.get("/api/events/not-an-id").status_code == 422


def test_search_filter_sort_and_pagination(client, admin_headers):
    now = datetime.now(timezone.utc)
    events_data = [
        _event_payload(
            event_code="EVT-S1",
            name="AI Builders Conf",
            venue="Silicon Arena",
            category="Technology",
            event_date=(now + timedelta(days=5)).isoformat(),
            ticket_price=150.0,
        ),
        _event_payload(
            event_code="EVT-S2",
            name="Indie Rock Live",
            venue="Harmony Theater",
            category="Music",
            event_date=(now + timedelta(days=10)).isoformat(),
            ticket_price=50.0,
        ),
        _event_payload(
            event_code="EVT-S3",
            name="Cloud Native Day",
            venue="Metro Expo",
            category="Technology",
            event_date=(now + timedelta(days=20)).isoformat(),
            ticket_price=80.0,
        ),
        _event_payload(
            event_code="EVT-S4",
            name="Acoustic Evening",
            venue="Silicon Lounge",
            category="Music",
            event_date=(now + timedelta(days=30)).isoformat(),
            ticket_price=25.0,
        ),
    ]
    for payload in events_data:
        r = client.post("/api/events", json=payload, headers=admin_headers)
        assert r.status_code == 201

    # Search by name
    by_name = client.get("/api/events", params={"search": "builders"}).json()
    assert by_name["total"] == 1
    assert by_name["items"][0]["event_code"] == "EVT-S1"

    # Search by venue (matches both Silicon Arena and Silicon Lounge)
    by_venue = client.get("/api/events", params={"search": "silicon"}).json()
    assert by_venue["total"] == 2
    assert {item["event_code"] for item in by_venue["items"]} == {"EVT-S1", "EVT-S4"}

    # Explicit venue param
    explicit_venue = client.get("/api/events", params={"venue": "Harmony"}).json()
    assert explicit_venue["total"] == 1
    assert explicit_venue["items"][0]["event_code"] == "EVT-S2"

    # Filter by category
    tech_only = client.get("/api/events", params={"category": "technology"}).json()
    assert tech_only["total"] == 2
    assert {item["event_code"] for item in tech_only["items"]} == {"EVT-S1", "EVT-S3"}

    # Filter by date range
    date_filtered = client.get(
        "/api/events",
        params={
            "start_date": (now + timedelta(days=8)).isoformat(),
            "end_date": (now + timedelta(days=22)).isoformat(),
        },
    ).json()
    assert date_filtered["total"] == 2
    assert {item["event_code"] for item in date_filtered["items"]} == {"EVT-S2", "EVT-S3"}

    # Filter by price range
    price_filtered = client.get(
        "/api/events",
        params={"min_price": 40, "max_price": 100},
    ).json()
    assert price_filtered["total"] == 2
    assert {item["event_code"] for item in price_filtered["items"]} == {"EVT-S2", "EVT-S3"}

    # Sorting by ticket_price desc
    sorted_desc = client.get(
        "/api/events",
        params={"sort_by": "ticket_price", "sort_order": "desc"},
    ).json()
    prices = [item["ticket_price"] for item in sorted_desc["items"]]
    assert prices == [150.0, 80.0, 50.0, 25.0]

    # Pagination: page 1 and page 2 with page_size=2
    page1 = client.get(
        "/api/events",
        params={"sort_by": "ticket_price", "sort_order": "asc", "page": 1, "page_size": 2},
    ).json()
    page2 = client.get(
        "/api/events",
        params={"sort_by": "ticket_price", "sort_order": "asc", "page": 2, "page_size": 2},
    ).json()
    assert page1["total"] == 4
    assert page1["total_pages"] == 2
    assert [i["ticket_price"] for i in page1["items"]] == [25.0, 50.0]
    assert [i["ticket_price"] for i in page2["items"]] == [80.0, 150.0]
