"""
Performance Analytics API endpoints for advanced backtesting metrics.
"""

from fastapi import APIRouter, HTTPException, Depends, Query
from typing import List, Optional, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field
import logging

from ..services.performance_analytics import PerformanceAnalyticsService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/performance", tags=["performance_analytics"])


# Response Models
class DrawdownPeriodResponse(BaseModel):
    """Response model for drawdown periods"""
    start_date: datetime
    end_date: datetime
    duration_days: int
    depth: float
    recovery_date: Optional[datetime]
    recovery_days: Optional[int]


class TradeAnalysisResponse(BaseModel):
    """Response model for trade analysis"""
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


class RiskMetricsResponse(BaseModel):
    """Response model for risk metrics"""
    volatility: float
    downside_volatility: float
    upside_volatility: float
    var_95: float
    cvar_95: float
    maximum_drawdown: float
    average_drawdown: float
    drawdown_periods: List[DrawdownPeriodResponse]
    calmar_ratio: float
    sterling_ratio: float
    recovery_factor: float
    ulcer_index: float


class ReturnMetricsResponse(BaseModel):
    """Response model for return metrics"""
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


class BenchmarkComparisonResponse(BaseModel):
    """Response model for benchmark comparison"""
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


class PerformanceReportResponse(BaseModel):
    """Response model for comprehensive performance report"""
    backtest_id: str
    strategy_name: str
    period_start: datetime
    period_end: datetime
    return_metrics: ReturnMetricsResponse
    risk_metrics: RiskMetricsResponse
    trade_analysis: TradeAnalysisResponse
    sharpe_ratio: float
    sortino_ratio: float
    treynor_ratio: Optional[float]
    benchmark_comparison: Optional[BenchmarkComparisonResponse]
    monthly_returns: Dict[str, float]
    rolling_metrics: Dict[str, List[float]]
    equity_curve: List[List[Any]]  # [timestamp, value] pairs
    drawdown_curve: List[List[Any]]  # [timestamp, drawdown] pairs


def get_performance_service() -> PerformanceAnalyticsService:
    """Dependency to get performance analytics service"""
    return PerformanceAnalyticsService()


@router.get("/report/{backtest_id}", response_model=PerformanceReportResponse)
async def get_comprehensive_performance_report(
    backtest_id: str,
    benchmark_symbol: str = Query("SPY", description="Benchmark symbol for comparison"),
    risk_free_rate: float = Query(0.02, description="Risk-free rate for calculations"),
    service: PerformanceAnalyticsService = Depends(get_performance_service)
):
    """
    Generate a comprehensive performance analysis report for a backtest
    
    This endpoint provides detailed performance analytics including:
    - Return metrics (total, annualized, geometric mean, etc.)
    - Risk metrics (volatility, VaR, drawdown analysis, etc.)
    - Trade analysis (win rate, profit factor, consecutive wins/losses)
    - Benchmark comparison (alpha, beta, tracking error, etc.)
    - Rolling performance metrics
    - Monthly returns breakdown
    """
    try:
        report = await service.generate_comprehensive_report(
            backtest_id=backtest_id,
            benchmark_symbol=benchmark_symbol,
            risk_free_rate=risk_free_rate
        )
        
        # Convert to response model
        return PerformanceReportResponse(
            backtest_id=report.backtest_id,
            strategy_name=report.strategy_name,
            period_start=report.period_start,
            period_end=report.period_end,
            return_metrics=ReturnMetricsResponse(**report.return_metrics.__dict__),
            risk_metrics=RiskMetricsResponse(
                volatility=report.risk_metrics.volatility,
                downside_volatility=report.risk_metrics.downside_volatility,
                upside_volatility=report.risk_metrics.upside_volatility,
                var_95=report.risk_metrics.var_95,
                cvar_95=report.risk_metrics.cvar_95,
                maximum_drawdown=report.risk_metrics.maximum_drawdown,
                average_drawdown=report.risk_metrics.average_drawdown,
                drawdown_periods=[
                    DrawdownPeriodResponse(**dp.__dict__)
                    for dp in report.risk_metrics.drawdown_periods
                ],
                calmar_ratio=report.risk_metrics.calmar_ratio,
                sterling_ratio=report.risk_metrics.sterling_ratio,
                recovery_factor=report.risk_metrics.recovery_factor,
                ulcer_index=report.risk_metrics.ulcer_index
            ),
            trade_analysis=TradeAnalysisResponse(**report.trade_analysis.__dict__),
            sharpe_ratio=report.sharpe_ratio,
            sortino_ratio=report.sortino_ratio,
            treynor_ratio=report.treynor_ratio,
            benchmark_comparison=BenchmarkComparisonResponse(**report.benchmark_comparison.__dict__) if report.benchmark_comparison else None,
            monthly_returns=report.monthly_returns,
            rolling_metrics=report.rolling_metrics,
            equity_curve=[[point[0].isoformat(), point[1]] for point in report.equity_curve],
            drawdown_curve=[[point[0].isoformat(), point[1]] for point in report.drawdown_curve]
        )
        
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to generate performance report: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to generate performance report")


@router.get("/drawdown-analysis/{backtest_id}")
async def get_drawdown_analysis(
    backtest_id: str,
    service: PerformanceAnalyticsService = Depends(get_performance_service)
):
    """
    Get detailed drawdown analysis for a backtest
    
    Returns comprehensive drawdown statistics including:
    - Individual drawdown periods with start/end dates
    - Maximum drawdown depth and duration
    - Recovery periods and recovery factor
    - Ulcer Index for downside risk measurement
    """
    try:
        report = await service.generate_comprehensive_report(backtest_id)
        
        return {
            "drawdown_periods": [
                {
                    "start_date": dp.start_date.isoformat(),
                    "end_date": dp.end_date.isoformat(),
                    "duration_days": dp.duration_days,
                    "depth": dp.depth,
                    "recovery_date": dp.recovery_date.isoformat() if dp.recovery_date else None,
                    "recovery_days": dp.recovery_days
                }
                for dp in report.risk_metrics.drawdown_periods
            ],
            "summary": {
                "maximum_drawdown": report.risk_metrics.maximum_drawdown,
                "average_drawdown": report.risk_metrics.average_drawdown,
                "total_drawdown_periods": len(report.risk_metrics.drawdown_periods),
                "ulcer_index": report.risk_metrics.ulcer_index,
                "recovery_factor": report.risk_metrics.recovery_factor
            }
        }
        
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to get drawdown analysis: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to get drawdown analysis")


@router.get("/trade-analysis/{backtest_id}")
async def get_trade_analysis(
    backtest_id: str,
    service: PerformanceAnalyticsService = Depends(get_performance_service)
):
    """
    Get detailed trade-by-trade analysis for a backtest
    
    Returns comprehensive trade statistics including:
    - Win/loss rates and ratios
    - Average win and loss amounts
    - Consecutive wins/losses streaks
    - Profit factor and expectancy
    - Trade duration analysis
    """
    try:
        report = await service.generate_comprehensive_report(backtest_id)
        
        return {
            "trade_statistics": {
                "total_trades": report.trade_analysis.total_trades,
                "winning_trades": report.trade_analysis.winning_trades,
                "losing_trades": report.trade_analysis.losing_trades,
                "win_rate": report.trade_analysis.win_rate,
                "avg_win": report.trade_analysis.avg_win,
                "avg_loss": report.trade_analysis.avg_loss,
                "largest_win": report.trade_analysis.largest_win,
                "largest_loss": report.trade_analysis.largest_loss,
                "profit_factor": report.trade_analysis.profit_factor,
                "expectancy": report.trade_analysis.expectancy,
                "win_loss_ratio": report.trade_analysis.win_loss_ratio
            },
            "streaks": {
                "consecutive_wins": report.trade_analysis.consecutive_wins,
                "consecutive_losses": report.trade_analysis.consecutive_losses
            },
            "duration": {
                "avg_trade_duration": report.trade_analysis.avg_trade_duration
            }
        }
        
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to get trade analysis: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to get trade analysis")


@router.get("/benchmark-comparison/{backtest_id}")
async def get_benchmark_comparison(
    backtest_id: str,
    benchmark_symbol: str = Query("SPY", description="Benchmark symbol"),
    service: PerformanceAnalyticsService = Depends(get_performance_service)
):
    """
    Compare backtest performance against a benchmark
    
    Returns detailed comparison metrics including:
    - Alpha and Beta coefficients
    - Tracking error and information ratio
    - Up/down capture ratios
    - Correlation with benchmark
    - Excess returns over benchmark
    """
    try:
        report = await service.generate_comprehensive_report(
            backtest_id=backtest_id,
            benchmark_symbol=benchmark_symbol
        )
        
        if not report.benchmark_comparison:
            raise HTTPException(
                status_code=404, 
                detail=f"Benchmark data not available for {benchmark_symbol}"
            )
        
        return {
            "benchmark_symbol": report.benchmark_comparison.benchmark_symbol,
            "returns_comparison": {
                "benchmark_return": report.benchmark_comparison.benchmark_return,
                "excess_return": report.benchmark_comparison.excess_return
            },
            "risk_adjusted_metrics": {
                "alpha": report.benchmark_comparison.alpha,
                "beta": report.benchmark_comparison.beta,
                "tracking_error": report.benchmark_comparison.tracking_error,
                "information_ratio": report.benchmark_comparison.information_ratio,
                "correlation": report.benchmark_comparison.correlation
            },
            "capture_ratios": {
                "up_capture": report.benchmark_comparison.up_capture,
                "down_capture": report.benchmark_comparison.down_capture
            }
        }
        
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to get benchmark comparison: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to get benchmark comparison")


@router.get("/rolling-metrics/{backtest_id}")
async def get_rolling_metrics(
    backtest_id: str,
    window_size: int = Query(30, description="Rolling window size in days", ge=10, le=120),
    service: PerformanceAnalyticsService = Depends(get_performance_service)
):
    """
    Get rolling performance metrics over time
    
    Returns time-series data for rolling metrics including:
    - Rolling returns (annualized)
    - Rolling volatility
    - Rolling Sharpe ratio
    - Rolling maximum drawdown
    """
    try:
        report = await service.generate_comprehensive_report(backtest_id)
        
        return {
            "window_size": window_size,
            "metrics": report.rolling_metrics,
            "data_points": len(report.rolling_metrics.get('rolling_returns', [])),
            "period": {
                "start": report.period_start.isoformat(),
                "end": report.period_end.isoformat()
            }
        }
        
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to get rolling metrics: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to get rolling metrics")


@router.get("/monthly-breakdown/{backtest_id}")
async def get_monthly_breakdown(
    backtest_id: str,
    service: PerformanceAnalyticsService = Depends(get_performance_service)
):
    """
    Get monthly performance breakdown
    
    Returns month-by-month performance data including:
    - Monthly returns
    - Best and worst performing months
    - Monthly win rate
    - Seasonal patterns analysis
    """
    try:
        report = await service.generate_comprehensive_report(backtest_id)
        
        monthly_data = []
        for month, return_value in report.monthly_returns.items():
            monthly_data.append({
                "month": month,
                "return": return_value,
                "is_positive": return_value > 0
            })
        
        # Sort by month
        monthly_data.sort(key=lambda x: x["month"])
        
        return {
            "monthly_returns": monthly_data,
            "summary": {
                "best_month": report.return_metrics.best_month,
                "worst_month": report.return_metrics.worst_month,
                "positive_months": report.return_metrics.positive_months,
                "negative_months": report.return_metrics.negative_months,
                "total_months": len(report.monthly_returns)
            }
        }
        
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to get monthly breakdown: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to get monthly breakdown")


@router.get("/risk-metrics/{backtest_id}")
async def get_risk_metrics(
    backtest_id: str,
    service: PerformanceAnalyticsService = Depends(get_performance_service)
):
    """
    Get comprehensive risk analysis metrics
    
    Returns detailed risk measurements including:
    - Volatility measures (total, upside, downside)
    - Value at Risk (VaR) and Conditional VaR
    - Various risk-adjusted ratios
    - Drawdown statistics
    """
    try:
        report = await service.generate_comprehensive_report(backtest_id)
        
        return {
            "volatility_metrics": {
                "total_volatility": report.risk_metrics.volatility,
                "upside_volatility": report.risk_metrics.upside_volatility,
                "downside_volatility": report.risk_metrics.downside_volatility
            },
            "value_at_risk": {
                "var_95": report.risk_metrics.var_95,
                "cvar_95": report.risk_metrics.cvar_95
            },
            "drawdown_metrics": {
                "maximum_drawdown": report.risk_metrics.maximum_drawdown,
                "average_drawdown": report.risk_metrics.average_drawdown,
                "ulcer_index": report.risk_metrics.ulcer_index
            },
            "risk_adjusted_ratios": {
                "sharpe_ratio": report.sharpe_ratio,
                "sortino_ratio": report.sortino_ratio,
                "calmar_ratio": report.risk_metrics.calmar_ratio,
                "sterling_ratio": report.risk_metrics.sterling_ratio,
                "recovery_factor": report.risk_metrics.recovery_factor
            }
        }
        
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to get risk metrics: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to get risk metrics")