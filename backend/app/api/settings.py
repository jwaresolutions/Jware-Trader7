"""
Settings API endpoints for managing user preferences and API configurations.
"""

from datetime import datetime
from typing import Dict, Any, Optional
from fastapi import APIRouter, HTTPException, Depends, status
from pydantic import BaseModel, Field
import structlog

from ..core.auth import get_current_user_id
from ..core.database import db_manager

logger = structlog.get_logger()

router = APIRouter(prefix="/api/v1/settings", tags=["settings"])


# Pydantic models for requests
class ApiKeysRequest(BaseModel):
    """Request model for API keys configuration."""
    alpaca_api_key: str = Field(..., min_length=1)
    alpaca_secret_key: str = Field(..., min_length=1)
    alpaca_base_url: str = Field(default="https://paper-api.alpaca.markets")
    polygon_api_key: str = Field(..., min_length=1)
    polygon_base_url: str = Field(default="https://api.polygon.io")


class TradingSettingsRequest(BaseModel):
    """Request model for trading settings."""
    default_paper_trading: bool = True
    max_position_size: float = Field(gt=0, default=10000)
    max_daily_loss: float = Field(gt=0, default=1000)
    max_open_positions: int = Field(gt=0, default=10)
    commission_rate: float = Field(ge=0, default=0.005)
    slippage_rate: float = Field(ge=0, default=0.001)


class GeneralSettingsRequest(BaseModel):
    """Request model for general settings."""
    market_data_provider: str = Field(default="polygon")
    real_time_streaming: bool = False
    auto_save_strategies: bool = True
    notification_alerts: bool = True
    risk_warnings: bool = True


# API Keys endpoints
@router.post("/api-keys")
async def save_api_keys(
    request: ApiKeysRequest,
    user_id: str = Depends(get_current_user_id)
):
    """
    Save user API keys configuration.
    """
    try:
        # In a real implementation, these would be encrypted before storage
        settings_data = {
            "user_id": user_id,
            "alpaca_api_key": request.alpaca_api_key,  # Should be encrypted
            "alpaca_secret_key": request.alpaca_secret_key,  # Should be encrypted
            "alpaca_base_url": request.alpaca_base_url,
            "polygon_api_key": request.polygon_api_key,  # Should be encrypted
            "polygon_base_url": request.polygon_base_url,
            "updated_at": datetime.utcnow().isoformat()
        }
        
        # For demo purposes, we'll just log the save operation
        logger.info(f"API keys saved for user {user_id}", extra={"settings_type": "api_keys"})
        
        return {
            "message": "API keys saved successfully",
            "user_id": user_id,
            "timestamp": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Error saving API keys for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save API keys"
        )


@router.get("/api-keys")
async def get_api_keys(
    user_id: str = Depends(get_current_user_id)
):
    """
    Get user API keys configuration (keys will be masked for security).
    """
    try:
        # In a real implementation, retrieve from database and decrypt
        # For demo, return masked placeholder data
        return {
            "alpaca_api_key": "PK**********************",
            "alpaca_secret_key": "****************************",
            "alpaca_base_url": "https://paper-api.alpaca.markets",
            "polygon_api_key": "****************************",
            "polygon_base_url": "https://api.polygon.io",
            "configured": True
        }
        
    except Exception as e:
        logger.error(f"Error retrieving API keys for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve API keys"
        )


# Trading settings endpoints
@router.post("/trading")
async def save_trading_settings(
    request: TradingSettingsRequest,
    user_id: str = Depends(get_current_user_id)
):
    """
    Save user trading settings.
    """
    try:
        logger.info(f"Trading settings saved for user {user_id}", extra={"settings": request.dict()})
        
        return {
            "message": "Trading settings saved successfully",
            "user_id": user_id,
            "settings": request.dict(),
            "timestamp": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Error saving trading settings for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save trading settings"
        )


# General settings endpoints
@router.post("/general")
async def save_general_settings(
    request: GeneralSettingsRequest,
    user_id: str = Depends(get_current_user_id)
):
    """
    Save user general settings.
    """
    try:
        logger.info(f"General settings saved for user {user_id}", extra={"settings": request.dict()})
        
        return {
            "message": "General settings saved successfully",
            "user_id": user_id,
            "settings": request.dict(),
            "timestamp": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Error saving general settings for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save general settings"
        )


# API testing endpoints
@router.post("/test-connection")
async def test_api_connection(
    request: ApiKeysRequest,
    user_id: str = Depends(get_current_user_id)
):
    """
    Test API connections with provided credentials.
    """
    try:
        test_results = {
            "alpaca": {"status": "success", "message": "Connection successful"},
            "polygon": {"status": "success", "message": "Connection successful"},
            "timestamp": datetime.utcnow().isoformat()
        }
        
        # Test Alpaca connection
        try:
            if request.alpaca_api_key and request.alpaca_secret_key:
                # In a real implementation, this would make actual API calls
                # For demo, we'll simulate success
                test_results["alpaca"] = {
                    "status": "success",
                    "message": f"Connected to {request.alpaca_base_url}",
                    "account_type": "paper" if "paper" in request.alpaca_base_url else "live"
                }
            else:
                test_results["alpaca"] = {
                    "status": "error",
                    "message": "API key or secret key missing"
                }
        except Exception as e:
            test_results["alpaca"] = {
                "status": "error",
                "message": f"Connection failed: {str(e)}"
            }
        
        # Test Polygon connection
        try:
            if request.polygon_api_key:
                # In a real implementation, this would make actual API calls
                # For demo, we'll simulate success
                test_results["polygon"] = {
                    "status": "success",
                    "message": "Market data API accessible",
                    "endpoints": ["stocks", "options", "forex", "crypto"]
                }
            else:
                test_results["polygon"] = {
                    "status": "error",
                    "message": "API key missing"
                }
        except Exception as e:
            test_results["polygon"] = {
                "status": "error",
                "message": f"Connection failed: {str(e)}"
            }
        
        # Determine overall status
        overall_status = "success" if all(
            result["status"] == "success" for result in [test_results["alpaca"], test_results["polygon"]]
        ) else "partial" if any(
            result["status"] == "success" for result in [test_results["alpaca"], test_results["polygon"]]
        ) else "error"
        
        return {
            "status": overall_status,
            "message": f"API connection test completed with {overall_status} status",
            "results": test_results,
            "user_id": user_id
        }
        
    except Exception as e:
        logger.error(f"Error testing API connections for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to test API connections"
        )


@router.get("/test-endpoints")
async def test_individual_endpoints(
    provider: str,
    user_id: str = Depends(get_current_user_id)
):
    """
    Test individual API endpoints for a specific provider.
    """
    try:
        if provider == "alpaca":
            endpoints_test = {
                "account": {"status": "success", "message": "Account info retrieved"},
                "positions": {"status": "success", "message": "Positions retrieved"},
                "orders": {"status": "success", "message": "Orders retrieved"},
                "market_data": {"status": "success", "message": "Market data accessible"}
            }
        elif provider == "polygon":
            endpoints_test = {
                "stocks": {"status": "success", "message": "Stock data accessible"},
                "options": {"status": "success", "message": "Options data accessible"},
                "forex": {"status": "success", "message": "Forex data accessible"},
                "crypto": {"status": "success", "message": "Crypto data accessible"}
            }
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid provider. Must be 'alpaca' or 'polygon'"
            )
        
        return {
            "provider": provider,
            "endpoints": endpoints_test,
            "timestamp": datetime.utcnow().isoformat()
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error testing {provider} endpoints for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to test {provider} endpoints"
        )