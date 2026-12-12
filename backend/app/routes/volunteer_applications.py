"""Routes for event volunteer application windows and applicant selection."""

from typing import List
from fastapi import APIRouter, Depends, status
from app.dependencies import get_current_admin
from app.models.user import UserResponse
from app.models.volunteer_application import (
    VolunteerApplicationCreate,
    VolunteerApplicationResponse,
    VolunteerApplicationSelectRequest,
    VolunteerApplicationSelectResponse,
    VolunteerFormConfigUpdate,
    VolunteerFormStatusResponse,
)
from app.services.volunteer_application_service import VolunteerApplicationService


router = APIRouter(tags=["Volunteer Applications"])


@router.get(
    "/public/events/{event_id}/volunteer-form",
    response_model=VolunteerFormStatusResponse,
    summary="Get public volunteer application window status",
)
async def get_public_volunteer_form(event_id: str) -> VolunteerFormStatusResponse:
    return await VolunteerApplicationService.get_public_form_status(event_id)


@router.post(
    "/public/events/{event_id}/volunteer-apply",
    response_model=VolunteerApplicationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a public volunteer application for an event",
)
async def apply_as_volunteer(
    event_id: str,
    payload: VolunteerApplicationCreate,
) -> VolunteerApplicationResponse:
    return await VolunteerApplicationService.submit_public_application(event_id, payload)


@router.get(
    "/events/{event_id}/volunteer-form",
    response_model=VolunteerFormStatusResponse,
    summary="Get event volunteer form settings (Admin)",
)
async def get_admin_volunteer_form(
    event_id: str,
    admin: UserResponse = Depends(get_current_admin),
) -> VolunteerFormStatusResponse:
    return await VolunteerApplicationService.get_admin_form_status(event_id, admin)


@router.put(
    "/events/{event_id}/volunteer-form",
    response_model=VolunteerFormStatusResponse,
    summary="Open, close, or schedule deadline for volunteer application form (Admin)",
)
async def update_volunteer_form(
    event_id: str,
    config: VolunteerFormConfigUpdate,
    admin: UserResponse = Depends(get_current_admin),
) -> VolunteerFormStatusResponse:
    return await VolunteerApplicationService.update_form_config(event_id, config, admin)


@router.get(
    "/events/{event_id}/volunteer-applications",
    response_model=List[VolunteerApplicationResponse],
    summary="List volunteer applications for an event (Admin)",
)
async def list_volunteer_applications(
    event_id: str,
    admin: UserResponse = Depends(get_current_admin),
) -> List[VolunteerApplicationResponse]:
    return await VolunteerApplicationService.list_applications(event_id, admin)


@router.post(
    "/events/{event_id}/volunteer-applications/{application_id}/select",
    response_model=VolunteerApplicationSelectResponse,
    summary="Select a volunteer applicant and create their volunteer credentials (Admin)",
)
async def select_volunteer_application(
    event_id: str,
    application_id: str,
    payload: VolunteerApplicationSelectRequest,
    admin: UserResponse = Depends(get_current_admin),
) -> VolunteerApplicationSelectResponse:
    return await VolunteerApplicationService.select_application(
        event_id, application_id, payload.password, admin
    )


@router.post(
    "/events/{event_id}/volunteer-applications/{application_id}/reject",
    response_model=VolunteerApplicationResponse,
    summary="Reject a volunteer applicant (Admin)",
)
async def reject_volunteer_application(
    event_id: str,
    application_id: str,
    admin: UserResponse = Depends(get_current_admin),
) -> VolunteerApplicationResponse:
    return await VolunteerApplicationService.reject_application(
        event_id, application_id, admin
    )
