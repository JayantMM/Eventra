import math
from datetime import datetime
from typing import Literal

from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.datetime_utils import ensure_utc, utc_now
from app.models.event import Event
from app.schemas.event import EventCreate, EventUpdate, PaginatedEventResponse


class EventNotFoundError(Exception):
    """Raised when an event with the requested ID does not exist."""


class EventCodeAlreadyExistsError(Exception):
    """Raised when an event code already belongs to another event."""


class InvalidEventDataError(Exception):
    """Raised when an event update or query range violates consistency rules."""


SORTABLE_FIELDS = {
    "event_date": Event.event_date,
    "ticket_price": Event.ticket_price,
    "name": Event.name,
    "created_at": Event.created_at,
    "available_seats": Event.available_seats,
}


def get_event_by_id(db: Session, event_id: int) -> Event:
    """Fetch a single event by ID or raise EventNotFoundError."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if event is None:
        raise EventNotFoundError(f"Event with id {event_id} was not found")
    return event


def get_event_by_code(db: Session, event_code: str) -> Event | None:
    """Fetch an event by normalized uppercase event code."""
    normalized_code = event_code.strip().upper()
    return db.query(Event).filter(func.upper(Event.event_code) == normalized_code).first()


def create_event(db: Session, payload: EventCreate) -> Event:
    """Create a new event inside a database transaction."""
    if get_event_by_code(db, payload.event_code) is not None:
        raise EventCodeAlreadyExistsError(
            f"An event with code '{payload.event_code}' already exists"
        )

    event = Event(
        event_code=payload.event_code,
        name=payload.name,
        description=payload.description,
        venue=payload.venue,
        category=payload.category,
        event_date=payload.event_date,
        ticket_price=payload.ticket_price,
        total_seats=payload.total_seats,
        available_seats=payload.available_seats if payload.available_seats is not None else payload.total_seats,
    )
    db.add(event)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise EventCodeAlreadyExistsError(
            f"An event with code '{payload.event_code}' already exists"
        ) from exc

    db.refresh(event)
    return event


def _resolve_updated_seats(
    event: Event,
    new_total: int | None,
    new_available: int | None,
) -> tuple[int, int]:
    """Calculate and validate updated total and available seat counts."""
    booked_seats = event.total_seats - event.available_seats
    resolved_total = new_total if new_total is not None else event.total_seats

    if new_available is not None:
        if new_available < 0 or new_available > resolved_total:
            raise InvalidEventDataError(
                "Available seats must be between 0 and total seats"
            )
        return resolved_total, new_available

    if new_total is not None:
        computed_available = new_total - booked_seats
        if computed_available < 0:
            raise InvalidEventDataError(
                f"Total seats ({new_total}) cannot be less than already booked seats ({booked_seats})"
            )
        return resolved_total, computed_available

    return event.total_seats, event.available_seats


def update_event(db: Session, event_id: int, payload: EventUpdate) -> Event:
    """Update an existing event while enforcing code uniqueness and seat consistency."""
    event = get_event_by_id(db, event_id)
    update_data = payload.model_dump(exclude_unset=True)

    if "event_code" in update_data and update_data["event_code"] is not None:
        existing = get_event_by_code(db, update_data["event_code"])
        if existing is not None and existing.id != event.id:
            raise EventCodeAlreadyExistsError(
                f"An event with code '{update_data['event_code']}' already exists"
            )

    new_total = update_data.pop("total_seats", None)
    new_available = update_data.pop("available_seats", None)
    resolved_total, resolved_available = _resolve_updated_seats(
        event,
        new_total,
        new_available,
    )

    for field, value in update_data.items():
        if value is not None:
            setattr(event, field, value)

    event.total_seats = resolved_total
    event.available_seats = resolved_available
    event.updated_at = utc_now()

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise EventCodeAlreadyExistsError("Duplicate event code") from exc

    db.refresh(event)
    return event


def delete_event(db: Session, event_id: int) -> None:
    """Delete an existing event inside a database transaction."""
    event = get_event_by_id(db, event_id)
    db.delete(event)
    db.commit()


def list_events(
    db: Session,
    *,
    search: str | None = None,
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    include_past: bool = False,
    sort_by: Literal[
        "event_date",
        "ticket_price",
        "name",
        "created_at",
        "available_seats",
    ] = "event_date",
    sort_order: Literal["asc", "desc"] = "asc",
    page: int = 1,
    page_size: int = 10,
) -> PaginatedEventResponse:
    """List upcoming events with search, filters, sorting, and pagination."""
    if start_date is not None and end_date is not None:
        if ensure_utc(start_date) > ensure_utc(end_date):
            raise InvalidEventDataError("start_date cannot be later than end_date")

    if min_price is not None and max_price is not None and min_price > max_price:
        raise InvalidEventDataError("min_price cannot exceed max_price")

    query = db.query(Event)

    if not include_past:
        query = query.filter(Event.event_date >= utc_now())

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(or_(Event.name.ilike(term), Event.venue.ilike(term)))

    if name and name.strip():
        query = query.filter(Event.name.ilike(f"%{name.strip()}%"))

    if venue and venue.strip():
        query = query.filter(Event.venue.ilike(f"%{venue.strip()}%"))

    if category and category.strip():
        query = query.filter(func.lower(Event.category) == category.strip().lower())

    if start_date is not None:
        query = query.filter(Event.event_date >= ensure_utc(start_date))

    if end_date is not None:
        query = query.filter(Event.event_date <= ensure_utc(end_date))

    if min_price is not None:
        query = query.filter(Event.ticket_price >= min_price)

    if max_price is not None:
        query = query.filter(Event.ticket_price <= max_price)

    sort_column = SORTABLE_FIELDS[sort_by]
    order_expr = sort_column.desc() if sort_order == "desc" else sort_column.asc()
    query = query.order_by(order_expr, Event.id.asc())

    total = query.count()
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    offset = (page - 1) * page_size
    items = query.offset(offset).limit(page_size).all()

    return PaginatedEventResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )
