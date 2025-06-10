"""
CLI tools for data quality management and monitoring.

This module provides command-line tools for:
- Running data quality validation on historical data
- Generating quality reports
- Managing quality thresholds
- Monitoring anomalies
- Running quality audits
"""

import asyncio
import click
import json
from datetime import datetime, timedelta, timezone
from typing import List, Optional
from pathlib import Path
import structlog

from ..core.database import AsyncSessionLocal
from ..core.config import settings
from ..models.enums import Timeframe, AssetType
from ..models.data_quality import QualityThresholds, QualitySeverity
from ..services.data_quality import get_data_quality_service
from ..services.anomaly_detection import get_anomaly_detection_service
from ..services.historical_backfill import get_backfill_service

logger = structlog.get_logger()


@click.group()
def quality():
    """Data quality management commands."""
    pass


@quality.command()
@click.option('--symbols', '-s', multiple=True, help='Symbols to validate (default: all)')
@click.option('--timeframe', '-t', 
              type=click.Choice(['1min', '5min', '15min', '30min', '1hour', '1day']),
              default='1min', help='Timeframe to validate')
@click.option('--start-date', '-f', help='Start date (YYYY-MM-DD)')
@click.option('--end-date', '-e', help='End date (YYYY-MM-DD)')
@click.option('--days-back', '-d', type=int, default=7, help='Days back from today (if no dates specified)')
@click.option('--enable-anomaly-detection/--disable-anomaly-detection', default=True,
              help='Enable/disable anomaly detection')
@click.option('--batch-size', '-b', type=int, default=1000, help='Batch size for processing')
@click.option('--output', '-o', help='Output file for results (JSON format)')
@click.option('--verbose', '-v', is_flag=True, help='Verbose output')
def validate(symbols, timeframe, start_date, end_date, days_back, enable_anomaly_detection, 
             batch_size, output, verbose):
    """Validate historical data quality."""
    asyncio.run(_validate_data(
        symbols, timeframe, start_date, end_date, days_back, 
        enable_anomaly_detection, batch_size, output, verbose
    ))


async def _validate_data(symbols, timeframe_str, start_date, end_date, days_back,
                        enable_anomaly_detection, batch_size, output, verbose):
    """Async implementation of data validation."""
    # Initialize services
    quality_service = get_data_quality_service()
    await quality_service.initialize()
    
    # Parse timeframe
    timeframe = _parse_timeframe(timeframe_str)
    
    # Parse dates
    if start_date and end_date:
        start_dt = datetime.strptime(start_date, '%Y-%m-%d').replace(tzinfo=timezone.utc)
        end_dt = datetime.strptime(end_date, '%Y-%m-%d').replace(tzinfo=timezone.utc)
    else:
        end_dt = datetime.now(timezone.utc)
        start_dt = end_dt - timedelta(days=days_back)
    
    # Get symbols to process
    if not symbols:
        symbols = await _get_all_symbols()
    
    click.echo(f"Validating data quality for {len(symbols)} symbols from {start_dt.date()} to {end_dt.date()}")
    
    total_validated = 0
    total_issues = 0
    total_anomalies = 0
    validation_results = []
    
    async with AsyncSessionLocal() as session:
        from sqlalchemy import select, and_
        from ..models.market_data import MarketData
        
        for symbol in symbols:
            if verbose:
                click.echo(f"Processing {symbol}...")
            
            # Get data for this symbol
            stmt = select(MarketData).where(
                and_(
                    MarketData.symbol == symbol,
                    MarketData.timeframe == timeframe,
                    MarketData.timestamp >= start_dt,
                    MarketData.timestamp <= end_dt
                )
            ).order_by(MarketData.timestamp)
            
            result = await session.execute(stmt)
            records = result.scalars().all()
            
            symbol_issues = 0
            symbol_anomalies = 0
            
            # Process in batches
            for i in range(0, len(records), batch_size):
                batch = records[i:i + batch_size]
                
                for record in batch:
                    # Convert to dict for validation
                    data_dict = {
                        'symbol': record.symbol,
                        'timestamp': record.timestamp,
                        'open': float(record.open) if record.open else 0,
                        'high': float(record.high) if record.high else 0,
                        'low': float(record.low) if record.low else 0,
                        'close': float(record.close) if record.close else 0,
                        'volume': record.volume or 0,
                        'vwap': float(record.vwap) if record.vwap else None,
                        'trade_count': record.trade_count
                    }
                    
                    # Validate
                    validation_result = await quality_service.validate_market_data(
                        data_dict, timeframe, enable_anomaly_detection
                    )
                    
                    total_validated += 1
                    symbol_issues += len(validation_result.issues)
                    symbol_anomalies += len(validation_result.anomalies)
                    
                    if output or verbose:
                        validation_results.append({
                            'symbol': symbol,
                            'timestamp': record.timestamp.isoformat(),
                            'quality_score': validation_result.quality_score,
                            'is_valid': validation_result.is_valid,
                            'issues_count': len(validation_result.issues),
                            'anomalies_count': len(validation_result.anomalies),
                            'issues': validation_result.issues,
                            'anomalies': validation_result.anomalies
                        })
            
            total_issues += symbol_issues
            total_anomalies += symbol_anomalies
            
            if verbose:
                click.echo(f"  {symbol}: {len(records)} records, {symbol_issues} issues, {symbol_anomalies} anomalies")
    
    # Summary
    click.echo(f"\nValidation Summary:")
    click.echo(f"  Records validated: {total_validated}")
    click.echo(f"  Total issues found: {total_issues}")
    click.echo(f"  Total anomalies found: {total_anomalies}")
    click.echo(f"  Overall quality: {((total_validated - total_issues) / total_validated * 100):.1f}%" if total_validated > 0 else "N/A")
    
    # Save results if requested
    if output:
        with open(output, 'w') as f:
            json.dump({
                'validation_summary': {
                    'start_date': start_dt.isoformat(),
                    'end_date': end_dt.isoformat(),
                    'timeframe': timeframe_str,
                    'symbols': list(symbols),
                    'total_validated': total_validated,
                    'total_issues': total_issues,
                    'total_anomalies': total_anomalies
                },
                'results': validation_results
            }, f, indent=2, default=str)
        click.echo(f"Results saved to {output}")


@quality.command()
@click.option('--symbols', '-s', multiple=True, help='Symbols to include (default: all)')
@click.option('--start-date', '-f', help='Start date (YYYY-MM-DD)')
@click.option('--end-date', '-e', help='End date (YYYY-MM-DD)')
@click.option('--days-back', '-d', type=int, default=30, help='Days back from today (if no dates specified)')
@click.option('--timeframes', '-t', multiple=True, 
              type=click.Choice(['1min', '5min', '15min', '30min', '1hour', '1day']),
              help='Timeframes to include (default: all)')
@click.option('--output', '-o', help='Output file for report (JSON format)')
@click.option('--format', 'output_format', type=click.Choice(['json', 'html', 'csv']), 
              default='json', help='Output format')
def report(symbols, start_date, end_date, days_back, timeframes, output, output_format):
    """Generate comprehensive quality report."""
    asyncio.run(_generate_report(
        symbols, start_date, end_date, days_back, timeframes, output, output_format
    ))


async def _generate_report(symbols, start_date, end_date, days_back, timeframes, output, output_format):
    """Async implementation of report generation."""
    # Initialize service
    quality_service = get_data_quality_service()
    await quality_service.initialize()
    
    # Parse dates
    if start_date and end_date:
        start_dt = datetime.strptime(start_date, '%Y-%m-%d').replace(tzinfo=timezone.utc)
        end_dt = datetime.strptime(end_date, '%Y-%m-%d').replace(tzinfo=timezone.utc)
    else:
        end_dt = datetime.now(timezone.utc)
        start_dt = end_dt - timedelta(days=days_back)
    
    # Parse timeframes
    if not timeframes:
        timeframes = ['1min', '1hour', '1day']
    
    parsed_timeframes = [_parse_timeframe(tf) for tf in timeframes]
    
    # Get symbols
    if not symbols:
        symbols = await _get_all_symbols()
    
    click.echo(f"Generating quality report for {len(symbols)} symbols...")
    
    # Generate report
    report = await quality_service.generate_quality_report(
        list(symbols), start_dt, end_dt, parsed_timeframes
    )
    
    # Output report
    if output_format == 'json':
        report_dict = report.model_dump()
        
        if output:
            with open(output, 'w') as f:
                json.dump(report_dict, f, indent=2, default=str)
            click.echo(f"Report saved to {output}")
        else:
            click.echo(json.dumps(report_dict, indent=2, default=str))
    
    elif output_format == 'html':
        html_content = _generate_html_report(report)
        
        if output:
            with open(output, 'w') as f:
                f.write(html_content)
            click.echo(f"HTML report saved to {output}")
        else:
            click.echo(html_content)
    
    # Print summary
    click.echo(f"\nQuality Report Summary:")
    click.echo(f"  Period: {start_dt.date()} to {end_dt.date()}")
    click.echo(f"  Symbols: {report.total_symbols}")
    click.echo(f"  Total Records: {report.total_records}")
    click.echo(f"  Overall Quality Score: {report.overall_quality_score:.3f}")
    click.echo(f"  Critical Issues: {report.critical_issues}")
    click.echo(f"  High Severity Issues: {report.high_severity_issues}")
    click.echo(f"  Total Anomalies: {report.total_anomalies}")


@quality.command()
@click.option('--min-severity', type=click.Choice(['low', 'medium', 'high', 'critical']),
              default='medium', help='Minimum severity level to show')
@click.option('--hours-back', '-h', type=int, default=24, help='Hours back to search')
@click.option('--symbol', '-s', help='Filter by symbol')
@click.option('--limit', '-l', type=int, default=50, help='Maximum number of anomalies to show')
def anomalies(min_severity, hours_back, symbol, limit):
    """Show recent anomalies."""
    asyncio.run(_show_anomalies(min_severity, hours_back, symbol, limit))


async def _show_anomalies(min_severity, hours_back, symbol, limit):
    """Async implementation of anomaly display."""
    anomaly_service = get_anomaly_detection_service()
    await anomaly_service.initialize()
    
    # Parse severity
    severity_map = {
        'low': QualitySeverity.LOW,
        'medium': QualitySeverity.MEDIUM,
        'high': QualitySeverity.HIGH,
        'critical': QualitySeverity.CRITICAL
    }
    min_sev = severity_map[min_severity]
    
    # Get anomalies
    anomalies = await anomaly_service.get_recent_anomalies(
        symbol=symbol,
        hours_back=hours_back,
        min_severity=min_sev
    )
    
    if not anomalies:
        click.echo("No anomalies found matching criteria.")
        return
    
    click.echo(f"Found {len(anomalies)} anomalies:")
    click.echo()
    
    for anomaly in anomalies[:limit]:
        click.echo(f"Symbol: {anomaly.symbol}")
        click.echo(f"Type: {anomaly.anomaly_type.value}")
        click.echo(f"Severity: {anomaly.severity.value}")
        click.echo(f"Confidence: {float(anomaly.confidence_score):.3f}")
        click.echo(f"Time: {anomaly.timestamp}")
        click.echo(f"Description: {anomaly.description}")
        click.echo(f"Algorithm: {anomaly.detection_algorithm}")
        click.echo("-" * 50)


@quality.command()
@click.option('--config-file', '-c', help='Thresholds configuration file (JSON)')
@click.option('--interactive', '-i', is_flag=True, help='Interactive threshold setting')
def thresholds(config_file, interactive):
    """Manage quality thresholds."""
    asyncio.run(_manage_thresholds(config_file, interactive))


async def _manage_thresholds(config_file, interactive):
    """Async implementation of threshold management."""
    quality_service = get_data_quality_service()
    await quality_service.initialize()
    
    if config_file:
        # Load from file
        with open(config_file, 'r') as f:
            threshold_dict = json.load(f)
        
        thresholds = QualityThresholds(**threshold_dict)
        await quality_service.update_quality_thresholds(thresholds)
        click.echo(f"Updated thresholds from {config_file}")
    
    elif interactive:
        # Interactive setting
        current = quality_service.config.thresholds
        
        click.echo("Current thresholds:")
        click.echo(json.dumps(current.model_dump(), indent=2))
        click.echo()
        
        if click.confirm("Update thresholds interactively?"):
            # This would be a more comprehensive interactive session
            new_min_overall = click.prompt(
                f"Minimum overall quality score", 
                default=current.min_overall_score,
                type=float
            )
            
            new_thresholds = QualityThresholds(
                min_overall_score=new_min_overall,
                # ... would add more interactive prompts
            )
            
            await quality_service.update_quality_thresholds(new_thresholds)
            click.echo("Thresholds updated!")
    
    else:
        # Show current thresholds
        current = quality_service.config.thresholds
        click.echo("Current quality thresholds:")
        click.echo(json.dumps(current.model_dump(), indent=2))


@quality.command()
@click.option('--symbols', '-s', multiple=True, help='Symbols to audit (default: all)')
@click.option('--days-back', '-d', type=int, default=7, help='Days back to audit')
@click.option('--fix-issues', is_flag=True, help='Attempt to fix found issues')
def audit(symbols, days_back, fix_issues):
    """Run comprehensive data quality audit."""
    asyncio.run(_run_audit(symbols, days_back, fix_issues))


async def _run_audit(symbols, days_back, fix_issues):
    """Async implementation of quality audit."""
    click.echo(f"Running data quality audit...")
    
    if not symbols:
        symbols = await _get_all_symbols()
    
    # This would be a comprehensive audit implementation
    click.echo(f"Auditing {len(symbols)} symbols for the last {days_back} days")
    
    # Run validation
    await _validate_data(
        symbols, '1min', None, None, days_back, 
        True, 1000, None, True
    )
    
    if fix_issues:
        click.echo("Issue fixing not implemented yet")


def _parse_timeframe(timeframe_str: str) -> Timeframe:
    """Parse timeframe string to enum."""
    mapping = {
        '1min': Timeframe.ONE_MINUTE,
        '5min': Timeframe.FIVE_MINUTES,
        '15min': Timeframe.FIFTEEN_MINUTES,
        '30min': Timeframe.THIRTY_MINUTES,
        '1hour': Timeframe.ONE_HOUR,
        '1day': Timeframe.ONE_DAY
    }
    return mapping.get(timeframe_str, Timeframe.ONE_MINUTE)


async def _get_all_symbols() -> List[str]:
    """Get all symbols from database."""
    async with AsyncSessionLocal() as session:
        from sqlalchemy import select, distinct
        from ..models.market_data import MarketData
        
        stmt = select(distinct(MarketData.symbol)).limit(100)  # Limit for safety
        result = await session.execute(stmt)
        return [row[0] for row in result.fetchall()]


def _generate_html_report(report) -> str:
    """Generate HTML report from quality report data."""
    html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <title>Data Quality Report - {report.report_id}</title>
        <style>
            body {{ font-family: Arial, sans-serif; margin: 20px; }}
            .summary {{ background: #f5f5f5; padding: 15px; border-radius: 5px; }}
            .metric {{ display: inline-block; margin: 10px; padding: 10px; background: white; border-radius: 3px; }}
            .critical {{ color: red; }}
            .high {{ color: orange; }}
            .medium {{ color: yellow; }}
            .low {{ color: green; }}
        </style>
    </head>
    <body>
        <h1>Data Quality Report</h1>
        <div class="summary">
            <h2>Summary</h2>
            <div class="metric">
                <h3>Overall Quality Score</h3>
                <p>{report.overall_quality_score:.3f}</p>
            </div>
            <div class="metric">
                <h3>Total Records</h3>
                <p>{report.total_records:,}</p>
            </div>
            <div class="metric">
                <h3>Critical Issues</h3>
                <p class="critical">{report.critical_issues}</p>
            </div>
            <div class="metric">
                <h3>High Severity Issues</h3>
                <p class="high">{report.high_severity_issues}</p>
            </div>
        </div>
        
        <h2>Period</h2>
        <p>From: {report.period_start}</p>
        <p>To: {report.period_end}</p>
        
        <h2>Quality Metrics</h2>
        <ul>
            <li>Average Completeness: {report.avg_completeness:.3f}</li>
            <li>Average Accuracy: {report.avg_accuracy:.3f}</li>
            <li>Average Consistency: {report.avg_consistency:.3f}</li>
            <li>Average Timeliness: {report.avg_timeliness:.3f}</li>
        </ul>
    </body>
    </html>
    """
    return html


if __name__ == '__main__':
    quality()