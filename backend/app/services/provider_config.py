"""
Configuration service for data providers.

This module handles configuration management for different data providers,
including API keys, connection settings, and provider-specific options.
"""

import os
from typing import Dict, Any, Optional
from dataclasses import dataclass, field
from enum import Enum
import structlog

logger = structlog.get_logger()


class ProviderConfigType(str, Enum):
    """Configuration types for providers."""
    ALPACA_PAPER = "alpaca_paper"
    ALPACA_LIVE = "alpaca_live"
    POLYGON = "polygon"


@dataclass
class ProviderConfig:
    """Configuration for a data provider."""
    name: str
    provider_type: str
    api_key: str
    secret_key: Optional[str] = None
    base_url: Optional[str] = None
    paper: bool = True
    enabled: bool = True
    primary_market_data: bool = False
    primary_trading: bool = False
    options: Dict[str, Any] = field(default_factory=dict)
    
    def __post_init__(self):
        """Validate configuration after initialization."""
        if not self.api_key:
            raise ValueError(f"API key is required for provider {self.name}")
        
        if self.provider_type not in ["alpaca", "polygon"]:
            raise ValueError(f"Unsupported provider type: {self.provider_type}")
        
        if self.provider_type == "alpaca" and not self.secret_key:
            raise ValueError("Secret key is required for Alpaca provider")


class ProviderConfigManager:
    """
    Manager for data provider configurations.
    
    Handles loading configurations from environment variables,
    validating settings, and providing easy access to provider configs.
    """
    
    def __init__(self):
        self.configs: Dict[str, ProviderConfig] = {}
        self._load_default_configs()
    
    def _load_default_configs(self) -> None:
        """Load default configurations from environment variables."""
        try:
            # Alpaca Paper Trading
            if os.getenv('ALPACA_API_KEY') and os.getenv('ALPACA_SECRET_KEY'):
                alpaca_paper_config = ProviderConfig(
                    name="alpaca_paper",
                    provider_type="alpaca",
                    api_key=os.getenv('ALPACA_API_KEY', ''),
                    secret_key=os.getenv('ALPACA_SECRET_KEY', ''),
                    base_url=os.getenv('ALPACA_BASE_URL', 'https://paper-api.alpaca.markets'),
                    paper=True,
                    enabled=True,
                    primary_market_data=True,
                    primary_trading=True,
                    options={
                        'data_feed': os.getenv('ALPACA_DATA_FEED', 'iex'),
                        'raw_data': os.getenv('ALPACA_RAW_DATA', 'false').lower() == 'true'
                    }
                )
                self.add_config(alpaca_paper_config)
            
            # Alpaca Live Trading (if different credentials provided)
            if (os.getenv('ALPACA_LIVE_API_KEY') and 
                os.getenv('ALPACA_LIVE_SECRET_KEY')):
                alpaca_live_config = ProviderConfig(
                    name="alpaca_live",
                    provider_type="alpaca",
                    api_key=os.getenv('ALPACA_LIVE_API_KEY', ''),
                    secret_key=os.getenv('ALPACA_LIVE_SECRET_KEY', ''),
                    base_url=os.getenv('ALPACA_LIVE_BASE_URL', 'https://api.alpaca.markets'),
                    paper=False,
                    enabled=False,  # Disabled by default for safety
                    primary_market_data=False,
                    primary_trading=False,
                    options={
                        'data_feed': os.getenv('ALPACA_LIVE_DATA_FEED', 'sip'),
                        'raw_data': os.getenv('ALPACA_LIVE_RAW_DATA', 'false').lower() == 'true'
                    }
                )
                self.add_config(alpaca_live_config)
            
            # Polygon
            if os.getenv('POLYGON_API_KEY'):
                polygon_config = ProviderConfig(
                    name="polygon",
                    provider_type="polygon",
                    api_key=os.getenv('POLYGON_API_KEY', ''),
                    base_url=os.getenv('POLYGON_BASE_URL', 'https://api.polygon.io'),
                    enabled=True,
                    primary_market_data=False,  # Secondary to Alpaca by default
                    options={
                        'rate_limit': int(os.getenv('POLYGON_RATE_LIMIT', '5')),
                        'adjusted': os.getenv('POLYGON_ADJUSTED', 'true').lower() == 'true'
                    }
                )
                self.add_config(polygon_config)
            
            logger.info(f"Loaded {len(self.configs)} provider configurations")
            
        except Exception as e:
            logger.error(f"Error loading default configurations: {e}")
            raise
    
    def add_config(self, config: ProviderConfig) -> None:
        """
        Add a provider configuration.
        
        Args:
            config: Provider configuration to add
        """
        self.configs[config.name] = config
        logger.info(f"Added configuration for provider: {config.name}")
    
    def get_config(self, name: str) -> Optional[ProviderConfig]:
        """
        Get a provider configuration by name.
        
        Args:
            name: Provider configuration name
            
        Returns:
            Provider configuration or None if not found
        """
        return self.configs.get(name)
    
    def get_enabled_configs(self) -> Dict[str, ProviderConfig]:
        """
        Get all enabled provider configurations.
        
        Returns:
            Dictionary of enabled provider configurations
        """
        return {name: config for name, config in self.configs.items() if config.enabled}
    
    def get_primary_market_data_config(self) -> Optional[ProviderConfig]:
        """
        Get the primary market data provider configuration.
        
        Returns:
            Primary market data provider configuration or None
        """
        for config in self.configs.values():
            if config.enabled and config.primary_market_data:
                return config
        return None
    
    def get_primary_trading_config(self) -> Optional[ProviderConfig]:
        """
        Get the primary trading provider configuration.
        
        Returns:
            Primary trading provider configuration or None
        """
        for config in self.configs.values():
            if config.enabled and config.primary_trading:
                return config
        return None
    
    def set_primary_market_data(self, name: str) -> None:
        """
        Set a provider as the primary market data provider.
        
        Args:
            name: Provider configuration name
        """
        if name not in self.configs:
            raise ValueError(f"Provider configuration '{name}' not found")
        
        # Clear existing primary
        for config in self.configs.values():
            config.primary_market_data = False
        
        # Set new primary
        self.configs[name].primary_market_data = True
        logger.info(f"Set {name} as primary market data provider")
    
    def set_primary_trading(self, name: str) -> None:
        """
        Set a provider as the primary trading provider.
        
        Args:
            name: Provider configuration name
        """
        if name not in self.configs:
            raise ValueError(f"Provider configuration '{name}' not found")
        
        config = self.configs[name]
        if config.provider_type == "polygon":
            raise ValueError("Polygon does not support trading operations")
        
        # Clear existing primary
        for config in self.configs.values():
            config.primary_trading = False
        
        # Set new primary
        self.configs[name].primary_trading = True
        logger.info(f"Set {name} as primary trading provider")
    
    def enable_provider(self, name: str) -> None:
        """
        Enable a provider configuration.
        
        Args:
            name: Provider configuration name
        """
        if name not in self.configs:
            raise ValueError(f"Provider configuration '{name}' not found")
        
        self.configs[name].enabled = True
        logger.info(f"Enabled provider: {name}")
    
    def disable_provider(self, name: str) -> None:
        """
        Disable a provider configuration.
        
        Args:
            name: Provider configuration name
        """
        if name not in self.configs:
            raise ValueError(f"Provider configuration '{name}' not found")
        
        config = self.configs[name]
        config.enabled = False
        
        # If this was a primary provider, clear primary status
        if config.primary_market_data:
            config.primary_market_data = False
            logger.warning(f"Disabled primary market data provider: {name}")
        
        if config.primary_trading:
            config.primary_trading = False
            logger.warning(f"Disabled primary trading provider: {name}")
        
        logger.info(f"Disabled provider: {name}")
    
    def list_configs(self) -> Dict[str, Dict[str, Any]]:
        """
        List all provider configurations.
        
        Returns:
            Dictionary with configuration summaries
        """
        result = {}
        for name, config in self.configs.items():
            result[name] = {
                'provider_type': config.provider_type,
                'enabled': config.enabled,
                'paper': config.paper,
                'primary_market_data': config.primary_market_data,
                'primary_trading': config.primary_trading,
                'base_url': config.base_url,
                'has_api_key': bool(config.api_key),
                'has_secret_key': bool(config.secret_key),
                'options': config.options
            }
        return result
    
    def validate_configurations(self) -> Dict[str, Any]:
        """
        Validate all configurations and return validation results.
        
        Returns:
            Dictionary with validation results
        """
        results = {
            'valid_configs': [],
            'invalid_configs': [],
            'warnings': [],
            'summary': {}
        }
        
        primary_market_data_count = 0
        primary_trading_count = 0
        enabled_count = 0
        
        for name, config in self.configs.items():
            try:
                # Basic validation
                if not config.api_key:
                    results['invalid_configs'].append({
                        'name': name,
                        'error': 'Missing API key'
                    })
                    continue
                
                if config.provider_type == "alpaca" and not config.secret_key:
                    results['invalid_configs'].append({
                        'name': name,
                        'error': 'Missing secret key for Alpaca provider'
                    })
                    continue
                
                results['valid_configs'].append(name)
                
                if config.enabled:
                    enabled_count += 1
                
                if config.primary_market_data:
                    primary_market_data_count += 1
                
                if config.primary_trading:
                    primary_trading_count += 1
                
            except Exception as e:
                results['invalid_configs'].append({
                    'name': name,
                    'error': str(e)
                })
        
        # Check for warnings
        if primary_market_data_count == 0:
            results['warnings'].append('No primary market data provider configured')
        elif primary_market_data_count > 1:
            results['warnings'].append('Multiple primary market data providers configured')
        
        if primary_trading_count == 0:
            results['warnings'].append('No primary trading provider configured')
        elif primary_trading_count > 1:
            results['warnings'].append('Multiple primary trading providers configured')
        
        if enabled_count == 0:
            results['warnings'].append('No providers are enabled')
        
        results['summary'] = {
            'total_configs': len(self.configs),
            'valid_configs': len(results['valid_configs']),
            'invalid_configs': len(results['invalid_configs']),
            'enabled_configs': enabled_count,
            'primary_market_data_count': primary_market_data_count,
            'primary_trading_count': primary_trading_count
        }
        
        return results


# Global configuration manager instance
config_manager = ProviderConfigManager()


def get_config_manager() -> ProviderConfigManager:
    """Get the global provider configuration manager instance."""
    return config_manager