"""
Authentication routes for user registration, login, and profile management.

These endpoints handle user authentication without requiring existing authentication,
except for the /me endpoint which returns the current user's profile.
"""

from typing import List
from fastapi import APIRouter, Depends, status
from app.models.user import UserCreate, VolunteerCreate, BulkVolunteerCreate, UserLogin, UserResponse, TokenResponse
from app.services.auth_service import AuthService
from app.dependencies import get_current_user, get_current_admin


router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new public user",
)
async def register(user_data: UserCreate) -> UserResponse:
    """Register a PUBLIC user account (never ADMIN or VOLUNTEER)."""
    return await AuthService.register_user(user_data)


@router.post(
    "/admin/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new organizer (ADMIN) account",
)
async def register_admin(user_data: UserCreate) -> UserResponse:
    """Register an ADMIN account with a backend-generated organization_id."""
    return await AuthService.register_admin(user_data)


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Login and get access token",
)
async def login(credentials: UserLogin) -> TokenResponse:
    """
    Authenticate user and return JWT access token.
    
    **Process:**
    1. Verifies email and password with Supabase Auth
    2. Fetches user profile with role and organization
    3. Generates JWT token (valid for 7 days by default)
    4. Returns token and user profile
    
    **Example Request:**
    ```json
    {
        "email": "admin@eventable.com",
        "password": "SecurePass123!"
    }
    ```
    
    **Example Response:**
    ```json
    {
        "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        "token_type": "bearer",
        "user": {
            "id": "uuid",
            "email": "admin@eventable.com",
            "full_name": "John Admin",
            "role": "ADMIN",
            "organization_id": "uuid",
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T00:00:00Z"
        }
    }
    ```
    
    **Using the Token:**
    Include in Authorization header for protected endpoints:
    ```
    Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
    ```
    """
    return await AuthService.login_user(credentials)


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get current user profile",
)
async def get_me(current_user: UserResponse = Depends(get_current_user)) -> UserResponse:
    """
    Get the authenticated user's profile.
    
    **Authentication Required:** Yes (Bearer token)
    
    This endpoint is useful for:
    - Verifying token validity
    - Getting fresh user data (role, organization)
    - Frontend initialization (fetch user on page load)
    
    **Example Request:**
    ```
    GET /api/v1/auth/me
    Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
    ```
    
    **Returns:** Current user's profile
    """
    return current_user


@router.post(
    "/volunteers",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a volunteer account in the admin's organization",
)
async def create_volunteer(
    volunteer_data: VolunteerCreate,
    admin: UserResponse = Depends(get_current_admin),
) -> UserResponse:
    """
    Create a volunteer account inside the authenticated admin's organization.

    **Authentication Required:** Yes (Admin Bearer token)
    """
    return await AuthService.create_volunteer(admin, volunteer_data)


@router.post(
    "/volunteers/bulk",
    response_model=List[UserResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Create multiple volunteer accounts in the admin's organization",
)
async def create_volunteers_bulk(
    payload: BulkVolunteerCreate,
    admin: UserResponse = Depends(get_current_admin),
) -> List[UserResponse]:
    """Create up to 100 volunteer accounts in the authenticated admin's organization."""
    return await AuthService.create_volunteers_bulk(admin, payload)


@router.get(
    "/volunteers",
    response_model=List[UserResponse],
    summary="List organization volunteers",
)
async def list_volunteers(
    admin: UserResponse = Depends(get_current_admin),
) -> List[UserResponse]:
    """
    List all volunteers in the authenticated admin's organization.

    **Authentication Required:** Yes (Admin Bearer token)
    """
    return await AuthService.list_volunteers_by_organization(admin.organization_id)
