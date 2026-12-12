"""Service layer for event volunteer application windows and applicant selection."""

from datetime import datetime, timezone
from typing import List, Optional
from app.database import supabase
from app.models.user import UserResponse, VolunteerCreate
from app.models.volunteer_application import (
    VolunteerApplicationCreate,
    VolunteerApplicationResponse,
    VolunteerApplicationSelectResponse,
    VolunteerFormConfigUpdate,
    VolunteerFormStatusResponse,
)
from app.services.auth_service import AuthService
from app.utils.enums import EventStatus, UserRole
from app.utils.exceptions import (
    DatabaseError,
    ResourceAlreadyExistsError,
    ResourceNotFoundError,
    ValidationError,
)
from app.utils.validators import validate_uuid


def _parse_iso_datetime(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    normalized = value.replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _compute_accepting(is_open: bool, closes_at: Optional[datetime]) -> bool:
    if not is_open:
        return False
    if closes_at is None:
        return True
    return datetime.now(timezone.utc) < closes_at


class VolunteerApplicationService:
    """Manages per-event volunteer application windows and submissions."""

    @staticmethod
    async def get_public_form_status(event_id: str) -> VolunteerFormStatusResponse:
        validate_uuid(event_id, "event_id")
        try:
            res = (
                supabase.table("events")
                .select("id, status, volunteer_form_open, volunteer_form_closes_at")
                .eq("id", event_id)
                .eq("status", EventStatus.PUBLISHED.value)
                .single()
                .execute()
            )
            if not res.data:
                raise ResourceNotFoundError("Event", event_id)

            is_open = bool(res.data.get("volunteer_form_open", False))
            closes_at = _parse_iso_datetime(res.data.get("volunteer_form_closes_at"))
            return VolunteerFormStatusResponse(
                event_id=event_id,
                is_open=is_open,
                closes_at=closes_at,
                is_accepting_applications=_compute_accepting(is_open, closes_at),
            )
        except ResourceNotFoundError:
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch volunteer form status: {str(e)}")

    @staticmethod
    async def submit_public_application(
        event_id: str,
        payload: VolunteerApplicationCreate,
    ) -> VolunteerApplicationResponse:
        validate_uuid(event_id, "event_id")
        try:
            event_res = (
                supabase.table("events")
                .select(
                    "id, organization_id, status, volunteer_form_open, volunteer_form_closes_at"
                )
                .eq("id", event_id)
                .eq("status", EventStatus.PUBLISHED.value)
                .single()
                .execute()
            )
            if not event_res.data:
                raise ResourceNotFoundError("Event", event_id)

            event = event_res.data
            is_open = bool(event.get("volunteer_form_open", False))
            closes_at = _parse_iso_datetime(event.get("volunteer_form_closes_at"))
            if not _compute_accepting(is_open, closes_at):
                raise ValidationError(
                    "Volunteer applications for this event are currently closed."
                )

            now_iso = datetime.now(timezone.utc).isoformat()
            insert_data = {
                "event_id": event_id,
                "organization_id": event["organization_id"],
                "full_name": payload.full_name.strip(),
                "email": payload.email.lower(),
                "phone": payload.phone.strip() if payload.phone else None,
                "availability_notes": (
                    payload.availability_notes.strip()
                    if payload.availability_notes
                    else None
                ),
                "status": "PENDING",
                "created_at": now_iso,
                "updated_at": now_iso,
            }
            res = supabase.table("volunteer_applications").insert(insert_data).execute()
            if not res.data:
                raise DatabaseError("Failed to submit volunteer application")

            return VolunteerApplicationResponse(**res.data[0])
        except (ResourceNotFoundError, ValidationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to submit volunteer application: {str(e)}")

    @staticmethod
    async def _require_admin_event(event_id: str, admin: UserResponse) -> dict:
        validate_uuid(event_id, "event_id")
        try:
            res = (
                supabase.table("events")
                .select("*")
                .eq("id", event_id)
                .eq("organization_id", admin.organization_id)
                .limit(1)
                .execute()
            )
        except Exception as e:
            raise DatabaseError(f"Failed to look up event: {str(e)}")
        if not res.data:
            raise ResourceNotFoundError("Event", event_id)
        return res.data[0]

    @staticmethod
    async def get_admin_form_status(
        event_id: str, admin: UserResponse
    ) -> VolunteerFormStatusResponse:
        event = await VolunteerApplicationService._require_admin_event(event_id, admin)
        is_open = bool(event.get("volunteer_form_open", False))
        closes_at = _parse_iso_datetime(event.get("volunteer_form_closes_at"))
        return VolunteerFormStatusResponse(
            event_id=event_id,
            is_open=is_open,
            closes_at=closes_at,
            is_accepting_applications=_compute_accepting(is_open, closes_at),
        )

    @staticmethod
    async def update_form_config(
        event_id: str,
        config: VolunteerFormConfigUpdate,
        admin: UserResponse,
    ) -> VolunteerFormStatusResponse:
        await VolunteerApplicationService._require_admin_event(event_id, admin)
        try:
            update_data = {
                "volunteer_form_open": config.is_open,
                "volunteer_form_closes_at": (
                    config.closes_at.isoformat() if config.closes_at else None
                ),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            res = (
                supabase.table("events")
                .update(update_data)
                .eq("id", event_id)
                .eq("organization_id", admin.organization_id)
                .execute()
            )
            if not res.data:
                raise ResourceNotFoundError("Event", event_id)

            updated = res.data[0]
            is_open = bool(updated.get("volunteer_form_open", False))
            closes_at = _parse_iso_datetime(updated.get("volunteer_form_closes_at"))
            return VolunteerFormStatusResponse(
                event_id=event_id,
                is_open=is_open,
                closes_at=closes_at,
                is_accepting_applications=_compute_accepting(is_open, closes_at),
            )
        except ResourceNotFoundError:
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to update volunteer form settings: {str(e)}")

    @staticmethod
    async def list_applications(
        event_id: str, admin: UserResponse
    ) -> List[VolunteerApplicationResponse]:
        await VolunteerApplicationService._require_admin_event(event_id, admin)
        try:
            res = (
                supabase.table("volunteer_applications")
                .select("*")
                .eq("event_id", event_id)
                .eq("organization_id", admin.organization_id)
                .order("created_at", desc=True)
                .execute()
            )
            return [VolunteerApplicationResponse(**row) for row in (res.data or [])]
        except Exception as e:
            raise DatabaseError(f"Failed to fetch volunteer applications: {str(e)}")

    @staticmethod
    async def select_application(
        event_id: str,
        application_id: str,
        password: str,
        admin: UserResponse,
    ) -> VolunteerApplicationSelectResponse:
        await VolunteerApplicationService._require_admin_event(event_id, admin)
        validate_uuid(application_id, "application_id")
        try:
            app_res = (
                supabase.table("volunteer_applications")
                .select("*")
                .eq("id", application_id)
                .eq("event_id", event_id)
                .eq("organization_id", admin.organization_id)
                .single()
                .execute()
            )
            if not app_res.data:
                raise ResourceNotFoundError("VolunteerApplication", application_id)

            application = app_res.data
            try:
                volunteer = await AuthService.create_volunteer(
                    admin,
                    VolunteerCreate(
                        email=application["email"],
                        full_name=application["full_name"],
                        password=password,
                    ),
                )
            except ResourceAlreadyExistsError:
                existing = (
                    supabase.table("profiles")
                    .select("*")
                    .eq("email", application["email"])
                    .eq("organization_id", admin.organization_id)
                    .eq("role", UserRole.VOLUNTEER.value)
                    .single()
                    .execute()
                )
                if not existing.data:
                    raise
                volunteer = UserResponse(**existing.data)

            updated_res = (
                supabase.table("volunteer_applications")
                .update(
                    {
                        "status": "SELECTED",
                        "updated_at": datetime.now(timezone.utc).isoformat(),
                    }
                )
                .eq("id", application_id)
                .execute()
            )
            if not updated_res.data:
                raise DatabaseError("Failed to update application status")

            return VolunteerApplicationSelectResponse(
                application=VolunteerApplicationResponse(**updated_res.data[0]),
                volunteer=volunteer,
            )
        except (ResourceNotFoundError, ResourceAlreadyExistsError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to select volunteer applicant: {str(e)}")

    @staticmethod
    async def reject_application(
        event_id: str,
        application_id: str,
        admin: UserResponse,
    ) -> VolunteerApplicationResponse:
        await VolunteerApplicationService._require_admin_event(event_id, admin)
        validate_uuid(application_id, "application_id")
        try:
            updated_res = (
                supabase.table("volunteer_applications")
                .update(
                    {
                        "status": "REJECTED",
                        "updated_at": datetime.now(timezone.utc).isoformat(),
                    }
                )
                .eq("id", application_id)
                .eq("event_id", event_id)
                .eq("organization_id", admin.organization_id)
                .execute()
            )
            if not updated_res.data:
                raise ResourceNotFoundError("VolunteerApplication", application_id)
            return VolunteerApplicationResponse(**updated_res.data[0])
        except ResourceNotFoundError:
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to reject volunteer applicant: {str(e)}")
