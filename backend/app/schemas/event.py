from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.datetime_utils import ensure_utc, utc_now


def _require_non_blank(value: str, field_label: str, min_length: int) -> str:
    cleaned = value.strip()
    if len(cleaned) < min_length:
        raise ValueError(f"{field_label} must be at least {min_length} non-space characters")
    return cleaned


class EventCreate(BaseModel):
    """Schema for creating a new event (admin only)."""

    event_code: str = Field(..., min_length=2, max_length=50)
    name: str = Field(..., min_length=2, max_length=200)
    description: str = Field(default="", max_length=2000)
    venue: str = Field(..., min_length=2, max_length=200)
    category: str = Field(..., min_length=2, max_length=100)
    event_date: datetime
    ticket_price: float = Field(..., ge=0)
    total_seats: int = Field(..., gt=0)
    available_seats: int | None = Field(default=None, ge=0)

    @field_validator("event_code")
    @classmethod
    def normalize_event_code(cls, value: str) -> str:
        return _require_non_blank(value, "Event code", 2).upper()

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _require_non_blank(value, "Event name", 2)

    @field_validator("venue")
    @classmethod
    def validate_venue(cls, value: str) -> str:
        return _require_non_blank(value, "Venue", 2)

    @field_validator("category")
    @classmethod
    def validate_category(cls, value: str) -> str:
        return _require_non_blank(value, "Category", 2)

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str) -> str:
        return value.strip()

    @field_validator("event_date")
    @classmethod
    def validate_future_event_date(cls, value: datetime) -> datetime:
        normalized = ensure_utc(value)
        if normalized <= utc_now():
            raise ValueError("Event date must be in the future")
        return normalized

    @model_validator(mode="after")
    def validate_seat_availability(self) -> "EventCreate":
        if self.available_seats is None:
            self.available_seats = self.total_seats
        elif self.available_seats > self.total_seats:
            raise ValueError("Available seats cannot exceed total seats")
        return self


class EventUpdate(BaseModel):
    """Schema for updating an existing event (admin only)."""

    event_code: str | None = Field(default=None, min_length=2, max_length=50)
    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    venue: str | None = Field(default=None, min_length=2, max_length=200)
    category: str | None = Field(default=None, min_length=2, max_length=100)
    event_date: datetime | None = None
    ticket_price: float | None = Field(default=None, ge=0)
    total_seats: int | None = Field(default=None, gt=0)
    available_seats: int | None = Field(default=None, ge=0)

    @field_validator("event_code")
    @classmethod
    def normalize_event_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _require_non_blank(value, "Event code", 2).upper()

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _require_non_blank(value, "Event name", 2)

    @field_validator("venue")
    @classmethod
    def validate_venue(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _require_non_blank(value, "Venue", 2)

    @field_validator("category")
    @classmethod
    def validate_category(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _require_non_blank(value, "Category", 2)

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None

    @field_validator("event_date")
    @classmethod
    def validate_future_event_date(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        normalized = ensure_utc(value)
        if normalized <= utc_now():
            raise ValueError("Event date must be in the future")
        return normalized

    @model_validator(mode="after")
    def validate_seat_pair(self) -> "EventUpdate":
        if (
            self.total_seats is not None
            and self.available_seats is not None
            and self.available_seats > self.total_seats
        ):
            raise ValueError("Available seats cannot exceed total seats")
        return self


class EventResponse(BaseModel):
    """Public event representation returned by API endpoints."""

    id: int
    event_code: str
    name: str
    description: str
    venue: str
    category: str
    event_date: datetime
    ticket_price: float
    total_seats: int
    available_seats: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @field_validator("event_date", "created_at", "updated_at", mode="before")
    @classmethod
    def normalize_timestamps(cls, value: datetime) -> datetime:
        if isinstance(value, datetime):
            return ensure_utc(value)
        return value


class PaginatedEventResponse(BaseModel):
    """Paginated listing of events with metadata."""

    items: list[EventResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class MessageResponse(BaseModel):
    """Simple confirmation message response."""

    message: str
