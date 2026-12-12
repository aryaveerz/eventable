"""Service layer for direct organizer-to-volunteer instructions."""

from datetime import datetime, timezone
from typing import List
from app.database import supabase
from app.models.user import UserResponse
from app.models.volunteer_message import (
    VolunteerMessageCreate,
    VolunteerMessageResponse,
    VolunteerMessageStatusUpdate,
)
from app.utils.enums import UserRole
from app.utils.exceptions import DatabaseError, ResourceNotFoundError
from app.utils.validators import validate_uuid


class VolunteerMessageService:
    """Manages direct instructions sent by event admins to volunteers."""

    @staticmethod
    async def send_message(
        event_id: str,
        payload: VolunteerMessageCreate,
        admin: UserResponse,
    ) -> VolunteerMessageResponse:
        validate_uuid(event_id, "event_id")
        validate_uuid(payload.volunteer_id, "volunteer_id")
        try:
            event_res = (
                supabase.table("events")
                .select("id, title, organization_id")
                .eq("id", event_id)
                .eq("organization_id", admin.organization_id)
                .single()
                .execute()
            )
            if not event_res.data:
                raise ResourceNotFoundError("Event", event_id)

            vol_res = (
                supabase.table("profiles")
                .select("id, full_name, email, role, organization_id")
                .eq("id", payload.volunteer_id)
                .eq("organization_id", admin.organization_id)
                .eq("role", UserRole.VOLUNTEER.value)
                .single()
                .execute()
            )
            if not vol_res.data:
                raise ResourceNotFoundError("Volunteer", payload.volunteer_id)

            now_iso = datetime.now(timezone.utc).isoformat()
            insert_data = {
                "event_id": event_id,
                "organization_id": admin.organization_id,
                "sender_id": admin.id,
                "volunteer_id": payload.volunteer_id,
                "zone_label": payload.zone_label.strip() if payload.zone_label else None,
                "priority": payload.priority,
                "message": payload.message.strip(),
                "status": "UNREAD",
                "created_at": now_iso,
                "updated_at": now_iso,
            }
            res = supabase.table("volunteer_messages").insert(insert_data).execute()
            if not res.data:
                raise DatabaseError("Failed to send volunteer instruction")

            row = res.data[0]
            return VolunteerMessageResponse(
                **row,
                event_title=event_res.data.get("title"),
                volunteer_name=vol_res.data.get("full_name"),
                volunteer_email=vol_res.data.get("email"),
            )
        except (ResourceNotFoundError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to send volunteer instruction: {str(e)}")

    @staticmethod
    async def list_event_messages(
        event_id: str,
        admin: UserResponse,
    ) -> List[VolunteerMessageResponse]:
        validate_uuid(event_id, "event_id")
        try:
            event_res = (
                supabase.table("events")
                .select("id, title, organization_id")
                .eq("id", event_id)
                .eq("organization_id", admin.organization_id)
                .single()
                .execute()
            )
            if not event_res.data:
                raise ResourceNotFoundError("Event", event_id)

            res = (
                supabase.table("volunteer_messages")
                .select("*")
                .eq("event_id", event_id)
                .eq("organization_id", admin.organization_id)
                .order("created_at", desc=True)
                .execute()
            )
            rows = res.data or []
            vol_res = (
                supabase.table("profiles")
                .select("id, full_name, email")
                .eq("organization_id", admin.organization_id)
                .eq("role", UserRole.VOLUNTEER.value)
                .execute()
            )
            vol_map = {v["id"]: v for v in (vol_res.data or [])}
            event_title = event_res.data.get("title")
            return [
                VolunteerMessageResponse(
                    **row,
                    event_title=event_title,
                    volunteer_name=vol_map.get(row["volunteer_id"], {}).get("full_name"),
                    volunteer_email=vol_map.get(row["volunteer_id"], {}).get("email"),
                )
                for row in rows
            ]
        except ResourceNotFoundError:
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch volunteer instructions: {str(e)}")

    @staticmethod
    async def list_my_messages(
        volunteer: UserResponse,
    ) -> List[VolunteerMessageResponse]:
        try:
            res = (
                supabase.table("volunteer_messages")
                .select("*")
                .eq("volunteer_id", volunteer.id)
                .order("created_at", desc=True)
                .execute()
            )
            rows = res.data or []
            event_title_map = {}
            if rows:
                events_res = (
                    supabase.table("events")
                    .select("id, title")
                    .eq("organization_id", volunteer.organization_id)
                    .execute()
                )
                event_title_map = {
                    ev["id"]: ev.get("title") for ev in (events_res.data or [])
                }

            return [
                VolunteerMessageResponse(
                    **row,
                    event_title=event_title_map.get(row["event_id"]),
                    volunteer_name=volunteer.full_name,
                    volunteer_email=volunteer.email,
                )
                for row in rows
            ]
        except Exception as e:
            raise DatabaseError(f"Failed to fetch volunteer messages: {str(e)}")

    @staticmethod
    async def update_message_status(
        message_id: str,
        payload: VolunteerMessageStatusUpdate,
        volunteer: UserResponse,
    ) -> VolunteerMessageResponse:
        validate_uuid(message_id, "message_id")
        try:
            update_fields = {
                "status": payload.status,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            if payload.volunteer_reply is not None and payload.volunteer_reply.strip():
                update_fields["volunteer_reply"] = payload.volunteer_reply.strip()

            res = (
                supabase.table("volunteer_messages")
                .update(update_fields)
                .eq("id", message_id)
                .eq("volunteer_id", volunteer.id)
                .execute()
            )
            if not res.data:
                raise ResourceNotFoundError("VolunteerMessage", message_id)
            return VolunteerMessageResponse(
                **res.data[0],
                volunteer_name=volunteer.full_name,
                volunteer_email=volunteer.email,
            )
        except ResourceNotFoundError:
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to update instruction status: {str(e)}")
