"""Input validation helpers."""

from uuid import UUID
from app.utils.exceptions import ValidationError


def validate_uuid(value: str, field_name: str = "id") -> str:
    """Validate that a string is a valid UUID, raising ValidationError if not."""
    try:
        UUID(str(value))
        return str(value)
    except (ValueError, AttributeError, TypeError):
        raise ValidationError(f"Invalid UUID format for {field_name}: {value}")
