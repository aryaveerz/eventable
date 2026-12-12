"""
Authentication service for user registration, login, and token management.

This service handles all authentication logic using Supabase Auth for user
management and JWT tokens. We use Supabase's built-in auth system because
it handles password hashing, email verification, and token refresh automatically.
"""

import uuid
from datetime import datetime, timedelta
from typing import List, Optional
from jose import JWTError, jwt
from app.database import supabase, get_supabase_client
from app.config import settings
from app.models.user import UserCreate, VolunteerCreate, BulkVolunteerCreate, UserLogin, UserResponse, TokenData
from app.utils.enums import UserRole
from app.utils.exceptions import (
    AuthenticationError,
    ResourceAlreadyExistsError,
    DatabaseError,
)


class AuthService:
    """Service class for authentication operations."""
    
    @staticmethod
    async def _create_user_with_profile(
        email: str,
        password: str,
        full_name: Optional[str],
        role: UserRole,
        organization_id: Optional[str],
    ) -> UserResponse:
        """Create a Supabase Auth user and matching profile row."""
        try:
            auth_response = supabase.auth.admin.create_user({
                "email": email,
                "password": password,
                "email_confirm": True,
            })

            if not auth_response.user:
                raise AuthenticationError("Failed to create user account")

            user_id = auth_response.user.id
            now_iso = datetime.utcnow().isoformat()
            profile_data = {
                "id": user_id,
                "email": email,
                "full_name": full_name,
                "role": role.value,
                "organization_id": organization_id,
                "created_at": now_iso,
                "updated_at": now_iso,
            }

            profile_response = supabase.table("profiles").insert(profile_data).execute()

            if not profile_response.data:
                raise DatabaseError("Failed to create user profile")

            return UserResponse(**profile_response.data[0])

        except Exception as e:
            if "already registered" in str(e).lower() or "duplicate" in str(e).lower():
                raise ResourceAlreadyExistsError(
                    "User",
                    detail="A user with this email already exists"
                )
            raise DatabaseError(f"Registration failed: {str(e)}")

    @staticmethod
    async def register_user(user_data: UserCreate) -> UserResponse:
        """
        Register a PUBLIC user account only.
        Public registration never creates ADMIN or VOLUNTEER accounts.
        """
        return await AuthService._create_user_with_profile(
            email=user_data.email,
            password=user_data.password,
            full_name=user_data.full_name,
            role=UserRole.PUBLIC,
            organization_id=None,
        )

    @staticmethod
    async def register_admin(user_data: UserCreate) -> UserResponse:
        """
        Register an ADMIN account with a backend-generated organization_id.
        """
        organization_id = str(uuid.uuid4())
        return await AuthService._create_user_with_profile(
            email=user_data.email,
            password=user_data.password,
            full_name=user_data.full_name,
            role=UserRole.ADMIN,
            organization_id=organization_id,
        )

    @staticmethod
    async def create_volunteer(
        admin: UserResponse,
        volunteer_data: VolunteerCreate,
    ) -> UserResponse:
        """
        Create a VOLUNTEER account inside the authenticated admin's organization.
        """
        return await AuthService._create_user_with_profile(
            email=volunteer_data.email,
            password=volunteer_data.password,
            full_name=volunteer_data.full_name,
            role=UserRole.VOLUNTEER,
            organization_id=admin.organization_id,
        )

    @staticmethod
    async def create_volunteers_bulk(
        admin: UserResponse,
        payload: BulkVolunteerCreate,
    ) -> List[UserResponse]:
        """Create multiple VOLUNTEER accounts inside the admin's organization."""
        created: List[UserResponse] = []
        for item in payload.volunteers:
            volunteer = await AuthService.create_volunteer(admin, item)
            created.append(volunteer)
        return created
    
    @staticmethod
    async def login_user(credentials: UserLogin) -> dict:
        """
        Authenticate user and return JWT token.
        
        Process:
        1. Verify credentials with Supabase Auth
        2. Fetch user profile with role
        3. Generate custom JWT token with user data
        4. Return token + user profile
        
        We generate our own JWT instead of using Supabase's token because
        we want full control over token payload and expiration.
        """
        try:
            # Use an isolated client for password sign-in so the shared service_role client is never mutated
            auth_client = get_supabase_client()
            auth_response = auth_client.auth.sign_in_with_password({
                "email": credentials.email,
                "password": credentials.password,
            })
            
            if not auth_response.user:
                raise AuthenticationError("Invalid email or password")
            
            user_id = auth_response.user.id
            
            # Fetch user profile
            profile_response = supabase.table("profiles")\
                .select("*")\
                .eq("id", user_id)\
                .single()\
                .execute()
            
            if not profile_response.data:
                raise AuthenticationError("User profile not found")
            
            profile = profile_response.data
            
            # Generate JWT token with user data
            access_token = AuthService._create_access_token({
                "user_id": profile["id"],
                "email": profile["email"],
                "role": profile["role"],
                "organization_id": profile.get("organization_id"),
            })
            
            return {
                "access_token": access_token,
                "token_type": "bearer",
                "user": UserResponse(**profile),
            }
        
        except AuthenticationError:
            raise
        except Exception as e:
            raise AuthenticationError(f"Login failed: {str(e)}")
    
    @staticmethod
    def _create_access_token(data: dict) -> str:
        """
        Create JWT access token.
        
        The token contains user_id, email, role, and organization_id.
        It expires after ACCESS_TOKEN_EXPIRE_MINUTES (default: 7 days).
        """
        to_encode = data.copy()
        expire = datetime.utcnow() + timedelta(
            minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
        )
        to_encode.update({"exp": expire})
        
        encoded_jwt = jwt.encode(
            to_encode,
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM
        )
        return encoded_jwt
    
    @staticmethod
    def verify_token(token: str) -> TokenData:
        """
        Verify and decode JWT token.
        
        Returns TokenData with user information if token is valid.
        Raises AuthenticationError if token is invalid or expired.
        """
        try:
            payload = jwt.decode(
                token,
                settings.SECRET_KEY,
                algorithms=[settings.ALGORITHM]
            )
            
            user_id: str = payload.get("user_id")
            email: str = payload.get("email")
            role: str = payload.get("role")
            
            if user_id is None or email is None:
                raise AuthenticationError("Invalid token payload")
            
            return TokenData(
                user_id=user_id,
                email=email,
                role=role,
                organization_id=payload.get("organization_id")
            )
        
        except JWTError:
            raise AuthenticationError("Invalid or expired token")
    
    @staticmethod
    async def get_current_user(user_id: str) -> UserResponse:
        """
        Fetch current user profile by ID.
        
        Used after token verification to get fresh user data.
        """
        try:
            response = supabase.table("profiles")\
                .select("*")\
                .eq("id", user_id)\
                .single()\
                .execute()
            
            if not response.data:
                raise AuthenticationError("User not found")
            
            return UserResponse(**response.data)
        
        except Exception as e:
            raise AuthenticationError(f"Failed to fetch user: {str(e)}")

    @staticmethod
    async def list_volunteers_by_organization(organization_id: Optional[str]) -> List[UserResponse]:
        """
        Fetch all volunteers belonging to the given organization.

        Returns an empty list if organization_id is None.
        """
        if not organization_id:
            return []

        try:
            response = supabase.table("profiles")\
                .select("*")\
                .eq("organization_id", organization_id)\
                .eq("role", UserRole.VOLUNTEER.value)\
                .order("full_name")\
                .execute()

            return [UserResponse(**row) for row in (response.data or [])]
        except Exception as e:
            raise DatabaseError(f"Failed to fetch volunteers: {str(e)}")
