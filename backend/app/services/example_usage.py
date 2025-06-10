"""
Example usage of the data provider abstraction layer.

This module demonstrates how to use the data provider system,
including configuration, initialization, and basic operations.
"""

import asyncio
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import os
import structlog

from .provider_service import get_provider_service, initialize_provider_service
from .data_provider_factory import ProviderType
from .provider_config import get_config_manager
from ..models.enums import OrderSide, OrderType, Timeframe

logger = structlog.get_logger()


async def example_market_data_operations():
    """Demonstrate market data operations."""
    print("\n=== Market Data Operations Example ===")
    
    try:
        # Get the provider service
        service = get_provider_service()
        
        # Get the primary market data provider
        provider = service.get_market_data_provider()
        
        print(f"Using provider: {type(provider).__name__}")
        
        # Get market status
        print("\n1. Getting market status...")
        market_status = await provider.get_market_status()
        print(f"Market status: {market_status}")
        
        # Get a quote for AAPL
        print("\n2. Getting quote for AAPL...")
        quote = await provider.get_quote("AAPL")
        print(f"AAPL Quote: Bid={quote.bid}, Ask={quote.ask}, Time={quote.timestamp}")
        
        # Get quotes for multiple symbols
        print("\n3. Getting quotes for multiple symbols...")
        symbols = ["AAPL", "GOOGL", "MSFT"]
        quotes = await provider.get_quotes(symbols)
        for quote in quotes:
            print(f"{quote.symbol}: Bid={quote.bid}, Ask={quote.ask}")
        
        # Get historical bars
        print("\n4. Getting historical bars for AAPL...")
        end_time = datetime.now(timezone.utc)
        start_time = end_time - timedelta(days=5)
        
        bars = await provider.get_bars(
            symbol="AAPL",
            timeframe=Timeframe.ONE_DAY,
            start=start_time,
            end=end_time,
            limit=5
        )
        
        print(f"Retrieved {len(bars)} bars:")
        for bar in bars[-3:]:  # Show last 3 bars
            print(f"  {bar.timestamp}: O={bar.open}, H={bar.high}, L={bar.low}, C={bar.close}, V={bar.volume}")
        
        # Search symbols
        print("\n5. Searching for symbols...")
        search_results = await provider.search_symbols("TESLA", limit=3)
        for result in search_results:
            print(f"  Found: {result.get('symbol', 'N/A')} - {result.get('name', 'N/A')}")
        
    except Exception as e:
        print(f"Error in market data operations: {e}")
        logger.exception("Market data operations failed")


async def example_trading_operations():
    """Demonstrate trading operations (if trading provider available)."""
    print("\n=== Trading Operations Example ===")
    
    try:
        # Get the provider service
        service = get_provider_service()
        
        # Check if we have a trading provider
        try:
            provider = service.get_trading_provider()
        except Exception:
            print("No trading provider available - skipping trading operations")
            return
        
        print(f"Using trading provider: {type(provider).__name__}")
        
        # Get account information
        print("\n1. Getting account information...")
        account = await provider.get_account()
        print(f"Account: ID={account.id}, Equity=${account.equity}, Cash=${account.cash}")
        print(f"Buying Power: ${account.buying_power}")
        
        # Get current positions
        print("\n2. Getting current positions...")
        positions = await provider.get_positions()
        if positions:
            print(f"Found {len(positions)} positions:")
            for pos in positions[:5]:  # Show first 5 positions
                print(f"  {pos.symbol}: {pos.qty} shares, Value=${pos.market_value}, P&L=${pos.unrealized_pl}")
        else:
            print("No positions found")
        
        # Get recent orders
        print("\n3. Getting recent orders...")
        orders = await provider.get_orders(limit=5)
        if orders:
            print(f"Found {len(orders)} recent orders:")
            for order in orders:
                print(f"  {order.symbol}: {order.side.value} {order.qty} @ {order.order_type.value}, Status: {order.status.value}")
        else:
            print("No orders found")
        
        # Note: We're not placing actual orders in this example for safety
        print("\n4. Order placement (simulation only)...")
        print("Example order: BUY 1 AAPL at MARKET price")
        print("(Not actually placing order in this example)")
        
    except Exception as e:
        print(f"Error in trading operations: {e}")
        logger.exception("Trading operations failed")


async def example_provider_management():
    """Demonstrate provider management operations."""
    print("\n=== Provider Management Example ===")
    
    try:
        # Get services
        service = get_provider_service()
        config_manager = get_config_manager()
        
        # Show current provider status
        print("\n1. Current provider status:")
        status = await service.get_status()
        print(f"Service initialized: {status['initialized']}")
        print(f"Market data providers: {status['providers']['market_data_providers']}")
        print(f"Trading providers: {status['providers']['trading_providers']}")
        print(f"Primary market data: {status['providers']['primary_market_data_provider']}")
        print(f"Primary trading: {status['providers']['primary_trading_provider']}")
        
        # Show configuration validation
        print("\n2. Configuration validation:")
        validation = config_manager.validate_configurations()
        print(f"Valid configs: {len(validation['valid_configs'])}")
        print(f"Invalid configs: {len(validation['invalid_configs'])}")
        if validation['warnings']:
            print(f"Warnings: {validation['warnings']}")
        
        # Show health status
        print("\n3. Provider health status:")
        for provider_type, providers in status['health'].items():
            if providers:
                print(f"  {provider_type}:")
                for name, health in providers.items():
                    print(f"    {name}: {health}")
        
        # List available configurations
        print("\n4. Available configurations:")
        configs = config_manager.list_configs()
        for name, config in configs.items():
            enabled = "✓" if config['enabled'] else "✗"
            primary_md = "📊" if config['primary_market_data'] else ""
            primary_trading = "💰" if config['primary_trading'] else ""
            print(f"  {enabled} {name} ({config['provider_type']}) {primary_md}{primary_trading}")
        
    except Exception as e:
        print(f"Error in provider management: {e}")
        logger.exception("Provider management failed")


async def example_data_normalization():
    """Demonstrate data normalization across providers."""
    print("\n=== Data Normalization Example ===")
    
    try:
        service = get_provider_service()
        
        # Get all available market data providers
        status = await service.get_status()
        provider_names = status['providers']['market_data_providers']
        
        if len(provider_names) < 2:
            print("Need at least 2 providers to demonstrate normalization")
            return
        
        symbol = "AAPL"
        print(f"\nComparing data for {symbol} across providers:")
        
        for provider_name in provider_names:
            try:
                provider = service.get_market_data_provider(provider_name)
                quote = await provider.get_quote(symbol)
                
                print(f"\n{provider_name} ({type(provider).__name__}):")
                print(f"  Quote: Bid=${quote.bid}, Ask=${quote.ask}")
                print(f"  Timestamp: {quote.timestamp}")
                print(f"  Exchange: {quote.exchange}")
                print(f"  Asset Type: {quote.asset_type}")
                
            except Exception as e:
                print(f"  {provider_name}: Error - {e}")
        
        print("\nNote: All data is normalized to the same format regardless of provider!")
        
    except Exception as e:
        print(f"Error in data normalization example: {e}")
        logger.exception("Data normalization example failed")


async def run_examples():
    """Run all examples."""
    print("=" * 60)
    print("DATA PROVIDER ABSTRACTION LAYER EXAMPLES")
    print("=" * 60)
    
    try:
        # Initialize the provider service
        print("\nInitializing provider service...")
        init_result = await initialize_provider_service()
        
        if not init_result.get('service_initialized', False):
            print("Failed to initialize provider service:")
            print(f"  Successful: {init_result['successful_providers']}")
            print(f"  Failed: {init_result['failed_providers']}")
            print(f"  Warnings: {init_result['warnings']}")
            
            if not init_result['successful_providers']:
                print("\nNo providers initialized. Please check your configuration.")
                print("Required environment variables:")
                print("  - ALPACA_API_KEY and ALPACA_SECRET_KEY (for Alpaca)")
                print("  - POLYGON_API_KEY (for Polygon)")
                return
        
        print(f"✓ Provider service initialized with {len(init_result['successful_providers'])} providers")
        
        # Run examples
        await example_provider_management()
        await example_market_data_operations()
        await example_trading_operations()
        await example_data_normalization()
        
        print("\n" + "=" * 60)
        print("EXAMPLES COMPLETED")
        print("=" * 60)
        
    except Exception as e:
        print(f"Error running examples: {e}")
        logger.exception("Examples failed")


def main():
    """Main function to run examples."""
    # Set up basic logging
    structlog.configure(
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )
    
    # Check for required environment variables
    required_vars = []
    if not (os.getenv('ALPACA_API_KEY') and os.getenv('ALPACA_SECRET_KEY')):
        required_vars.append("Alpaca: ALPACA_API_KEY, ALPACA_SECRET_KEY")
    
    if not os.getenv('POLYGON_API_KEY'):
        required_vars.append("Polygon: POLYGON_API_KEY")
    
    if required_vars:
        print("Missing required environment variables:")
        for var in required_vars:
            print(f"  - {var}")
        print("\nPlease set these variables to run the examples.")
        return
    
    # Run examples
    asyncio.run(run_examples())


if __name__ == "__main__":
    main()