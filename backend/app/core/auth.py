"""
Authentication stub for API endpoints.
Simple authentication for development purposes.
"""

from typing import Dict, Any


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