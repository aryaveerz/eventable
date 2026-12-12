"""
Supabase database client initialization.

This module provides a singleton Supabase client instance that's shared across
the entire application. We use the service role key (not anon key) because
backend operations need full database access regardless of RLS policies.
"""

from supabase import create_client, Client
from app.config import settings


def get_supabase_client() -> Client:
    """
    Create and return Supabase client with service role key.
    
    The service role key bypasses Row Level Security (RLS) policies, which is
    what we want for backend operations. We handle authorization in our business
    logic instead (checking organization_id, user roles, etc.).
    
    For frontend applications, use the anon key instead to enforce RLS.
    """
    return create_client(
        supabase_url=settings.SUPABASE_URL,
        supabase_key=settings.SUPABASE_SERVICE_KEY
    )


# Global Supabase client instance
# Initialized once when the module is imported
supabase: Client = get_supabase_client()


def test_connection() -> bool:
    """
    Test database connectivity.
    
    Returns True if connection is successful, False otherwise.
    Used for health checks and startup validation.
    """
    try:
        # Try to execute a simple query
        result = supabase.table("profiles").select("id").limit(1).execute()
        return True
    except Exception as e:
        print(f"Database connection failed: {str(e)}")
        return False
