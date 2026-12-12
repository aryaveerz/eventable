"""
Pydantic models for user-related operations.

These models define the shape of data for user registration, authentication,
and profile management. We separate Create/Response/Update models to control
exactly what data is accepted and returned for each operation.
"""

from pydantic import BaseModel, EmailStr, Field, validator
from typing import Optional
from datetime import datetime
from app.utils.enums import UserRole


class UserBase(BaseModel):
    """Base user model with common fields."""
    
    email: EmailStr = Field(..., description="User's email address")
    full_name: Optional[str] = Field(None, max_length=200, description="Full name")


class UserCreate(UserBase):
    """
    Schema for public user registration (PUBLIC role only).
    """
    
    password: str = Field(
        ...,
        min_length=8,
        max_length=100,
        description="Password (min 8 characters)"
    )
    role: UserRole = Field(
        default=UserRole.PUBLIC,
        description="User role (public registration creates PUBLIC user accounts only)"
    )
    organization_id: Optional[str] = Field(
        None,
        description="Optional organization ID (unused for PUBLIC users)"
    )


class VolunteerCreate(UserBase):
    """
    Schema for an admin creating a volunteer account in their organization.
    """
    
    password: str = Field(
        ...,
        min_length=8,
        max_length=100,
        description="Initial password for the volunteer (min 8 characters)"
    )


class BulkVolunteerCreate(BaseModel):
    """Schema for an admin creating multiple volunteer accounts at once."""

    volunteers: list[VolunteerCreate] = Field(
        ...,
        min_length=1,
        max_length=100,
        description="List of volunteer accounts to create (1-100)",
    )


class UserLogin(BaseModel):
    """Schema for user login."""
    
    email: EmailStr = Field(..., description="User's email address")
    password: str = Field(..., description="User's password")


class UserResponse(UserBase):
    """
    Schema for user data returned to clients.
    
    Note: We NEVER return password hashes to clients.
    """
    
    id: str = Field(..., description="User's unique ID (UUID)")
    role: UserRole
    organization_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    """Schema for authentication token response."""
    
    access_token: str = Field(..., description="JWT access token")
    token_type: str = Field(default="bearer", description="Token type")
    user: UserResponse = Field(..., description="Authenticated user data")


class TokenData(BaseModel):
    """
    Schema for decoded JWT token payload.
    
    Used internally for validating tokens and extracting user information.
    """
    
    user_id: str
    email: str
    role: str
    organization_id: Optional[str] = None
