"""
Backtesting Service - High-level interface for running backtests

This service provides a user-friendly interface to the backtesting engine
and handles data preparation, result storage, and historical data access.
"""

import asyncio
import logging
from typing import Dict, List, Optional, Any
from datetime import datetime, timedelta
import pandas as pd
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, desc

from ..core.database import AsyncSessionLocal
from ..models.strategy import Strategy
from ..models.backtest import BacktestResult
from ..models.trade import Trade
from ..models.market_data import MarketData
from ..models.enums import Timeframe
from .backtesting_engine import (
    EventDrivenBacktester, 
    BacktestConfig, 
    MultiAssetSupport
)
from .data_provider_factory import DataProviderFactory

logger = logging.getLogger(__name__)


class BacktestingService:
    """High-level backtesting service"""
    
    def __init__(self):
        self.data_factory = DataProviderFactory()
    
    async def run_strategy_backtest(
        self,
        strategy_id: str,
        start_date: datetime,
        end_date: datetime,
        initial_capital: float = 100000.0,
        symbols: Optional[List[str]] = None,
        config_overrides: Optional[Dict[str, Any]] = None
    ) -> BacktestResult:
        """
        Run a backtest for a strategy
        
        Args:
            strategy_id: UUID of the strategy to test
            start_date: Start date for backtest
            end_date: End date for backtest
            initial_capital: Starting capital amount
            symbols: List of symbols to test (if None, uses strategy defaults)
            config_overrides: Override default backtest configuration
            
        Returns:
            BacktestResult object with performance metrics
        """
        
        async with AsyncSessionLocal() as session:
            # Load strategy
            strategy = await self._load_strategy(session, strategy_id)
            if not strategy:
                raise ValueError(f"Strategy {strategy_id} not found")
            
            # Determine symbols to test
            if symbols is None:
                symbols = self._extract_symbols_from_strategy(strategy)
            
            if not symbols:
                raise ValueError("No symbols specified for backtesting")
            
            # Create backtest configuration
            config = self._create_backtest_config(
                initial_capital, 
                config_overrides or {}
            )
            
            # Load historical market data
            market_data = await self._load_market_data(
                session, symbols, start_date, end_date
            )
            
            if not market_data:
                raise ValueError("No market data available for specified period")
            
            # Initialize backtesting engine
            engine = EventDrivenBacktester(config)
            
            # Run backtest
            logger.info(f"Starting backtest for strategy '{strategy.name}' from {start_date} to {end_date}")
            result = await engine.run_backtest(strategy, market_data, start_date, end_date)
            
            # Save backtest result to database
            session.add(result)
            
            # Save individual trades
            for trade_data in engine.portfolio.trades:
                trade = Trade(
                    strategy_id=strategy.id,
                    backtest_id=result.id,
                    symbol=trade_data['symbol'],
                    side=trade_data['side'],
                    quantity=trade_data['quantity'],
                    entry_price=trade_data['entry_price'],
                    exit_price=trade_data['exit_price'],
                    entry_time=trade_data['timestamp'],
                    exit_time=trade_data['timestamp'],  # For now, same timestamp
                    pnl=trade_data['pnl'],
                    commission=trade_data['commission'],
                    is_paper=True
                )
                session.add(trade)
            
            await session.commit()
            
            logger.info(f"Backtest completed. Result ID: {result.id}")
            return result
    
    async def get_backtest_results(
        self,
        strategy_id: Optional[str] = None,
        limit: int = 50
    ) -> List[BacktestResult]:
        """Get backtest results, optionally filtered by strategy"""
        
        async with AsyncSessionLocal() as session:
            query = select(BacktestResult)
            
            if strategy_id:
                query = query.where(BacktestResult.strategy_id == strategy_id)
            
            query = query.order_by(desc(BacktestResult.created_at)).limit(limit)
            
            result = await session.execute(query)
            return result.scalars().all()
    
    async def get_backtest_details(self, backtest_id: str) -> Optional[Dict[str, Any]]:
        """Get detailed backtest results including trades"""
        
        async with AsyncSessionLocal() as session:
            # Get backtest result
            backtest_query = select(BacktestResult).where(BacktestResult.id == backtest_id)
            backtest_result = await session.execute(backtest_query)
            backtest = backtest_result.scalar_one_or_none()
            
            if not backtest:
                return None
            
            # Get associated trades
            trades_query = select(Trade).where(Trade.backtest_id == backtest_id)
            trades_result = await session.execute(trades_query)
            trades = trades_result.scalars().all()
            
            return {
                'backtest': backtest.to_dict(),
                'trades': [trade.to_dict() for trade in trades],
                'trade_count': len(trades)
            }
    
    async def compare_strategies(
        self,
        strategy_ids: List[str],
        start_date: datetime,
        end_date: datetime,
        symbols: List[str]
    ) -> Dict[str, Any]:
        """Compare multiple strategies over the same period"""
        
        results = {}
        
        for strategy_id in strategy_ids:
            try:
                result = await self.run_strategy_backtest(
                    strategy_id=strategy_id,
                    start_date=start_date,
                    end_date=end_date,
                    symbols=symbols
                )
                results[strategy_id] = result.to_dict()
            except Exception as e:
                logger.error(f"Failed to backtest strategy {strategy_id}: {str(e)}")
                results[strategy_id] = {'error': str(e)}
        
        return {
            'strategies': results,
            'comparison': self._calculate_comparison_metrics(results),
            'period': {
                'start_date': start_date.isoformat(),
                'end_date': end_date.isoformat()
            }
        }
    
    async def optimize_strategy_parameters(
        self,
        strategy_id: str,
        parameter_ranges: Dict[str, Dict[str, Any]],
        start_date: datetime,
        end_date: datetime,
        symbols: List[str],
        optimization_metric: str = 'sharpe_ratio'
    ) -> Dict[str, Any]:
        """
        Optimize strategy parameters using grid search
        
        Args:
            strategy_id: Strategy to optimize
            parameter_ranges: Dict of parameter names to optimization ranges
            start_date: Backtest start date
            end_date: Backtest end date
            symbols: Symbols to test
            optimization_metric: Metric to optimize for
            
        Returns:
            Dictionary with optimization results
        """
        
        async with AsyncSessionLocal() as session:
            strategy = await self._load_strategy(session, strategy_id)
            if not strategy:
                raise ValueError(f"Strategy {strategy_id} not found")
            
            # Generate parameter combinations
            combinations = self._generate_parameter_combinations(parameter_ranges)
            
            results = []
            best_result = None
            best_score = float('-inf') if optimization_metric != 'max_drawdown' else float('inf')
            
            logger.info(f"Starting parameter optimization with {len(combinations)} combinations")
            
            for i, params in enumerate(combinations):
                try:
                    # Update strategy parameters
                    original_config = strategy.config.copy()
                    strategy.config.update({'parameters': params})
                    
                    # Run backtest
                    result = await self.run_strategy_backtest(
                        strategy_id=strategy_id,
                        start_date=start_date,
                        end_date=end_date,
                        symbols=symbols
                    )
                    
                    # Evaluate result
                    score = getattr(result, optimization_metric, 0)
                    if score is not None:
                        score = float(score)
                        
                        is_better = (
                            (optimization_metric != 'max_drawdown' and score > best_score) or
                            (optimization_metric == 'max_drawdown' and score < best_score)
                        )
                        
                        if is_better:
                            best_score = score
                            best_result = {
                                'parameters': params,
                                'result': result.to_dict(),
                                'score': score
                            }
                    
                    results.append({
                        'parameters': params,
                        'result': result.to_dict(),
                        'score': score
                    })
                    
                    # Restore original config
                    strategy.config = original_config
                    
                    if (i + 1) % 10 == 0:
                        logger.info(f"Completed {i + 1}/{len(combinations)} parameter combinations")
                        
                except Exception as e:
                    logger.error(f"Error in parameter combination {params}: {str(e)}")
                    results.append({
                        'parameters': params,
                        'error': str(e),
                        'score': None
                    })
            
            return {
                'best_result': best_result,
                'all_results': results,
                'optimization_metric': optimization_metric,
                'total_combinations': len(combinations)
            }
    
    async def _load_strategy(self, session: AsyncSession, strategy_id: str) -> Optional[Strategy]:
        """Load strategy from database"""
        query = select(Strategy).where(Strategy.id == strategy_id)
        result = await session.execute(query)
        return result.scalar_one_or_none()
    
    async def _load_market_data(
        self,
        session: AsyncSession,
        symbols: List[str],
        start_date: datetime,
        end_date: datetime,
        timeframe: Timeframe = Timeframe.ONE_DAY
    ) -> Dict[str, pd.DataFrame]:
        """Load market data from database"""
        
        market_data = {}
        
        for symbol in symbols:
            query = select(MarketData).where(
                and_(
                    MarketData.symbol == symbol,
                    MarketData.timeframe == timeframe,
                    MarketData.timestamp >= start_date,
                    MarketData.timestamp <= end_date
                )
            ).order_by(MarketData.timestamp)
            
            result = await session.execute(query)
            data_points = result.scalars().all()
            
            if data_points:
                df_data = []
                for point in data_points:
                    df_data.append({
                        'timestamp': point.timestamp,
                        'open': float(point.open),
                        'high': float(point.high),
                        'low': float(point.low),
                        'close': float(point.close),
                        'volume': int(point.volume or 0)
                    })
                
                df = pd.DataFrame(df_data)
                df.set_index('timestamp', inplace=True)
                market_data[symbol] = df
                
                logger.info(f"Loaded {len(df)} data points for {symbol}")
            else:
                logger.warning(f"No market data found for {symbol}")
        
        return market_data
    
    def _extract_symbols_from_strategy(self, strategy: Strategy) -> List[str]:
        """Extract symbols from strategy configuration"""
        config = strategy.config or {}
        symbols = config.get('symbols', [])
        
        # Also check in parameters
        parameters = config.get('parameters', {})
        if 'symbol' in parameters:
            symbols.append(parameters['symbol'])
        elif 'symbols' in parameters:
            symbols.extend(parameters['symbols'])
        
        # Default to common test symbol if none specified
        if not symbols:
            symbols = ['AAPL']
        
        return list(set(symbols))  # Remove duplicates
    
    def _create_backtest_config(
        self,
        initial_capital: float,
        overrides: Dict[str, Any]
    ) -> BacktestConfig:
        """Create backtest configuration with overrides"""
        
        config_params = {
            'initial_capital': initial_capital,
            'commission_rate': 0.001,
            'slippage_model': 'fixed',
            'slippage_rate': 0.0005,
            'max_position_size': 0.1,
            'margin_requirement': 1.0,
            'risk_free_rate': 0.02,
            'benchmark_symbol': 'SPY',
            'enable_shorting': False,
            'enable_options': False,
            'enable_crypto': False
        }
        
        # Apply overrides
        config_params.update(overrides)
        
        return BacktestConfig(**config_params)
    
    def _calculate_comparison_metrics(self, results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate comparison metrics between strategies"""
        
        valid_results = {k: v for k, v in results.items() if 'error' not in v}
        
        if not valid_results:
            return {'error': 'No valid results to compare'}
        
        metrics = ['total_return', 'sharpe_ratio', 'max_drawdown', 'win_rate']
        comparison = {}
        
        for metric in metrics:
            values = []
            for strategy_id, result in valid_results.items():
                value = result.get(metric)
                if value is not None:
                    values.append((strategy_id, float(value)))
            
            if values:
                # Sort by metric value (descending for most metrics, ascending for drawdown)
                reverse = metric != 'max_drawdown'
                sorted_values = sorted(values, key=lambda x: x[1], reverse=reverse)
                
                comparison[metric] = {
                    'best': sorted_values[0] if sorted_values else None,
                    'worst': sorted_values[-1] if sorted_values else None,
                    'rankings': sorted_values
                }
        
        return comparison
    
    def _generate_parameter_combinations(self, parameter_ranges: Dict[str, Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Generate all parameter combinations for optimization"""
        
        import itertools
        
        param_names = list(parameter_ranges.keys())
        param_values = []
        
        for param_name in param_names:
            range_config = parameter_ranges[param_name]
            
            if range_config.get('type') == 'range':
                start = range_config['start']
                end = range_config['end']
                step = range_config.get('step', 1)
                values = list(range(start, end + 1, step))
            elif range_config.get('type') == 'list':
                values = range_config['values']
            else:
                # Default to single value
                values = [range_config.get('default', 1)]
            
            param_values.append(values)
        
        # Generate all combinations
        combinations = []
        for combination in itertools.product(*param_values):
            param_dict = dict(zip(param_names, combination))
            combinations.append(param_dict)
        
        return combinations


# Convenience functions for common backtesting scenarios
async def quick_backtest(
    strategy_id: str,
    symbol: str = 'AAPL',
    days_back: int = 365,
    initial_capital: float = 100000.0
) -> BacktestResult:
    """Run a quick backtest for the last N days"""
    
    service = BacktestingService()
    end_date = datetime.now()
    start_date = end_date - timedelta(days=days_back)
    
    return await service.run_strategy_backtest(
        strategy_id=strategy_id,
        start_date=start_date,
        end_date=end_date,
        initial_capital=initial_capital,
        symbols=[symbol]
    )


async def paper_trading_backtest(
    strategy_id: str,
    symbols: List[str],
    duration_days: int = 30
) -> BacktestResult:
    """Run a backtest simulating paper trading conditions"""
    
    service = BacktestingService()
    end_date = datetime.now()
    start_date = end_date - timedelta(days=duration_days)
    
    # Use more realistic paper trading settings
    config_overrides = {
        'commission_rate': 0.0,  # Many brokers offer commission-free trading
        'slippage_rate': 0.001,  # Slightly higher slippage for market orders
        'max_position_size': 0.2  # Allow larger positions for testing
    }
    
    return await service.run_strategy_backtest(
        strategy_id=strategy_id,
        start_date=start_date,
        end_date=end_date,
        symbols=symbols,
        config_overrides=config_overrides
    )