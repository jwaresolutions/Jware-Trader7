"""
Data provider factory and manager for the trading system.

This module provides a centralized way to create and manage data providers,
allowing easy switching between different providers and configuration management.
"""

import asyncio
from typing import Dict, Any, Optional, Type, Union
from enum import Enum
import structlog

from .data_provider_base import (
    MarketDataProviderBase, TradingProviderBase, CombinedProviderBase
)
from .alpaca_provider import AlpacaProvider
from .polygon_provider import PolygonProvider

logger = structlog.get_logger()


class ProviderType(str, Enum):
    """Supported data provider types."""
    ALPACA = "alpaca"
    POLYGON = "polygon"


class DataProviderFactory:
    """
    Factory class for creating data provider instances.
    
    Supports creating different types of providers with various configurations
    and handles provider-specific initialization requirements.
    """
    
    _provider_classes: Dict[ProviderType, Type] = {
        ProviderType.ALPACA: AlpacaProvider,
        ProviderType.POLYGON: PolygonProvider,
    }
    
    @classmethod
    def create_market_data_provider(
        cls,
        provider_type: ProviderType,
        api_key: str,
        secret_key: Optional[str] = None,
        **kwargs
    ) -> MarketDataProviderBase:
        """
        Create a market data provider instance.
        
        Args:
            provider_type: Type of provider to create
            api_key: API key for authentication
            secret_key: Secret key for authentication (if required)
            **kwargs: Additional provider-specific configuration
            
        Returns:
            Configured market data provider instance
            
        Raises:
            ValueError: If provider type is not supported
            Exception: If provider initialization fails
        """
        try:
            if provider_type not in cls._provider_classes:
                raise ValueError(f"Unsupported provider type: {provider_type}")
            
            provider_class = cls._provider_classes[provider_type]
            
            # Create provider instance with appropriate parameters
            if provider_type == ProviderType.POLYGON:
                # Polygon only needs API key
                provider = provider_class(api_key=api_key, **kwargs)
            else:
                # Other providers may need both API key and secret
                provider = provider_class(
                    api_key=api_key,
                    secret_key=secret_key,
                    **kwargs
                )
            
            logger.info(f"Created {provider_type} market data provider")
            return provider
            
        except Exception as e:
            logger.error(f"Failed to create {provider_type} provider: {e}")
            raise
    
    @classmethod
    def create_trading_provider(
        cls,
        provider_type: ProviderType,
        api_key: str,
        secret_key: str,
        paper: bool = True,
        **kwargs
    ) -> TradingProviderBase:
        """
        Create a trading provider instance.
        
        Args:
            provider_type: Type of provider to create
            api_key: API key for authentication
            secret_key: Secret key for authentication
            paper: Whether to use paper trading mode
            **kwargs: Additional provider-specific configuration
            
        Returns:
            Configured trading provider instance
            
        Raises:
            ValueError: If provider type is not supported for trading
            Exception: If provider initialization fails
        """
        try:
            if provider_type == ProviderType.POLYGON:
                raise ValueError("Polygon does not support trading operations")
            
            if provider_type not in cls._provider_classes:
                raise ValueError(f"Unsupported provider type: {provider_type}")
            
            provider_class = cls._provider_classes[provider_type]
            provider = provider_class(
                api_key=api_key,
                secret_key=secret_key,
                paper=paper,
                **kwargs
            )
            
            logger.info(f"Created {provider_type} trading provider (paper={paper})")
            return provider
            
        except Exception as e:
            logger.error(f"Failed to create {provider_type} trading provider: {e}")
            raise
    
    @classmethod
    def create_combined_provider(
        cls,
        provider_type: ProviderType,
        api_key: str,
        secret_key: str,
        paper: bool = True,
        **kwargs
    ) -> CombinedProviderBase:
        """
        Create a combined provider instance (market data + trading).
        
        Args:
            provider_type: Type of provider to create
            api_key: API key for authentication
            secret_key: Secret key for authentication
            paper: Whether to use paper trading mode
            **kwargs: Additional provider-specific configuration
            
        Returns:
            Configured combined provider instance
            
        Raises:
            ValueError: If provider type is not supported for combined operations
            Exception: If provider initialization fails
        """
        try:
            if provider_type == ProviderType.POLYGON:
                raise ValueError("Polygon does not support trading operations")
            
            if provider_type not in cls._provider_classes:
                raise ValueError(f"Unsupported provider type: {provider_type}")
            
            provider_class = cls._provider_classes[provider_type]
            
            # Check if provider supports combined operations
            if not issubclass(provider_class, CombinedProviderBase):
                raise ValueError(f"{provider_type} does not support combined operations")
            
            provider = provider_class(
                api_key=api_key,
                secret_key=secret_key,
                paper=paper,
                **kwargs
            )
            
            logger.info(f"Created {provider_type} combined provider (paper={paper})")
            return provider
            
        except Exception as e:
            logger.error(f"Failed to create {provider_type} combined provider: {e}")
            raise


class DataProviderManager:
    """
    Manager class for handling multiple data providers.
    
    Provides a centralized interface for managing different providers,
    routing requests to appropriate providers, and handling failover scenarios.
    """
    
    def __init__(self):
        self.market_data_providers: Dict[str, MarketDataProviderBase] = {}
        self.trading_providers: Dict[str, TradingProviderBase] = {}
        self.combined_providers: Dict[str, CombinedProviderBase] = {}
        self.primary_market_data_provider: Optional[str] = None
        self.primary_trading_provider: Optional[str] = None
    
    def add_market_data_provider(
        self,
        name: str,
        provider: MarketDataProviderBase,
        primary: bool = False
    ) -> None:
        """
        Add a market data provider to the manager.
        
        Args:
            name: Unique name for the provider
            provider: Provider instance
            primary: Whether this should be the primary provider
        """
        self.market_data_providers[name] = provider
        
        if primary or not self.primary_market_data_provider:
            self.primary_market_data_provider = name
            
        logger.info(f"Added market data provider: {name} (primary={primary})")
    
    def add_trading_provider(
        self,
        name: str,
        provider: TradingProviderBase,
        primary: bool = False
    ) -> None:
        """
        Add a trading provider to the manager.
        
        Args:
            name: Unique name for the provider
            provider: Provider instance
            primary: Whether this should be the primary provider
        """
        self.trading_providers[name] = provider
        
        if primary or not self.primary_trading_provider:
            self.primary_trading_provider = name
            
        logger.info(f"Added trading provider: {name} (primary={primary})")
    
    def add_combined_provider(
        self,
        name: str,
        provider: CombinedProviderBase,
        primary_market_data: bool = False,
        primary_trading: bool = False
    ) -> None:
        """
        Add a combined provider to the manager.
        
        Args:
            name: Unique name for the provider
            provider: Provider instance
            primary_market_data: Whether this should be the primary market data provider
            primary_trading: Whether this should be the primary trading provider
        """
        self.combined_providers[name] = provider
        
        # Also add to individual provider dictionaries
        self.market_data_providers[name] = provider
        self.trading_providers[name] = provider
        
        if primary_market_data or not self.primary_market_data_provider:
            self.primary_market_data_provider = name
            
        if primary_trading or not self.primary_trading_provider:
            self.primary_trading_provider = name
            
        logger.info(
            f"Added combined provider: {name} "
            f"(primary_market_data={primary_market_data}, primary_trading={primary_trading})"
        )
    
    def get_market_data_provider(self, name: Optional[str] = None) -> MarketDataProviderBase:
        """
        Get a market data provider by name or return the primary provider.
        
        Args:
            name: Provider name (if None, returns primary provider)
            
        Returns:
            Market data provider instance
            
        Raises:
            ValueError: If provider not found or no primary provider set
        """
        if name is None:
            if not self.primary_market_data_provider:
                raise ValueError("No primary market data provider set")
            name = self.primary_market_data_provider
        
        if name not in self.market_data_providers:
            raise ValueError(f"Market data provider '{name}' not found")
        
        return self.market_data_providers[name]
    
    def get_trading_provider(self, name: Optional[str] = None) -> TradingProviderBase:
        """
        Get a trading provider by name or return the primary provider.
        
        Args:
            name: Provider name (if None, returns primary provider)
            
        Returns:
            Trading provider instance
            
        Raises:
            ValueError: If provider not found or no primary provider set
        """
        if name is None:
            if not self.primary_trading_provider:
                raise ValueError("No primary trading provider set")
            name = self.primary_trading_provider
        
        if name not in self.trading_providers:
            raise ValueError(f"Trading provider '{name}' not found")
        
        return self.trading_providers[name]
    
    def set_primary_market_data_provider(self, name: str) -> None:
        """Set the primary market data provider."""
        if name not in self.market_data_providers:
            raise ValueError(f"Market data provider '{name}' not found")
        
        self.primary_market_data_provider = name
        logger.info(f"Set primary market data provider to: {name}")
    
    def set_primary_trading_provider(self, name: str) -> None:
        """Set the primary trading provider."""
        if name not in self.trading_providers:
            raise ValueError(f"Trading provider '{name}' not found")
        
        self.primary_trading_provider = name
        logger.info(f"Set primary trading provider to: {name}")
    
    def list_providers(self) -> Dict[str, Any]:
        """
        List all registered providers.
        
        Returns:
            Dictionary with provider information
        """
        return {
            'market_data_providers': list(self.market_data_providers.keys()),
            'trading_providers': list(self.trading_providers.keys()),
            'combined_providers': list(self.combined_providers.keys()),
            'primary_market_data_provider': self.primary_market_data_provider,
            'primary_trading_provider': self.primary_trading_provider
        }
    
    async def health_check(self) -> Dict[str, Any]:
        """
        Perform health check on all providers.
        
        Returns:
            Dictionary with health status of all providers
        """
        results = {
            'market_data_providers': {},
            'trading_providers': {},
            'combined_providers': {}
        }
        
        # Check market data providers
        for name, provider in self.market_data_providers.items():
            try:
                # Try to get market status as a simple health check
                await provider.get_market_status()
                results['market_data_providers'][name] = 'healthy'
            except Exception as e:
                results['market_data_providers'][name] = f'unhealthy: {str(e)}'
        
        # Check trading providers (excluding combined ones already checked)
        for name, provider in self.trading_providers.items():
            if name not in self.combined_providers:
                try:
                    # Try to get account info as a simple health check
                    await provider.get_account()
                    results['trading_providers'][name] = 'healthy'
                except Exception as e:
                    results['trading_providers'][name] = f'unhealthy: {str(e)}'
        
        # Combined providers are already checked in market_data_providers
        for name in self.combined_providers.keys():
            if name in results['market_data_providers']:
                results['combined_providers'][name] = results['market_data_providers'][name]
        
        return results


# Global provider manager instance
provider_manager = DataProviderManager()


def get_provider_manager() -> DataProviderManager:
    """Get the global provider manager instance."""
    return provider_manager