from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, StrictInt, model_validator

from app.core.datetime_utils import ensure_utc


class BookingCreate(BaseModel):
    """Schema for creating a ticket booking."""

    event_id: int = Field(..., gt=0)
    ticket_quantity: StrictInt = Field(..., ge=1)


class BookingResponse(BaseModel):
    """Booking confirmation and history response including event summary."""

    id: int
    booking_reference: str
    user_id: int
    event_id: int
    event_name: str
    event_date: datetime
    venue: str
    ticket_quantity: int
    unit_price: float
    total_price: float
    booked_at: datetime
    status: str
    cancelled_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="before")
    @classmethod
    def extract_event_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            return data
        event = getattr(data, "event", None)
        if event is None:
            return data
        return {
            "id": data.id,
            "booking_reference": data.booking_reference,
            "user_id": data.user_id,
            "event_id": data.event_id,
            "event_name": event.name,
            "event_date": ensure_utc(event.event_date),
            "venue": event.venue,
            "ticket_quantity": data.ticket_quantity,
            "unit_price": float(data.unit_price),
            "total_price": float(data.total_price),
            "booked_at": ensure_utc(data.booked_at),
            "status": data.status,
            "cancelled_at": ensure_utc(data.cancelled_at) if data.cancelled_at else None,
        }
