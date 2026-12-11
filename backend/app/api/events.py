from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import require_admin
from app.database import get_db
from app.models.event import Event
from app.models.user import User
from app.schemas.event import (
    EventCreate,
    EventResponse,
    EventUpdate,
    MessageResponse,
    PaginatedEventResponse,
)
from app.services.event_service import (
    EventCodeAlreadyExistsError,
    EventNotFoundError,
    InvalidEventDataError,
    create_event,
    delete_event,
    get_event_by_id,
    list_events,
    update_event,
)

router = APIRouter(prefix="/api/events", tags=["Events"])


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new event (Admin only)",
)
def create_event_endpoint(
    payload: EventCreate,
    db: Session = Depends(get_db),
    _admin_user: User = Depends(require_admin),
) -> Event:
    """Create a new ticketed event. Requires administrator privileges."""
    try:
        return create_event(db, payload)
    except EventCodeAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc


@router.get(
    "",
    response_model=PaginatedEventResponse,
    summary="List, search, filter, sort, and paginate upcoming events",
)
def list_events_endpoint(
    search: str | None = Query(default=None, description="Search in event name or venue"),
    name: str | None = Query(default=None, description="Filter by event name"),
    venue: str | None = Query(default=None, description="Filter by venue"),
    category: str | None = Query(default=None, description="Filter by category"),
    start_date: datetime | None = Query(default=None, description="Filter events on or after this date"),
    end_date: datetime | None = Query(default=None, description="Filter events on or before this date"),
    min_price: float | None = Query(default=None, ge=0, description="Minimum ticket price"),
    max_price: float | None = Query(default=None, ge=0, description="Maximum ticket price"),
    include_past: bool = Query(default=False, description="Include past events if true"),
    sort_by: Literal[
        "event_date",
        "ticket_price",
        "name",
        "created_at",
        "available_seats",
    ] = Query(default="event_date"),
    sort_order: Literal["asc", "desc"] = Query(default="asc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
) -> PaginatedEventResponse:
    """Return upcoming events matching the provided search, filter, sort, and pagination options."""
    try:
        return list_events(
            db,
            search=search,
            name=name,
            venue=venue,
            category=category,
            start_date=start_date,
            end_date=end_date,
            min_price=min_price,
            max_price=max_price,
            include_past=include_past,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            page_size=page_size,
        )
    except InvalidEventDataError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.get(
    "/{event_id}",
    response_model=EventResponse,
    summary="Get event details by ID",
)
def get_event_endpoint(event_id: int, db: Session = Depends(get_db)) -> Event:
    """Fetch complete details for a single event."""
    try:
        return get_event_by_id(db, event_id)
    except EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.put(
    "/{event_id}",
    response_model=EventResponse,
    summary="Update an event (Admin only)",
)
def update_event_endpoint(
    event_id: int,
    payload: EventUpdate,
    db: Session = Depends(get_db),
    _admin_user: User = Depends(require_admin),
) -> Event:
    """Update an event's details while preserving seat consistency. Admin only."""
    try:
        return update_event(db, event_id, payload)
    except EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except EventCodeAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    except InvalidEventDataError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.delete(
    "/{event_id}",
    response_model=MessageResponse,
    summary="Delete an event (Admin only)",
)
def delete_event_endpoint(
    event_id: int,
    db: Session = Depends(get_db),
    _admin_user: User = Depends(require_admin),
) -> MessageResponse:
    """Delete an event by ID. Admin only."""
    try:
        delete_event(db, event_id)
    except EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    return MessageResponse(message="Event deleted successfully")
