"""
FastAPI dependencies for authentication and authorization.

Dependencies are reusable functions that run before route handlers to perform
authentication, authorization, and other common operations. This keeps route
handlers clean and focused on business logic.
"""

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import List
from app.services.auth_service import AuthService
from app.models.user import UserResponse, TokenData
from app.utils.enums import UserRole
from app.utils.exceptions import AuthenticationError, AuthorizationError


# HTTP Bearer token security scheme (expects "Authorization: Bearer <token>")
security = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
) -> UserResponse:
    """
    Dependency to get the currently authenticated user from JWT token.
    
    Usage:
        @router.get("/protected")
        async def protected_route(user: UserResponse = Depends(get_current_user)):
            return {"message": f"Hello {user.email}"}
    
    This dependency:
    1. Extracts token from Authorization header
    2. Verifies token signature and expiration
    3. Fetches user profile from database
    4. Returns user data or raises 401 error
    """
    try:
        token = credentials.credentials
        
        # Verify token and extract user data
        token_data: TokenData = AuthService.verify_token(token)
        
        # Fetch current user profile
        user = await AuthService.get_current_user(token_data.user_id)
        
        return user
    
    except AuthenticationError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(e),
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )


def require_role(allowed_roles: List[UserRole]):
    """
    Dependency factory for role-based access control.
    
    Usage:
        @router.post("/admin/events")
        async def create_event(
            user: UserResponse = Depends(require_role([UserRole.ADMIN]))
        ):
            # Only admins can reach this code
            ...
    
    This creates a dependency that:
    1. First calls get_current_user to authenticate
    2. Then checks if user's role is in allowed_roles
    3. Raises 403 Forbidden if not authorized
    """
    async def role_checker(
        user: UserResponse = Depends(get_current_user)
    ) -> UserResponse:
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required roles: {', '.join([r.value for r in allowed_roles])}"
            )
        return user
    
    return role_checker


async def get_current_admin(
    user: UserResponse = Depends(require_role([UserRole.ADMIN]))
) -> UserResponse:
    """
    Convenience dependency for admin-only routes.
    
    Usage:
        @router.post("/events")
        async def create_event(admin: UserResponse = Depends(get_current_admin)):
            # Only admins can create events
            ...
    """
    return user


async def get_current_volunteer(
    user: UserResponse = Depends(require_role([UserRole.VOLUNTEER]))
) -> UserResponse:
    """
    Convenience dependency for volunteer-only routes.
    
    Usage:
        @router.get("/my-tasks")
        async def get_my_tasks(volunteer: UserResponse = Depends(get_current_volunteer)):
            # Only volunteers can view their tasks
            ...
    """
    return user


async def get_current_admin_or_volunteer(
    user: UserResponse = Depends(require_role([UserRole.ADMIN, UserRole.VOLUNTEER]))
) -> UserResponse:
    """
    Convenience dependency for routes accessible by admins or volunteers.
    
    Usage:
        @router.get("/events/{event_id}")
        async def get_event(
            event_id: str,
            user: UserResponse = Depends(get_current_admin_or_volunteer)
        ):
            # Both admins and volunteers can view events
            ...
    """
    return user
