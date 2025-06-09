"""
Basic API routes for the trading system.
"""

from fastapi import APIRouter

# Create the main API router
api_router = APIRouter()

@api_router.get("/")
async def root():
    """Root API endpoint."""
    return {"message": "Jware Trader 7 API", "status": "running"}

@api_router.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "healthy", "service": "trading-api"}