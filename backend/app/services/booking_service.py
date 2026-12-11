import secrets
from decimal import Decimal

from sqlalchemy import text, update
from sqlalchemy.orm import Session, joinedload

from app.core.datetime_utils import ensure_utc, utc_now
from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.schemas.booking import BookingCreate
from app.services.event_service import EventNotFoundError


class BookingNotFoundError(Exception):
    """Raised when the requested booking does not exist."""


class BookingAccessDeniedError(Exception):
    """Raised when a user attempts to access or cancel another user's booking."""


class InsufficientSeatsError(Exception):
    """Raised when an event does not have enough available seats."""


class EventAlreadyStartedError(Exception):
    """Raised when booking or cancelling for an event that has already started."""


class BookingAlreadyCancelledError(Exception):
    """Raised when attempting to cancel a booking that is already cancelled."""


def _begin_write_transaction(db: Session) -> None:
    """Release any prior read snapshot and acquire a write lock on SQLite."""
    if db.in_transaction():
        db.rollback()
    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "sqlite":
        db.execute(text("BEGIN IMMEDIATE"))


def _generate_unique_reference(db: Session) -> str:
    """Generate a unique human-readable booking reference."""
    for _ in range(10):
        candidate = f"EVT-{secrets.token_hex(4).upper()}"
        exists = (
            db.query(Booking.id)
            .filter(Booking.booking_reference == candidate)
            .first()
        )
        if exists is None:
            return candidate
    return f"EVT-{secrets.token_hex(6).upper()}"


def create_booking(db: Session, user_id: int, payload: BookingCreate) -> Booking:
    """Atomically reserve seats and create a confirmed booking."""
    _begin_write_transaction(db)
    try:
        bind = db.get_bind()
        event_query = db.query(Event).filter(Event.id == payload.event_id)
        if bind is not None and bind.dialect.name != "sqlite":
            event_query = event_query.with_for_update()

        event = event_query.first()
        if event is None:
            db.rollback()
            raise EventNotFoundError(f"Event with id {payload.event_id} was not found")

        now = utc_now()
        if ensure_utc(event.event_date) <= now:
            db.rollback()
            raise EventAlreadyStartedError(
                "Cannot book tickets for an event that has already started"
            )

        seat_update = (
            update(Event)
            .where(
                Event.id == event.id,
                Event.available_seats >= payload.ticket_quantity,
            )
            .values(
                available_seats=Event.available_seats - payload.ticket_quantity,
                updated_at=now,
            )
        )
        update_result = db.execute(seat_update)
        if update_result.rowcount != 1:
            db.rollback()
            raise InsufficientSeatsError(
                "Not enough available seats to complete this booking"
            )

        unit_price = Decimal(str(event.ticket_price)).quantize(Decimal("0.01"))
        total_price = (unit_price * payload.ticket_quantity).quantize(Decimal("0.01"))

        booking = Booking(
            booking_reference=_generate_unique_reference(db),
            user_id=user_id,
            event_id=event.id,
            ticket_quantity=payload.ticket_quantity,
            unit_price=unit_price,
            total_price=total_price,
            booked_at=now,
            status=BookingStatus.CONFIRMED.value,
        )
        db.add(booking)
        db.commit()
    except Exception:
        if db.in_transaction():
            db.rollback()
        raise

    return (
        db.query(Booking)
        .options(joinedload(Booking.event))
        .filter(Booking.id == booking.id)
        .one()
    )


def list_user_bookings(db: Session, user_id: int) -> list[Booking]:
    """Return all bookings belonging to a specific user, newest first."""
    return (
        db.query(Booking)
        .options(joinedload(Booking.event))
        .filter(Booking.user_id == user_id)
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
        .all()
    )


def get_user_booking(db: Session, booking_id: int, user_id: int) -> Booking:
    """Return a single booking after verifying ownership."""
    booking = (
        db.query(Booking)
        .options(joinedload(Booking.event))
        .filter(Booking.id == booking_id)
        .first()
    )
    if booking is None:
        raise BookingNotFoundError(f"Booking with id {booking_id} was not found")
    if booking.user_id != user_id:
        raise BookingAccessDeniedError("You do not have permission to access this booking")
    return booking


def cancel_booking(db: Session, booking_id: int, user_id: int) -> Booking:
    """Cancel a confirmed booking before event start and restore available seats once."""
    _begin_write_transaction(db)
    try:
        bind = db.get_bind()
        booking_query = (
            db.query(Booking)
            .options(joinedload(Booking.event))
            .filter(Booking.id == booking_id)
        )
        if bind is not None and bind.dialect.name != "sqlite":
            booking_query = booking_query.with_for_update()

        booking = booking_query.first()
        if booking is None:
            db.rollback()
            raise BookingNotFoundError(f"Booking with id {booking_id} was not found")

        if booking.user_id != user_id:
            db.rollback()
            raise BookingAccessDeniedError(
                "You do not have permission to cancel this booking"
            )

        if booking.status == BookingStatus.CANCELLED.value:
            db.rollback()
            raise BookingAlreadyCancelledError("This booking has already been cancelled")

        now = utc_now()
        if ensure_utc(booking.event.event_date) <= now:
            db.rollback()
            raise EventAlreadyStartedError(
                "Cannot cancel a booking after the event has started"
            )

        cancel_stmt = (
            update(Booking)
            .where(
                Booking.id == booking.id,
                Booking.status == BookingStatus.CONFIRMED.value,
            )
            .values(
                status=BookingStatus.CANCELLED.value,
                cancelled_at=now,
            )
        )
        cancel_result = db.execute(cancel_stmt)
        if cancel_result.rowcount != 1:
            db.rollback()
            raise BookingAlreadyCancelledError("This booking has already been cancelled")

        restore_stmt = (
            update(Event)
            .where(Event.id == booking.event_id)
            .values(
                available_seats=Event.available_seats + booking.ticket_quantity,
                updated_at=now,
            )
        )
        db.execute(restore_stmt)
        db.commit()
    except Exception:
        if db.in_transaction():
            db.rollback()
        raise

    db.expire_all()
    return (
        db.query(Booking)
        .options(joinedload(Booking.event))
        .filter(Booking.id == booking.id)
        .one()
    )
