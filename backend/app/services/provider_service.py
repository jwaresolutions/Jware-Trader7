"""
Provider service for initializing and managing data providers.

This module provides a high-level service interface for initializing
data providers based on configuration and managing their lifecycle.
"""

import asyncio
from typing import Dict, Any, List, Optional
import structlog

from .data_provider_factory import DataProviderFactory, ProviderType
from .data_provider_factory import get_provider_manager
from .provider_config import get_config_manager
from .data_provider_base import (
    MarketDataProviderBase, TradingProviderBase,
    DataProviderError, AuthenticationError
)

logger = structlog.get_logger()


class ProviderService:
    """
    High-level service for managing data providers.
    
    This service handles the initialization, configuration, and lifecycle
    management of data providers based on the application configuration.
    """
    
    def __init__(self):
        self.config_manager = get_config_manager()
        self.provider_manager = get_provider_manager()
        self.initialized = False
    
    async def initialize(self) -> Dict[str, Any]:
        """
        Initialize all configured providers.
        
        Returns:
            Dictionary with initialization results
        """
        if self.initialized:
            logger.warning("Provider service already initialized")
            return await self.get_status()
        
        logger.info("Initializing provider service")
        
        # Validate configurations first
        validation_results = self.config_manager.validate_configurations()
        if validation_results['invalid_configs']:
            logger.error(f"Invalid configurations found: {validation_results['invalid_configs']}")
            raise ValueError("Invalid provider configurations detected")
        
        # Initialize providers from configurations
        initialization_results = {
            'successful_providers': [],
            'failed_providers': [],
            'warnings': validation_results['warnings'],
            'summary': {}
        }
        
        enabled_configs = self.config_manager.get_enabled_configs()
        logger.info(f"Found {len(enabled_configs)} enabled provider configurations")
        
        for name, config in enabled_configs.items():
            try:
                await self._initialize_provider(name, config)
                initialization_results['successful_providers'].append(name)
                logger.info(f"Successfully initialized provider: {name}")
                
            except Exception as e:
                error_msg = f"Failed to initialize provider {name}: {e}"
                logger.error(error_msg)
                initialization_results['failed_providers'].append({
                    'name': name,
                    'error': str(e)
                })
        
        self.initialized = len(initialization_results['successful_providers']) > 0
        
        initialization_results['summary'] = {
            'total_configs': len(enabled_configs),
            'successful_initializations': len(initialization_results['successful_providers']),
            'failed_initializations': len(initialization_results['failed_providers']),
            'service_initialized': self.initialized
        }
        
        if self.initialized:
            logger.info("Provider service initialization completed successfully")
        else:
            logger.error("Provider service initialization failed - no providers initialized")
        
        return initialization_results
    
    async def _initialize_provider(self, name: str, config) -> None:
        """Initialize a single provider from configuration."""
        try:
            provider_type = ProviderType(config.provider_type)
            
            if config.provider_type == "polygon":
                # Polygon is market data only
                provider = DataProviderFactory.create_market_data_provider(
                    provider_type=provider_type,
                    api_key=config.api_key,
                    base_url=config.base_url,
                    **config.options
                )
                
                self.provider_manager.add_market_data_provider(
                    name=name,
                    provider=provider,
                    primary=config.primary_market_data
                )
                
            else:
                # Other providers support combined operations
                provider = DataProviderFactory.create_combined_provider(
                    provider_type=provider_type,
                    api_key=config.api_key,
                    secret_key=config.secret_key,
                    base_url=config.base_url,
                    paper=config.paper,
                    **config.options
                )
                
                self.provider_manager.add_combined_provider(
                    name=name,
                    provider=provider,
                    primary_market_data=config.primary_market_data,
                    primary_trading=config.primary_trading
                )
            
        except Exception as e:
            logger.error(f"Error initializing provider {name}: {e}")
            raise
    
    async def get_status(self) -> Dict[str, Any]:
        """
        Get the current status of the provider service.
        
        Returns:
            Dictionary with service status information
        """
        if not self.initialized:
            return {
                'initialized': False,
                'providers': {},
                'health': {}
            }
        
        # Get provider information
        providers_info = self.provider_manager.list_providers()
        
        # Get health status
        health_status = await self.provider_manager.health_check()
        
        return {
            'initialized': self.initialized,
            'providers': providers_info,
            'health': health_status,
            'config_validation': self.config_manager.validate_configurations()
        }
    
    def get_market_data_provider(self, name: Optional[str] = None) -> MarketDataProviderBase:
        """
        Get a market data provider.
        
        Args:
            name: Provider name (if None, returns primary provider)
            
        Returns:
            Market data provider instance
        """
        if not self.initialized:
            raise RuntimeError("Provider service not initialized")
        
        return self.provider_manager.get_market_data_provider(name)
    
    def get_trading_provider(self, name: Optional[str] = None) -> TradingProviderBase:
        """
        Get a trading provider.
        
        Args:
            name: Provider name (if None, returns primary provider)
            
        Returns:
            Trading provider instance
        """
        if not self.initialized:
            raise RuntimeError("Provider service not initialized")
        
        return self.provider_manager.get_trading_provider(name)
    
    async def reinitialize(self) -> Dict[str, Any]:
        """
        Reinitialize the provider service.
        
        This will reload configurations and reinitialize all providers.
        
        Returns:
            Dictionary with reinitialization results
        """
        logger.info("Reinitializing provider service")
        
        # Clear existing providers
        self.provider_manager.market_data_providers.clear()
        self.provider_manager.trading_providers.clear()
        self.provider_manager.combined_providers.clear()
        self.provider_manager.primary_market_data_provider = None
        self.provider_manager.primary_trading_provider = None
        
        # Reload configuration manager
        self.config_manager = get_config_manager()
        
        # Reset initialization flag
        self.initialized = False
        
        # Reinitialize
        return await self.initialize()
    
    async def add_provider_runtime(
        self,
        name: str,
        provider_type: str,
        api_key: str,
        secret_key: Optional[str] = None,
        paper: bool = True,
        primary_market_data: bool = False,
        primary_trading: bool = False,
        **options
    ) -> Dict[str, Any]:
        """
        Add a provider at runtime.
        
        Args:
            name: Unique name for the provider
            provider_type: Type of provider (alpaca, polygon)
            api_key: API key
            secret_key: Secret key (if required)
            paper: Whether to use paper trading
            primary_market_data: Whether to set as primary market data provider
            primary_trading: Whether to set as primary trading provider
            **options: Additional provider options
            
        Returns:
            Dictionary with addition results
        """
        try:
            provider_type_enum = ProviderType(provider_type)
            
            if provider_type == "polygon":
                provider = DataProviderFactory.create_market_data_provider(
                    provider_type=provider_type_enum,
                    api_key=api_key,
                    **options
                )
                
                self.provider_manager.add_market_data_provider(
                    name=name,
                    provider=provider,
                    primary=primary_market_data
                )
                
            else:
                provider = DataProviderFactory.create_combined_provider(
                    provider_type=provider_type_enum,
                    api_key=api_key,
                    secret_key=secret_key or '',
                    paper=paper,
                    **options
                )
                
                self.provider_manager.add_combined_provider(
                    name=name,
                    provider=provider,
                    primary_market_data=primary_market_data,
                    primary_trading=primary_trading
                )
            
            logger.info(f"Successfully added provider at runtime: {name}")
            
            return {
                'success': True,
                'provider_name': name,
                'provider_type': provider_type,
                'message': f"Provider {name} added successfully"
            }
            
        except Exception as e:
            error_msg = f"Failed to add provider {name}: {e}"
            logger.error(error_msg)
            return {
                'success': False,
                'provider_name': name,
                'error': str(e),
                'message': error_msg
            }
    
    async def remove_provider(self, name: str) -> Dict[str, Any]:
        """
        Remove a provider at runtime.
        
        Args:
            name: Provider name to remove
            
        Returns:
            Dictionary with removal results
        """
        try:
            # Check if provider exists
            if (name not in self.provider_manager.market_data_providers and
                name not in self.provider_manager.trading_providers):
                return {
                    'success': False,
                    'provider_name': name,
                    'error': 'Provider not found',
                    'message': f"Provider {name} not found"
                }
            
            # Remove from all dictionaries
            was_primary_md = self.provider_manager.primary_market_data_provider == name
            was_primary_trading = self.provider_manager.primary_trading_provider == name
            
            self.provider_manager.market_data_providers.pop(name, None)
            self.provider_manager.trading_providers.pop(name, None)
            self.provider_manager.combined_providers.pop(name, None)
            
            # Clear primary if this was the primary provider
            if was_primary_md:
                self.provider_manager.primary_market_data_provider = None
            if was_primary_trading:
                self.provider_manager.primary_trading_provider = None
            
            logger.info(f"Successfully removed provider: {name}")
            
            return {
                'success': True,
                'provider_name': name,
                'was_primary_market_data': was_primary_md,
                'was_primary_trading': was_primary_trading,
                'message': f"Provider {name} removed successfully"
            }
            
        except Exception as e:
            error_msg = f"Failed to remove provider {name}: {e}"
            logger.error(error_msg)
            return {
                'success': False,
                'provider_name': name,
                'error': str(e),
                'message': error_msg
            }


# Global provider service instance
_provider_service: Optional[ProviderService] = None


def get_provider_service() -> ProviderService:
    """Get the global provider service instance."""
    global _provider_service
    if _provider_service is None:
        _provider_service = ProviderService()
    return _provider_service


async def initialize_provider_service() -> Dict[str, Any]:
    """Initialize the global provider service."""
    service = get_provider_service()
    return await service.initialize()