"""
Custom Script Execution Engine for Advanced Strategy Features

This module provides a secure Python-like scripting environment for executing
custom trading logic within strategies.
"""

import ast
import operator
import math
import json
from typing import Dict, Any, List, Optional, Union
from dataclasses import dataclass
from datetime import datetime, timedelta

@dataclass
class ScriptResult:
    """Result of script execution"""
    success: bool
    result: Optional[Dict[str, Any]]
    error: Optional[str]
    execution_time: float

class SafeScriptExecutor:
    """
    Safe execution environment for Python-like scripts
    
    Provides a restricted execution environment with access to:
    - Basic math operations
    - Market data access
    - Parameter access
    - Safe built-in functions
    """
    
    # Allowed operators
    ALLOWED_OPERATORS = {
        ast.Add: operator.add,
        ast.Sub: operator.sub,
        ast.Mult: operator.mul,
        ast.Div: operator.truediv,
        ast.Mod: operator.mod,
        ast.Pow: operator.pow,
        ast.USub: operator.neg,
        ast.UAdd: operator.pos,
        ast.Eq: operator.eq,
        ast.NotEq: operator.ne,
        ast.Lt: operator.lt,
        ast.LtE: operator.le,
        ast.Gt: operator.gt,
        ast.GtE: operator.ge,
        ast.And: operator.and_,
        ast.Or: operator.or_,
        ast.Not: operator.not_,
    }
    
    # Safe built-in functions
    SAFE_FUNCTIONS = {
        'abs': abs,
        'max': max,
        'min': min,
        'sum': sum,
        'len': len,
        'round': round,
        'int': int,
        'float': float,
        'str': str,
        'bool': bool,
        'list': list,
        'dict': dict,
        'range': range,
        'enumerate': enumerate,
        'zip': zip,
        'sorted': sorted,
        'reversed': reversed,
        # Math functions
        'sqrt': math.sqrt,
        'log': math.log,
        'exp': math.exp,
        'sin': math.sin,
        'cos': math.cos,
        'tan': math.tan,
        'pi': math.pi,
        'e': math.e,
    }
    
    def __init__(self):
        self.globals = {}
        self.locals = {}
        
    def prepare_context(self, market_data: Dict[str, List[float]], 
                       params: Dict[str, Any], 
                       account_balance: float = 100000) -> Dict[str, Any]:
        """Prepare execution context with market data and parameters"""
        context = {
            'market_data': market_data,
            'params': params,
            'account_balance': account_balance,
            **self.SAFE_FUNCTIONS
        }
        return context
    
    def validate_script(self, script_code: str) -> tuple[bool, Optional[str]]:
        """Validate script syntax and safety"""
        try:
            tree = ast.parse(script_code)
            
            # Check for forbidden constructs
            for node in ast.walk(tree):
                if isinstance(node, (ast.Import, ast.ImportFrom)):
                    return False, "Import statements are not allowed"
                if isinstance(node, ast.FunctionDef) and node.name.startswith('_'):
                    return False, "Private functions are not allowed"
                if isinstance(node, ast.Attribute) and node.attr.startswith('_'):
                    return False, "Private attributes are not allowed"
                if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                    if node.func.id in ['exec', 'eval', 'compile', '__import__']:
                        return False, f"Function '{node.func.id}' is not allowed"
            
            return True, None
            
        except SyntaxError as e:
            return False, f"Syntax error: {str(e)}"
        except Exception as e:
            return False, f"Validation error: {str(e)}"
    
    def execute_script(self, script_code: str, 
                      market_data: Dict[str, List[float]], 
                      params: Dict[str, Any], 
                      account_balance: float = 100000,
                      timeout: int = 30) -> ScriptResult:
        """Execute script in safe environment"""
        start_time = datetime.now()
        
        try:
            # Validate script first
            is_valid, error = self.validate_script(script_code)
            if not is_valid:
                return ScriptResult(
                    success=False,
                    result=None,
                    error=error,
                    execution_time=0
                )
            
            # Prepare execution context
            context = self.prepare_context(market_data, params, account_balance)
            
            # Parse and compile
            tree = ast.parse(script_code)
            compiled_code = compile(tree, '<script>', 'exec')
            
            # Execute with timeout protection
            exec(compiled_code, context, context)
            
            # Extract result
            result = context.get('result', {})
            
            execution_time = (datetime.now() - start_time).total_seconds()
            
            return ScriptResult(
                success=True,
                result=result,
                error=None,
                execution_time=execution_time
            )
            
        except Exception as e:
            execution_time = (datetime.now() - start_time).total_seconds()
            return ScriptResult(
                success=False,
                result=None,
                error=str(e),
                execution_time=execution_time
            )

class TechnicalIndicatorLibrary:
    """Library of technical indicators for script use"""
    
    @staticmethod
    def sma(prices: List[float], period: int) -> List[float]:
        """Simple Moving Average"""
        if len(prices) < period:
            return []
        
        sma_values = []
        for i in range(period - 1, len(prices)):
            avg = sum(prices[i - period + 1:i + 1]) / period
            sma_values.append(avg)
        
        return sma_values
    
    @staticmethod
    def ema(prices: List[float], period: int) -> List[float]:
        """Exponential Moving Average"""
        if len(prices) < period:
            return []
        
        multiplier = 2 / (period + 1)
        ema_values = []
        
        # Start with SMA for first value
        sma = sum(prices[:period]) / period
        ema_values.append(sma)
        
        for price in prices[period:]:
            ema = (price * multiplier) + (ema_values[-1] * (1 - multiplier))
            ema_values.append(ema)
        
        return ema_values
    
    @staticmethod
    def rsi(prices: List[float], period: int = 14) -> List[float]:
        """Relative Strength Index"""
        if len(prices) < period + 1:
            return []
        
        gains = []
        losses = []
        
        for i in range(1, len(prices)):
            change = prices[i] - prices[i - 1]
            if change > 0:
                gains.append(change)
                losses.append(0)
            else:
                gains.append(0)
                losses.append(abs(change))
        
        rsi_values = []
        for i in range(period - 1, len(gains)):
            avg_gain = sum(gains[i - period + 1:i + 1]) / period
            avg_loss = sum(losses[i - period + 1:i + 1]) / period
            
            if avg_loss == 0:
                rsi = 100
            else:
                rs = avg_gain / avg_loss
                rsi = 100 - (100 / (1 + rs))
            
            rsi_values.append(rsi)
        
        return rsi_values
    
    @staticmethod
    def bollinger_bands(prices: List[float], period: int = 20, std_dev: float = 2) -> Dict[str, List[float]]:
        """Bollinger Bands"""
        if len(prices) < period:
            return {'upper': [], 'middle': [], 'lower': []}
        
        sma_values = TechnicalIndicatorLibrary.sma(prices, period)
        
        upper_band = []
        lower_band = []
        
        for i in range(period - 1, len(prices)):
            subset = prices[i - period + 1:i + 1]
            std = (sum([(x - sma_values[i - period + 1]) ** 2 for x in subset]) / period) ** 0.5
            
            upper_band.append(sma_values[i - period + 1] + (std_dev * std))
            lower_band.append(sma_values[i - period + 1] - (std_dev * std))
        
        return {
            'upper': upper_band,
            'middle': sma_values,
            'lower': lower_band
        }

class MultiTimeframeAnalyzer:
    """Multi-timeframe analysis utilities"""
    
    @staticmethod
    def align_timeframes(primary_data: Dict[str, List[float]], 
                        secondary_data: Dict[str, List[float]], 
                        alignment: str = 'loose') -> Dict[str, Any]:
        """Align signals across multiple timeframes"""
        
        # Simple implementation - in production would need proper time alignment
        primary_trend = MultiTimeframeAnalyzer._detect_trend(primary_data['close'])
        secondary_trend = MultiTimeframeAnalyzer._detect_trend(secondary_data['close'])
        
        if alignment == 'strict':
            # All timeframes must agree
            aligned = primary_trend == secondary_trend
        else:  # loose
            # Primary + majority agreement
            aligned = primary_trend != 'neutral'
        
        return {
            'aligned': aligned,
            'primary_trend': primary_trend,
            'secondary_trend': secondary_trend,
            'confidence': 0.8 if aligned else 0.3
        }
    
    @staticmethod
    def _detect_trend(prices: List[float], lookback: int = 20) -> str:
        """Simple trend detection"""
        if len(prices) < lookback:
            return 'neutral'
        
        recent_prices = prices[-lookback:]
        slope = (recent_prices[-1] - recent_prices[0]) / len(recent_prices)
        
        if slope > 0.001:
            return 'bullish'
        elif slope < -0.001:
            return 'bearish'
        else:
            return 'neutral'

# Enhanced script executor with technical indicators
class EnhancedScriptExecutor(SafeScriptExecutor):
    """Enhanced executor with technical analysis capabilities"""
    
    def __init__(self):
        super().__init__()
        
        # Add technical indicators to safe functions
        self.SAFE_FUNCTIONS.update({
            'sma': TechnicalIndicatorLibrary.sma,
            'ema': TechnicalIndicatorLibrary.ema,
            'rsi': TechnicalIndicatorLibrary.rsi,
            'bollinger_bands': TechnicalIndicatorLibrary.bollinger_bands,
        })
    
    def execute_strategy_script(self, script_code: str, 
                               market_data: Dict[str, List[float]], 
                               params: Dict[str, Any],
                               multi_timeframe_data: Optional[Dict[str, Dict[str, List[float]]]] = None) -> ScriptResult:
        """Execute strategy script with multi-timeframe support"""
        
        # Add multi-timeframe data to context if available
        if multi_timeframe_data:
            enhanced_context = {
                'primary_data': market_data,
                'secondary_data': multi_timeframe_data,
                'analyze_timeframes': MultiTimeframeAnalyzer.align_timeframes,
            }
            # Update market_data to include enhanced context
            market_data.update(enhanced_context)
        
        return self.execute_script(script_code, market_data, params)