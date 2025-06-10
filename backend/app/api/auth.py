"""
Authentication API routes for user authentication and session management.
"""

from datetime import datetime, timezone, timedelta
from typing import Optional
from fastapi import APIRouter, HTTPException, status, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
import uuid

from app.core.database import get_db
from app.core.auth import auth_manager, get_current_user_id, create_token_response
from app.models import UserSession

router = APIRouter(prefix="/auth", tags=["authentication"])


class LoginRequest(BaseModel):
    """Login request model."""
    username: str = Field(..., min_length=1, description="Username or email")
    password: str = Field(..., min_length=1, description="User password")


class LoginResponse(BaseModel):
    """Login response model."""
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user_id: str


class SessionResponse(BaseModel):
    """Session information response."""
    session_id: str
    user_id: Optional[str]
    expires_at: datetime
    last_accessed: datetime
    is_valid: bool


@router.post("/login", response_model=LoginResponse)
async def login(
    request: LoginRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Authenticate user and create access token.
    
    For now, this is a simplified implementation that accepts any credentials.
    In a production system, this would validate against a user database.
    """
    try:
        # TODO: Replace with actual user authentication
        # For now, create a mock user ID for any valid login
        if not request.username or not request.password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username and password are required"
            )
        
        # Generate a user ID based on username (temporary implementation)
        user_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, request.username))
        
        # Create session token
        session_token = auth_manager.create_session_token(user_id)
        
        # Store session in database
        session = UserSession(
            session_token=session_token,
            user_id=uuid.UUID(user_id),
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=auth_manager.access_token_expire_minutes)
        )
        
        db.add(session)
        await db.commit()
        
        # Create token response
        token_response = create_token_response(user_id, {"session_id": str(session.id)})
        
        return LoginResponse(
            access_token=token_response["access_token"],
            token_type=token_response["token_type"],
            expires_in=token_response["expires_in"],
            user_id=user_id
        )
        
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Login failed: {str(e)}"
        )


@router.post("/logout")
async def logout(
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db)
):
    """
    Logout user and invalidate session.
    """
    try:
        # Delete user sessions
        await db.execute(
            delete(UserSession).where(UserSession.user_id == uuid.UUID(user_id))
        )
        await db.commit()
        
        return {"message": "Successfully logged out"}
        
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Logout failed: {str(e)}"
        )


@router.get("/me")
async def get_current_user(
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db)
):
    """
    Get current user information.
    """
    try:
        # Get user sessions
        result = await db.execute(
            select(UserSession).where(
                UserSession.user_id == uuid.UUID(user_id),
                UserSession.expires_at > datetime.now(timezone.utc)
            ).order_by(UserSession.last_accessed.desc())
        )
        sessions = result.scalars().all()
        
        return {
            "user_id": user_id,
            "active_sessions": len(sessions),
            "last_accessed": sessions[0].last_accessed.isoformat() if sessions else None
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get user info: {str(e)}"
        )


@router.get("/sessions", response_model=list[SessionResponse])
async def get_user_sessions(
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all user sessions.
    """
    try:
        result = await db.execute(
            select(UserSession).where(UserSession.user_id == uuid.UUID(user_id))
            .order_by(UserSession.last_accessed.desc())
        )
        sessions = result.scalars().all()
        
        return [
            SessionResponse(
                session_id=str(session.id),
                user_id=str(session.user_id) if session.user_id else None,
                expires_at=session.expires_at,
                last_accessed=session.last_accessed,
                is_valid=session.is_valid
            )
            for session in sessions
        ]
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get sessions: {str(e)}"
        )


@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db)
):
    """
    Delete a specific session.
    """
    try:
        result = await db.execute(
            delete(UserSession).where(
                UserSession.id == uuid.UUID(session_id),
                UserSession.user_id == uuid.UUID(user_id)
            )
        )
        
        if result.rowcount == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Session not found"
            )
        
        await db.commit()
        return {"message": "Session deleted successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete session: {str(e)}"
        )


@router.get("/health")
async def auth_health_check():
    """
    Health check for authentication system.
    """
    return {
        "status": "healthy",
        "service": "authentication",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }