"""
Settings API endpoints for API key configuration and application settings.
"""

import logging
import os
from typing import Dict, Any

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field

from ..core.auth import get_current_user
from ..services.alpaca_provider import AlpacaProvider

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/settings", tags=["settings"])


# Pydantic models for settings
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
    max_position_size: float = Field(gt=0)
    max_daily_loss: float = Field(gt=0)
    max_open_positions: int = Field(gt=0)
    commission_rate: float = Field(ge=0)
    slippage_rate: float = Field(ge=0)


class GeneralSettingsRequest(BaseModel):
    """Request model for general settings."""
    market_data_provider: str = Field(regex="^(polygon|alpaca)$")
    real_time_streaming: bool = False
    auto_save_strategies: bool = True
    notification_alerts: bool = True
    risk_warnings: bool = True


# Settings storage (in production, use database)
settings_storage: Dict[str, Any] = {
    "api_keys": {},
    "trading": {
        "default_paper_trading": True,
        "max_position_size": 10000.0,
        "max_daily_loss": 1000.0,
        "max_open_positions": 10,
        "commission_rate": 0.005,
        "slippage_rate": 0.001
    },
    "general": {
        "market_data_provider": "polygon",
        "real_time_streaming": False,
        "auto_save_strategies": True,
        "notification_alerts": True,
        "risk_warnings": True
    }
}


@router.post("/api-keys")
async def save_api_keys(
    request: ApiKeysRequest,
    current_user = Depends(get_current_user)
):
    """
    Save API keys configuration.
    
    Note: In production, these should be encrypted before storage.
    """
    try:
        # Store API keys (encrypt in production)
        settings_storage["api_keys"] = {
            "alpaca_api_key": request.alpaca_api_key,
            "alpaca_secret_key": request.alpaca_secret_key,
            "alpaca_base_url": request.alpaca_base_url,
            "polygon_api_key": request.polygon_api_key,
            "polygon_base_url": request.polygon_base_url
        }
        
        # Update environment variables for current session
        os.environ["ALPACA_API_KEY"] = request.alpaca_api_key
        os.environ["ALPACA_SECRET_KEY"] = request.alpaca_secret_key
        os.environ["ALPACA_BASE_URL"] = request.alpaca_base_url
        os.environ["POLYGON_API_KEY"] = request.polygon_api_key
        os.environ["POLYGON_BASE_URL"] = request.polygon_base_url
        
        logger.info("API keys updated successfully")
        
        return {
            "message": "API keys saved successfully",
            "status": "success",
            "note": "Restart the application for full effect"
        }
        
    except Exception as e:
        logger.error(f"Failed to save API keys: {e}")
        raise HTTPException(status_code=500, detail="Failed to save API keys")


@router.post("/trading")
async def save_trading_settings(
    request: TradingSettingsRequest,
    current_user = Depends(get_current_user)
):
    """Save trading settings configuration."""
    try:
        settings_storage["trading"] = request.dict()
        
        logger.info("Trading settings updated successfully")
        
        return {
            "message": "Trading settings saved successfully",
            "status": "success",
            "settings": settings_storage["trading"]
        }
        
    except Exception as e:
        logger.error(f"Failed to save trading settings: {e}")
        raise HTTPException(status_code=500, detail="Failed to save trading settings")


@router.post("/general")
async def save_general_settings(
    request: GeneralSettingsRequest,
    current_user = Depends(get_current_user)
):
    """Save general settings configuration."""
    try:
        settings_storage["general"] = request.dict()
        
        logger.info("General settings updated successfully")
        
        return {
            "message": "General settings saved successfully",
            "status": "success",
            "settings": settings_storage["general"]
        }
        
    except Exception as e:
        logger.error(f"Failed to save general settings: {e}")
        raise HTTPException(status_code=500, detail="Failed to save general settings")


@router.get("/current")
async def get_current_settings(current_user = Depends(get_current_user)):
    """Get current settings (without sensitive API keys)."""
    try:
        # Return settings without exposing API keys
        safe_settings = {
            "trading": settings_storage["trading"],
            "general": settings_storage["general"],
            "api_keys_configured": {
                "alpaca": bool(settings_storage["api_keys"].get("alpaca_api_key")),
                "polygon": bool(settings_storage["api_keys"].get("polygon_api_key"))
            }
        }
        
        return safe_settings
        
    except Exception as e:
        logger.error(f"Failed to get current settings: {e}")
        raise HTTPException(status_code=500, detail="Failed to get current settings")


@router.post("/test-connection")
async def test_api_connection(
    request: ApiKeysRequest,
    current_user = Depends(get_current_user)
):
    """Test API connection with provided keys."""
    try:
        results = {}
        
        # Test Alpaca connection
        try:
            alpaca = AlpacaProvider(
                api_key=request.alpaca_api_key,
                secret_key=request.alpaca_secret_key,
                base_url=request.alpaca_base_url
            )
            
            # Test basic API call
            account_info = await alpaca.get_account()
            if account_info and getattr(account_info, 'equity', None) is not None:
                results["alpaca"] = {
                    "status": "success",
                    "message": f"Connected to Alpaca (account)"
                }
            else:
                results["alpaca"] = {
                    "status": "error", 
                    "message": "Failed to get account info"
                }
                
        except Exception as e:
            results["alpaca"] = {
                "status": "error",
                "message": f"Alpaca connection failed: {str(e)}"
            }
        
        # Test Polygon connection (basic URL validation for now)
        try:
            if request.polygon_api_key and len(request.polygon_api_key) > 10:
                results["polygon"] = {
                    "status": "success",
                    "message": "Polygon API key format appears valid"
                }
            else:
                results["polygon"] = {
                    "status": "error",
                    "message": "Invalid Polygon API key format"
                }
        except Exception as e:
            results["polygon"] = {
                "status": "error",
                "message": f"Polygon validation failed: {str(e)}"
            }
        
        # Overall status
        success_count = sum(1 for r in results.values() if r["status"] == "success")
        overall_status = "success" if success_count == len(results) else "partial" if success_count > 0 else "error"
        
        return {
            "overall_status": overall_status,
            "message": f"Connection test completed: {success_count}/{len(results)} successful",
            "results": results
        }
        
    except Exception as e:
        logger.error(f"Failed to test API connection: {e}")
        raise HTTPException(status_code=500, detail="Failed to test API connection")


@router.get("/environment-info")
async def get_environment_info(current_user = Depends(get_current_user)):
    """Get information about environment variable configuration."""
    try:
        env_info = {
            "environment_variables": {
                "ALPACA_API_KEY": bool(os.getenv("ALPACA_API_KEY")),
                "ALPACA_SECRET_KEY": bool(os.getenv("ALPACA_SECRET_KEY")),
                "ALPACA_BASE_URL": os.getenv("ALPACA_BASE_URL", "Not set"),
                "POLYGON_API_KEY": bool(os.getenv("POLYGON_API_KEY")),
                "POLYGON_BASE_URL": os.getenv("POLYGON_BASE_URL", "Not set")
            },
            "configuration_methods": [
                {
                    "method": "Environment Variables",
                    "description": "Set in .env file or Docker environment",
                    "recommended": True,
                    "secure": True
                },
                {
                    "method": "Settings Interface",
                    "description": "Configure through this web interface",
                    "recommended": False,
                    "secure": False,
                    "note": "Requires app restart for full effect"
                }
            ],
            "instructions": {
                "env_file": "Copy .env.example to .env and set your API keys",
                "docker": "Set environment variables in docker-compose.yml",
                "security": "Never commit API keys to version control"
            }
        }
        
        return env_info
        
    except Exception as e:
        logger.error(f"Failed to get environment info: {e}")
        raise HTTPException(status_code=500, detail="Failed to get environment info")