"""
Authentication middleware and utilities for JWT token handling.
"""

from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import HTTPException, status, Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import structlog

from app.core.config import settings

logger = structlog.get_logger()

# Password hashing context
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# HTTP Bearer token scheme
security = HTTPBearer()


class AuthenticationError(Exception):
    """Custom authentication error."""
    pass


class AuthManager:
    """Authentication manager for handling JWT tokens and user authentication."""
    
    def __init__(self):
        self.secret_key = settings.SECRET_KEY
        self.algorithm = settings.ALGORITHM
        self.access_token_expire_minutes = settings.ACCESS_TOKEN_EXPIRE_MINUTES
    
    def create_access_token(self, data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
        """Create a new JWT access token."""
        to_encode = data.copy()
        
        if expires_delta:
            expire = datetime.now(timezone.utc) + expires_delta
        else:
            expire = datetime.now(timezone.utc) + timedelta(minutes=self.access_token_expire_minutes)
        
        to_encode.update({"exp": expire})
        
        try:
            encoded_jwt = jwt.encode(to_encode, self.secret_key, algorithm=self.algorithm)
            logger.info("Access token created", user_data=data, expires=expire)
            return encoded_jwt
        except Exception as e:
            logger.error("Failed to create access token", error=str(e))
            raise AuthenticationError("Failed to create access token")
    
    def verify_token(self, token: str) -> Dict[str, Any]:
        """Verify and decode a JWT token."""
        try:
            payload = jwt.decode(token, self.secret_key, algorithms=[self.algorithm])
            
            # Check if token is expired
            exp = payload.get("exp")
            if exp and datetime.fromtimestamp(exp, tz=timezone.utc) < datetime.now(timezone.utc):
                raise AuthenticationError("Token has expired")
            
            logger.debug("Token verified successfully", payload=payload)
            return payload
            
        except JWTError as e:
            logger.warning("JWT verification failed", error=str(e))
            raise AuthenticationError("Invalid token")
        except Exception as e:
            logger.error("Token verification error", error=str(e))
            raise AuthenticationError("Token verification failed")
    
    def hash_password(self, password: str) -> str:
        """Hash a password using bcrypt."""
        return pwd_context.hash(password)
    
    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        """Verify a password against its hash."""
        return pwd_context.verify(plain_password, hashed_password)
    
    def create_session_token(self, user_id: str, session_data: Optional[Dict[str, Any]] = None) -> str:
        """Create a session token for a user."""
        data = {
            "user_id": user_id,
            "type": "session",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        if session_data:
            data.update(session_data)
        
        return self.create_access_token(data)
    
    def extract_user_id(self, token_payload: Dict[str, Any]) -> Optional[str]:
        """Extract user ID from token payload."""
        return token_payload.get("user_id")
    
    def is_token_valid(self, token: str) -> bool:
        """Check if a token is valid without raising exceptions."""
        try:
            self.verify_token(token)
            return True
        except AuthenticationError:
            return False


# Global auth manager instance
auth_manager = AuthManager()


def get_current_user_id(credentials: HTTPAuthorizationCredentials = Depends(security)) -> str:
    """Dependency to get current user ID from JWT token."""
    try:
        # Verify the token
        payload = auth_manager.verify_token(credentials.credentials)
        
        # Extract user ID
        user_id = auth_manager.extract_user_id(payload)
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token: no user ID found",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        return user_id
        
    except AuthenticationError as e:
        logger.warning("Authentication failed", error=str(e))
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(e),
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception as e:
        logger.error("Unexpected authentication error", error=str(e))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Authentication system error"
        )


def get_optional_user_id(request: Request) -> Optional[str]:
    """Optional dependency to get user ID without requiring authentication."""
    try:
        # Check for Authorization header
        auth_header = request.headers.get("Authorization")
        if not auth_header or not auth_header.startswith("Bearer "):
            return None
        
        token = auth_header.replace("Bearer ", "")
        payload = auth_manager.verify_token(token)
        return auth_manager.extract_user_id(payload)
        
    except Exception:
        # Silently fail for optional authentication
        return None


class AuthMiddleware:
    """Authentication middleware for FastAPI."""
    
    def __init__(self, app):
        self.app = app
    
    async def __call__(self, scope, receive, send):
        """ASGI middleware implementation."""
        if scope["type"] == "http":
            request = Request(scope, receive)
            
            # Skip auth for certain paths
            skip_paths = ["/docs", "/redoc", "/openapi.json", "/health"]
            if any(request.url.path.startswith(path) for path in skip_paths):
                await self.app(scope, receive, send)
                return
            
            # Add user info to request state if available
            user_id = get_optional_user_id(request)
            if user_id:
                scope["state"] = scope.get("state", {})
                scope["state"]["user_id"] = user_id
        
        await self.app(scope, receive, send)


def require_auth(func):
    """Decorator to require authentication for route handlers."""
    async def wrapper(*args, **kwargs):
        # This decorator is used in conjunction with Depends(get_current_user_id)
        return await func(*args, **kwargs)
    return wrapper


def create_token_response(user_id: str, additional_data: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Create a standardized token response."""
    token_data = {"user_id": user_id}
    if additional_data:
        token_data.update(additional_data)
    
    access_token = auth_manager.create_access_token(token_data)
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,  # seconds
        "user_id": user_id
    }