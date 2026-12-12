"""Routes for direct organizer-to-volunteer instructions."""

from typing import List
from fastapi import APIRouter, Depends, status
from app.dependencies import get_current_admin, get_current_volunteer
from app.models.user import UserResponse
from app.models.volunteer_message import (
    VolunteerMessageCreate,
    VolunteerMessageResponse,
    VolunteerMessageStatusUpdate,
)
from app.services.volunteer_message_service import VolunteerMessageService


router = APIRouter(tags=["Volunteer Instructions"])


@router.post(
    "/events/{event_id}/volunteer-messages",
    response_model=VolunteerMessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Send a direct instruction to a volunteer (Admin)",
)
async def send_volunteer_message(
    event_id: str,
    payload: VolunteerMessageCreate,
    admin: UserResponse = Depends(get_current_admin),
) -> VolunteerMessageResponse:
    return await VolunteerMessageService.send_message(event_id, payload, admin)


@router.get(
    "/events/{event_id}/volunteer-messages",
    response_model=List[VolunteerMessageResponse],
    summary="List direct instructions sent for an event (Admin)",
)
async def list_event_volunteer_messages(
    event_id: str,
    admin: UserResponse = Depends(get_current_admin),
) -> List[VolunteerMessageResponse]:
    return await VolunteerMessageService.list_event_messages(event_id, admin)


@router.get(
    "/volunteer/messages",
    response_model=List[VolunteerMessageResponse],
    summary="List direct instructions assigned to the current volunteer",
)
async def list_my_volunteer_messages(
    volunteer: UserResponse = Depends(get_current_volunteer),
) -> List[VolunteerMessageResponse]:
    return await VolunteerMessageService.list_my_messages(volunteer)


@router.patch(
    "/volunteer/messages/{message_id}",
    response_model=VolunteerMessageResponse,
    summary="Acknowledge or complete a direct instruction (Volunteer)",
)
async def update_volunteer_message_status(
    message_id: str,
    payload: VolunteerMessageStatusUpdate,
    volunteer: UserResponse = Depends(get_current_volunteer),
) -> VolunteerMessageResponse:
    return await VolunteerMessageService.update_message_status(
        message_id, payload, volunteer
    )
