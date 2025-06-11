"""
Advanced Performance Analytics Service for Backtesting

This service provides comprehensive performance metrics, risk analysis,
drawdown calculations, trade analysis, and benchmark comparisons.
"""

import logging
from typing import Dict, List, Optional, Any, Tuple
from datetime import datetime, timedelta
from dataclasses import dataclass
import pandas as pd
import numpy as np
from scipy import stats
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from ..core.database import AsyncSessionLocal
from ..models.backtest import BacktestResult
from ..models.trade import Trade
from ..models.market_data import MarketData
from ..models.enums import Timeframe

logger = logging.getLogger(__name__)


@dataclass
class DrawdownPeriod:
    """Represents a drawdown period"""
    start_date: datetime
    end_date: datetime
    duration_days: int
    depth: float  # Maximum drawdown depth
    recovery_date: Optional[datetime] = None
    recovery_days: Optional[int] = None


@dataclass
class TradeAnalysis:
    """Detailed trade analysis results"""
    total_trades: int
    winning_trades: int
    losing_trades: int
    win_rate: float
    avg_win: float
    avg_loss: float
    largest_win: float
    largest_loss: float
    avg_trade_duration: float
    profit_factor: float
    expectancy: float
    consecutive_wins: int
    consecutive_losses: int
    win_loss_ratio: float


@dataclass
class RiskMetrics:
    """Comprehensive risk analysis metrics"""
    volatility: float
    downside_volatility: float
    upside_volatility: float
    var_95: float  # Value at Risk (95%)
    cvar_95: float  # Conditional Value at Risk (95%)
    maximum_drawdown: float
    average_drawdown: float
    drawdown_periods: List[DrawdownPeriod]
    calmar_ratio: float
    sterling_ratio: float
    recovery_factor: float
    ulcer_index: float


@dataclass
class ReturnMetrics:
    """Return-based performance metrics"""
    total_return: float
    annualized_return: float
    geometric_mean_return: float
    arithmetic_mean_return: float
    cumulative_return: float
    best_month: float
    worst_month: float
    positive_months: int
    negative_months: int
    gain_to_pain_ratio: float


@dataclass
class BenchmarkComparison:
    """Benchmark comparison results"""
    benchmark_symbol: str
    benchmark_return: float
    excess_return: float
    tracking_error: float
    information_ratio: float
    beta: float
    alpha: float
    correlation: float
    up_capture: float
    down_capture: float


@dataclass
class PerformanceReport:
    """Comprehensive performance analysis report"""
    backtest_id: str
    strategy_name: str
    period_start: datetime
    period_end: datetime
    return_metrics: ReturnMetrics
    risk_metrics: RiskMetrics
    trade_analysis: TradeAnalysis
    sharpe_ratio: float
    sortino_ratio: float
    treynor_ratio: Optional[float]
    benchmark_comparison: Optional[BenchmarkComparison]
    monthly_returns: Dict[str, float]
    rolling_metrics: Dict[str, List[float]]
    equity_curve: List[Tuple[datetime, float]]
    drawdown_curve: List[Tuple[datetime, float]]


class PerformanceAnalyticsService:
    """Advanced performance analytics service"""
    
    async def generate_comprehensive_report(
        self,
        backtest_id: str,
        benchmark_symbol: str = "SPY",
        risk_free_rate: float = 0.02
    ) -> PerformanceReport:
        """Generate a comprehensive performance analysis report"""
        
        async with AsyncSessionLocal() as session:
            # Load backtest result and trades
            backtest = await self._load_backtest(session, backtest_id)
            if not backtest:
                raise ValueError(f"Backtest {backtest_id} not found")
            
            trades = await self._load_trades(session, backtest_id)
            
            # Get equity curve data (would need to be stored or reconstructed)
            equity_curve = await self._reconstruct_equity_curve(session, backtest, trades)
            
            # Calculate all metrics
            return_metrics = self._calculate_return_metrics(equity_curve, backtest.initial_capital)
            risk_metrics = await self._calculate_risk_metrics(equity_curve, backtest.initial_capital)
            trade_analysis = self._calculate_trade_analysis(trades)
            
            # Calculate ratios
            sharpe_ratio = self._calculate_sharpe_ratio(equity_curve, risk_free_rate)
            sortino_ratio = self._calculate_sortino_ratio(equity_curve, risk_free_rate)
            
            # Benchmark comparison
            benchmark_comparison = None
            if benchmark_symbol:
                benchmark_comparison = await self._calculate_benchmark_comparison(
                    session, equity_curve, benchmark_symbol, backtest.start_date, backtest.end_date
                )
            
            # Rolling metrics
            rolling_metrics = self._calculate_rolling_metrics(equity_curve)
            
            # Monthly returns
            monthly_returns = self._calculate_monthly_returns(equity_curve)
            
            return PerformanceReport(
                backtest_id=backtest_id,
                strategy_name=backtest.name,
                period_start=datetime.combine(backtest.start_date, datetime.min.time()),
                period_end=datetime.combine(backtest.end_date, datetime.min.time()),
                return_metrics=return_metrics,
                risk_metrics=risk_metrics,
                trade_analysis=trade_analysis,
                sharpe_ratio=sharpe_ratio,
                sortino_ratio=sortino_ratio,
                treynor_ratio=None,  # Would need beta calculation
                benchmark_comparison=benchmark_comparison,
                monthly_returns=monthly_returns,
                rolling_metrics=rolling_metrics,
                equity_curve=equity_curve,
                drawdown_curve=[(datetime.now(), 0.0)]  # Placeholder, will be calculated properly
            )
    
    async def _load_backtest(self, session: AsyncSession, backtest_id: str) -> Optional[BacktestResult]:
        """Load backtest result from database"""
        query = select(BacktestResult).where(BacktestResult.id == backtest_id)
        result = await session.execute(query)
        return result.scalar_one_or_none()
    
    async def _load_trades(self, session: AsyncSession, backtest_id: str) -> List[Trade]:
        """Load all trades for a backtest"""
        query = select(Trade).where(Trade.backtest_id == backtest_id).order_by(Trade.entry_time)
        result = await session.execute(query)
        return result.scalars().all()
    
    async def _reconstruct_equity_curve(
        self,
        session: AsyncSession,
        backtest: BacktestResult,
        trades: List[Trade]
    ) -> List[Tuple[datetime, float]]:
        """Reconstruct equity curve from trades (simplified version)"""
        # In a real implementation, this would reconstruct the full equity curve
        # For now, we'll create a simplified version based on cumulative P&L
        
        equity_curve = [(datetime.combine(backtest.start_date, datetime.min.time()), float(backtest.initial_capital))]
        
        current_equity = float(backtest.initial_capital)
        
        for trade in trades:
            if trade.pnl:
                current_equity += float(trade.pnl)
                equity_curve.append((trade.exit_time or trade.entry_time, current_equity))
        
        # Add final point
        if equity_curve[-1][0] != datetime.combine(backtest.end_date, datetime.min.time()):
            equity_curve.append((datetime.combine(backtest.end_date, datetime.min.time()), current_equity))
        
        return equity_curve
    
    def _calculate_return_metrics(self, equity_curve: List[Tuple[datetime, float]], initial_capital: float) -> ReturnMetrics:
        """Calculate comprehensive return metrics"""
        if len(equity_curve) < 2:
            return ReturnMetrics(0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
        
        # Extract values
        dates = [point[0] for point in equity_curve]
        values = [point[1] for point in equity_curve]
        
        # Basic returns
        total_return = (values[-1] / values[0]) - 1
        cumulative_return = values[-1] - values[0]
        
        # Time calculations
        total_days = (dates[-1] - dates[0]).days
        years = total_days / 365.25
        
        # Annualized return
        annualized_return = (1 + total_return) ** (1 / years) - 1 if years > 0 else 0
        
        # Daily returns
        daily_returns = []
        for i in range(1, len(values)):
            daily_return = (values[i] / values[i-1]) - 1
            daily_returns.append(daily_return)
        
        # Geometric and arithmetic means
        if daily_returns:
            geometric_mean = (np.prod([1 + r for r in daily_returns]) ** (1/len(daily_returns))) - 1
            arithmetic_mean = np.mean(daily_returns)
        else:
            geometric_mean = arithmetic_mean = 0
        
        # Monthly analysis
        monthly_returns = self._get_monthly_returns(equity_curve)
        monthly_values = list(monthly_returns.values())
        
        best_month = max(monthly_values) if monthly_values else 0
        worst_month = min(monthly_values) if monthly_values else 0
        positive_months = len([r for r in monthly_values if r > 0])
        negative_months = len([r for r in monthly_values if r < 0])
        
        # Gain to pain ratio
        positive_returns = [r for r in daily_returns if r > 0]
        negative_returns = [r for r in daily_returns if r < 0]
        
        total_gain = sum(positive_returns) if positive_returns else 0
        total_pain = abs(sum(negative_returns)) if negative_returns else 1e-10
        gain_to_pain_ratio = total_gain / total_pain
        
        return ReturnMetrics(
            total_return=total_return,
            annualized_return=annualized_return,
            geometric_mean_return=geometric_mean,
            arithmetic_mean_return=arithmetic_mean,
            cumulative_return=cumulative_return,
            best_month=best_month,
            worst_month=worst_month,
            positive_months=positive_months,
            negative_months=negative_months,
            gain_to_pain_ratio=gain_to_pain_ratio
        )
    
    async def _calculate_risk_metrics(self, equity_curve: List[Tuple[datetime, float]], initial_capital: float) -> RiskMetrics:
        """Calculate comprehensive risk metrics"""
        if len(equity_curve) < 2:
            return RiskMetrics(0, 0, 0, 0, 0, 0, 0, [], 0, 0, 0, 0)
        
        # Extract values and calculate returns
        values = [point[1] for point in equity_curve]
        daily_returns = [(values[i] / values[i-1]) - 1 for i in range(1, len(values))]
        
        if not daily_returns:
            return RiskMetrics(0, 0, 0, 0, 0, 0, 0, [], 0, 0, 0, 0)
        
        # Volatility calculations
        volatility = np.std(daily_returns) * np.sqrt(252)  # Annualized
        
        positive_returns = [r for r in daily_returns if r > 0]
        negative_returns = [r for r in daily_returns if r < 0]
        
        upside_volatility = np.std(positive_returns) * np.sqrt(252) if positive_returns else 0
        downside_volatility = np.std(negative_returns) * np.sqrt(252) if negative_returns else 0
        
        # VaR and CVaR (95% confidence)
        var_95 = np.percentile(daily_returns, 5)  # 5th percentile
        cvar_95 = np.mean([r for r in daily_returns if r <= var_95]) if any(r <= var_95 for r in daily_returns) else var_95
        
        # Drawdown analysis
        drawdown_periods = self._calculate_drawdown_periods(equity_curve)
        maximum_drawdown = max([dd.depth for dd in drawdown_periods]) if drawdown_periods else 0
        average_drawdown = np.mean([dd.depth for dd in drawdown_periods]) if drawdown_periods else 0
        
        # Risk-adjusted ratios
        annualized_return = ((values[-1] / values[0]) ** (252 / len(values))) - 1
        
        calmar_ratio = annualized_return / maximum_drawdown if maximum_drawdown > 0 else 0
        sterling_ratio = annualized_return / average_drawdown if average_drawdown > 0 else 0
        recovery_factor = (values[-1] - values[0]) / maximum_drawdown if maximum_drawdown > 0 else 0
        
        # Ulcer Index
        ulcer_index = self._calculate_ulcer_index(equity_curve)
        
        return RiskMetrics(
            volatility=volatility,
            downside_volatility=downside_volatility,
            upside_volatility=upside_volatility,
            var_95=var_95,
            cvar_95=cvar_95,
            maximum_drawdown=maximum_drawdown,
            average_drawdown=average_drawdown,
            drawdown_periods=drawdown_periods,
            calmar_ratio=calmar_ratio,
            sterling_ratio=sterling_ratio,
            recovery_factor=recovery_factor,
            ulcer_index=ulcer_index
        )
    
    def _calculate_trade_analysis(self, trades: List[Trade]) -> TradeAnalysis:
        """Calculate detailed trade analysis"""
        if not trades:
            return TradeAnalysis(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
        
        # Basic trade statistics
        total_trades = len(trades)
        winning_trades = len([t for t in trades if t.pnl and float(t.pnl) > 0])
        losing_trades = len([t for t in trades if t.pnl and float(t.pnl) < 0])
        
        win_rate = winning_trades / total_trades if total_trades > 0 else 0
        
        # P&L analysis
        winning_pnls = [float(t.pnl) for t in trades if t.pnl and float(t.pnl) > 0]
        losing_pnls = [float(t.pnl) for t in trades if t.pnl and float(t.pnl) < 0]
        all_pnls = [float(t.pnl) for t in trades if t.pnl]
        
        avg_win = np.mean(winning_pnls) if winning_pnls else 0
        avg_loss = np.mean(losing_pnls) if losing_pnls else 0
        largest_win = max(winning_pnls) if winning_pnls else 0
        largest_loss = min(losing_pnls) if losing_pnls else 0
        
        # Trade duration (simplified - would need more data)
        avg_trade_duration = 1.0  # Placeholder
        
        # Advanced metrics
        gross_profit = sum(winning_pnls) if winning_pnls else 0
        gross_loss = abs(sum(losing_pnls)) if losing_pnls else 1e-10
        profit_factor = gross_profit / gross_loss
        
        expectancy = np.mean(all_pnls) if all_pnls else 0
        
        # Consecutive wins/losses
        consecutive_wins = self._calculate_max_consecutive(trades, True)
        consecutive_losses = self._calculate_max_consecutive(trades, False)
        
        win_loss_ratio = avg_win / abs(avg_loss) if avg_loss < 0 else 0
        
        return TradeAnalysis(
            total_trades=total_trades,
            winning_trades=winning_trades,
            losing_trades=losing_trades,
            win_rate=win_rate,
            avg_win=avg_win,
            avg_loss=avg_loss,
            largest_win=largest_win,
            largest_loss=largest_loss,
            avg_trade_duration=avg_trade_duration,
            profit_factor=profit_factor,
            expectancy=expectancy,
            consecutive_wins=consecutive_wins,
            consecutive_losses=consecutive_losses,
            win_loss_ratio=win_loss_ratio
        )
    
    def _calculate_drawdown_periods(self, equity_curve: List[Tuple[datetime, float]]) -> List[DrawdownPeriod]:
        """Calculate detailed drawdown periods"""
        if len(equity_curve) < 2:
            return []
        
        values = [point[1] for point in equity_curve]
        dates = [point[0] for point in equity_curve]
        
        # Calculate running maximum (peak)
        peaks = []
        current_peak = values[0]
        for value in values:
            if value > current_peak:
                current_peak = value
            peaks.append(current_peak)
        
        # Calculate drawdowns
        drawdowns = [(peaks[i] - values[i]) / peaks[i] for i in range(len(values))]
        
        # Identify drawdown periods
        periods = []
        in_drawdown = False
        start_idx = 0
        max_dd = 0
        
        for i, dd in enumerate(drawdowns):
            if dd > 0 and not in_drawdown:
                # Start of drawdown
                in_drawdown = True
                start_idx = i
                max_dd = dd
            elif dd > 0 and in_drawdown:
                # Continue drawdown
                max_dd = max(max_dd, dd)
            elif dd == 0 and in_drawdown:
                # End of drawdown (recovery)
                duration = i - start_idx
                period = DrawdownPeriod(
                    start_date=dates[start_idx],
                    end_date=dates[i],
                    duration_days=duration,
                    depth=max_dd,
                    recovery_date=dates[i] if i < len(dates) else None,
                    recovery_days=duration
                )
                periods.append(period)
                in_drawdown = False
        
        # Handle case where drawdown period extends to the end
        if in_drawdown:
            duration = len(drawdowns) - 1 - start_idx
            period = DrawdownPeriod(
                start_date=dates[start_idx],
                end_date=dates[-1],
                duration_days=duration,
                depth=max_dd,
                recovery_date=None,
                recovery_days=None
            )
            periods.append(period)
        
        return periods
    
    def _calculate_ulcer_index(self, equity_curve: List[Tuple[datetime, float]]) -> float:
        """Calculate Ulcer Index (a measure of downside risk)"""
        if len(equity_curve) < 2:
            return 0
        
        values = [point[1] for point in equity_curve]
        
        # Calculate running maximum
        peaks = []
        current_peak = values[0]
        for value in values:
            if value > current_peak:
                current_peak = value
            peaks.append(current_peak)
        
        # Calculate percentage drawdowns
        drawdowns = [((peaks[i] - values[i]) / peaks[i]) * 100 for i in range(len(values))]
        
        # Ulcer Index is the square root of the mean of squared drawdowns
        squared_drawdowns = [dd ** 2 for dd in drawdowns]
        ulcer_index = np.sqrt(np.mean(squared_drawdowns))
        
        return ulcer_index
    
    def _calculate_max_consecutive(self, trades: List[Trade], winning: bool) -> int:
        """Calculate maximum consecutive wins or losses"""
        if not trades:
            return 0
        
        max_consecutive = 0
        current_consecutive = 0
        
        for trade in trades:
            if not trade.pnl:
                continue
            
            is_win = float(trade.pnl) > 0
            
            if is_win == winning:
                current_consecutive += 1
                max_consecutive = max(max_consecutive, current_consecutive)
            else:
                current_consecutive = 0
        
        return max_consecutive
    
    def _calculate_sharpe_ratio(self, equity_curve: List[Tuple[datetime, float]], risk_free_rate: float) -> float:
        """Calculate Sharpe ratio"""
        if len(equity_curve) < 2:
            return 0
        
        values = [point[1] for point in equity_curve]
        daily_returns = [(values[i] / values[i-1]) - 1 for i in range(1, len(values))]
        
        if not daily_returns:
            return 0
        
        excess_returns = [r - (risk_free_rate / 252) for r in daily_returns]
        
        if np.std(excess_returns) == 0:
            return 0
        
        return np.mean(excess_returns) / np.std(excess_returns) * np.sqrt(252)
    
    def _calculate_sortino_ratio(self, equity_curve: List[Tuple[datetime, float]], risk_free_rate: float) -> float:
        """Calculate Sortino ratio (uses downside deviation)"""
        if len(equity_curve) < 2:
            return 0
        
        values = [point[1] for point in equity_curve]
        daily_returns = [(values[i] / values[i-1]) - 1 for i in range(1, len(values))]
        
        if not daily_returns:
            return 0
        
        excess_returns = [r - (risk_free_rate / 252) for r in daily_returns]
        downside_returns = [r for r in excess_returns if r < 0]
        
        if not downside_returns or np.std(downside_returns) == 0:
            return 0
        
        return np.mean(excess_returns) / np.std(downside_returns) * np.sqrt(252)
    
    async def _calculate_benchmark_comparison(
        self,
        session: AsyncSession,
        equity_curve: List[Tuple[datetime, float]],
        benchmark_symbol: str,
        start_date,
        end_date
    ) -> Optional[BenchmarkComparison]:
        """Calculate benchmark comparison metrics"""
        try:
            # Load benchmark data
            benchmark_data = await self._load_benchmark_data(session, benchmark_symbol, start_date, end_date)
            
            if not benchmark_data:
                return None
            
            # Calculate benchmark returns
            benchmark_returns = [(benchmark_data[i][1] / benchmark_data[i-1][1]) - 1 
                               for i in range(1, len(benchmark_data))]
            
            # Calculate portfolio returns
            values = [point[1] for point in equity_curve]
            portfolio_returns = [(values[i] / values[i-1]) - 1 for i in range(1, len(values))]
            
            # Align return series (simplified)
            min_length = min(len(benchmark_returns), len(portfolio_returns))
            benchmark_returns = benchmark_returns[:min_length]
            portfolio_returns = portfolio_returns[:min_length]
            
            if not benchmark_returns or not portfolio_returns:
                return None
            
            # Calculate metrics
            benchmark_total_return = (benchmark_data[-1][1] / benchmark_data[0][1]) - 1
            portfolio_total_return = (values[-1] / values[0]) - 1
            excess_return = portfolio_total_return - benchmark_total_return
            
            # Tracking error
            excess_returns = [p - b for p, b in zip(portfolio_returns, benchmark_returns)]
            tracking_error = np.std(excess_returns) * np.sqrt(252)
            
            # Information ratio
            information_ratio = np.mean(excess_returns) / np.std(excess_returns) * np.sqrt(252) if np.std(excess_returns) > 0 else 0
            
            # Beta and Alpha
            if len(portfolio_returns) > 1 and len(benchmark_returns) > 1:
                beta, alpha_intercept, correlation, p_value, std_err = stats.linregress(benchmark_returns, portfolio_returns)
                alpha = alpha_intercept
            else:
                beta = alpha = correlation = 0
            
            # Up/Down capture
            up_periods = [(p, b) for p, b in zip(portfolio_returns, benchmark_returns) if b > 0]
            down_periods = [(p, b) for p, b in zip(portfolio_returns, benchmark_returns) if b < 0]
            
            up_capture = np.mean([p for p, b in up_periods]) / np.mean([b for p, b in up_periods]) if up_periods else 0
            down_capture = np.mean([p for p, b in down_periods]) / np.mean([b for p, b in down_periods]) if down_periods else 0
            
            return BenchmarkComparison(
                benchmark_symbol=benchmark_symbol,
                benchmark_return=benchmark_total_return,
                excess_return=excess_return,
                tracking_error=tracking_error,
                information_ratio=information_ratio,
                beta=beta,
                alpha=alpha,
                correlation=correlation,
                up_capture=up_capture,
                down_capture=down_capture
            )
            
        except Exception as e:
            logger.error(f"Error calculating benchmark comparison: {str(e)}")
            return None
    
    async def _load_benchmark_data(
        self,
        session: AsyncSession,
        symbol: str,
        start_date,
        end_date
    ) -> List[Tuple[datetime, float]]:
        """Load benchmark market data"""
        query = select(MarketData).where(
            and_(
                MarketData.symbol == symbol,
                MarketData.timeframe == Timeframe.ONE_DAY,
                MarketData.timestamp >= start_date,
                MarketData.timestamp <= end_date
            )
        ).order_by(MarketData.timestamp)
        
        result = await session.execute(query)
        data_points = result.scalars().all()
        
        return [(point.timestamp, float(point.close)) for point in data_points]
    
    def _calculate_rolling_metrics(self, equity_curve: List[Tuple[datetime, float]]) -> Dict[str, List[float]]:
        """Calculate rolling performance metrics"""
        if len(equity_curve) < 30:  # Need at least 30 points for rolling metrics
            return {}
        
        values = [point[1] for point in equity_curve]
        window_size = min(30, len(values) // 4)  # Use 30-day window or 1/4 of data
        
        rolling_returns = []
        rolling_volatility = []
        rolling_sharpe = []
        
        for i in range(window_size, len(values)):
            window_values = values[i-window_size:i+1]
            window_returns = [(window_values[j] / window_values[j-1]) - 1 for j in range(1, len(window_values))]
            
            if window_returns:
                # Annualized return for the window
                period_return = (window_values[-1] / window_values[0]) - 1
                annualized_return = (1 + period_return) ** (252 / window_size) - 1
                rolling_returns.append(annualized_return)
                
                # Volatility
                volatility = np.std(window_returns) * np.sqrt(252)
                rolling_volatility.append(volatility)
                
                # Sharpe ratio (simplified)
                excess_returns = [r - 0.02/252 for r in window_returns]
                sharpe = np.mean(excess_returns) / np.std(excess_returns) * np.sqrt(252) if np.std(excess_returns) > 0 else 0
                rolling_sharpe.append(sharpe)
        
        return {
            'rolling_returns': rolling_returns,
            'rolling_volatility': rolling_volatility,
            'rolling_sharpe': rolling_sharpe
        }
    
    def _calculate_monthly_returns(self, equity_curve: List[Tuple[datetime, float]]) -> Dict[str, float]:
        """Calculate monthly returns"""
        if len(equity_curve) < 2:
            return {}
        
        # Group by month
        monthly_data = {}
        for date, value in equity_curve:
            month_key = date.strftime('%Y-%m')
            if month_key not in monthly_data:
                monthly_data[month_key] = []
            monthly_data[month_key].append(value)
        
        # Calculate monthly returns
        monthly_returns = {}
        for month, values in monthly_data.items():
            if len(values) > 1:
                monthly_return = (values[-1] / values[0]) - 1
                monthly_returns[month] = monthly_return
        
        return monthly_returns
    
    def _get_monthly_returns(self, equity_curve: List[Tuple[datetime, float]]) -> Dict[str, float]:
        """Helper method to get monthly returns"""
        return self._calculate_monthly_returns(equity_curve)