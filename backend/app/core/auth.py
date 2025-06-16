"""
Authentication stub for API endpoints.
Simple authentication for development purposes.
"""

from typing import Dict, Any, Optional
from fastapi import HTTPException, status, Depends, Header
import uuid


def get_current_user() -> Dict[str, Any]:
    """
    Stub function for getting current user.
    In production, this would validate JWT tokens and return user data.
    """
    return {
        "id": "demo_user",
        "username": "demo",
        "email": "demo@jware.trader"
    }


def get_current_user_id(authorization: Optional[str] = Header(None)) -> str:
    """
    Extract user ID from request headers.
    In production, this would validate JWT tokens and extract user ID.
    For development, returns a consistent demo user ID.
    """
    # In development, always return the same demo user ID
    # In production, this would:
    # 1. Parse the Authorization header
    # 2. Validate the JWT token
    # 3. Extract and return the user ID from the token
    
    if authorization and authorization.startswith("Bearer "):
        # Extract token and validate (stub implementation)
        token = authorization.split(" ")[1]
        if token == "demo_token":
            return str(uuid.UUID("12345678-1234-5678-9012-123456789012"))
    
    # For development, return demo user ID
    return str(uuid.UUID("12345678-1234-5678-9012-123456789012"))


def get_optional_user_id(authorization: Optional[str] = Header(None)) -> Optional[str]:
    """
    Extract user ID from request headers, but don't require authentication.
    Returns None if no valid authentication is provided.
    """
    try:
        return get_current_user_id(authorization)
    except HTTPException:
        return None


def verify_token(token: str) -> Dict[str, Any]:
    """
    Verify and decode JWT token.
    In production, this would use proper JWT validation.
    """
    # Stub implementation for development
    if token == "demo_token":
        return {
            "user_id": str(uuid.UUID("12345678-1234-5678-9012-123456789012")),
            "username": "demo",
            "email": "demo@jware.trader"
        }
    
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid authentication token"
    )