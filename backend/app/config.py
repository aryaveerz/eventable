"""
Application configuration management using Pydantic Settings.

This module loads and validates environment variables, ensuring all required
configuration is present before the application starts. We use Pydantic's
BaseSettings for type-safe configuration with automatic .env file loading.
"""

from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    """
    Application settings loaded from environment variables.
    
    All settings are validated at startup. If required settings are missing
    or invalid, the application will fail to start with a clear error message.
    This prevents runtime errors from configuration issues.
    """
    
    # Application Settings
    APP_NAME: str = "EventAble"
    DEBUG: bool = True
    API_VERSION: str = "v1"
    
    # Security Settings
    SECRET_KEY: str  # Required - used for JWT token signing
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080  # 7 days
    
    # Supabase Configuration
    SUPABASE_URL: str  # Required
    SUPABASE_ANON_KEY: str  # Required - public key for client-side auth
    SUPABASE_SERVICE_KEY: str  # Required - backend-only key with full access
    DATABASE_URL: str  # Required - PostgreSQL connection string
    
    # AI Configuration
    GEMINI_API_KEY: str  # Required for Phase 5
    GEMINI_MODEL: str = "gemini-pro"
    
    # CORS Settings
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:3000"
    
    # File Upload Settings
    MAX_UPLOAD_SIZE: int = 5242880  # 5MB in bytes
    ALLOWED_FILE_TYPES: str = "image/jpeg,image/png,image/webp"
    UPLOAD_BUCKET: str = "verification-photos"
    
    @property
    def allowed_origins_list(self) -> List[str]:
        """Convert comma-separated CORS origins to list."""
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",")]
    
    @property
    def allowed_file_types_list(self) -> List[str]:
        """Convert comma-separated file types to list."""
        return [ft.strip() for ft in self.ALLOWED_FILE_TYPES.split(",")]
    
    class Config:
        env_file = ".env"
        case_sensitive = True


# Global settings instance
# This is instantiated once when the module is imported
settings = Settings()
