import { useState, useCallback, useMemo } from 'react';
import TechnicalIndicatorsService, { IndicatorConfig } from '../services/technicalIndicators';
import { AllIndicatorSettings, IndicatorSettings } from '../components/charts/IndicatorPanel';
import { ChartDataPoint } from '../components/charts/TradingChart';

const defaultIndicatorSettings: AllIndicatorSettings = {
  sma20: {
    enabled: false,
    config: { period: 20 },
    color: '#2196f3',
    lineWidth: 2
  },
  sma50: {
    enabled: false,
    config: { period: 50 },
    color: '#ff9800',
    lineWidth: 2
  },
  ema12: {
    enabled: false,
    config: { period: 12 },
    color: '#4caf50',
    lineWidth: 2
  },
  ema26: {
    enabled: false,
    config: { period: 26 },
    color: '#f44336',
    lineWidth: 2
  },
  rsi: {
    enabled: false,
    config: { period: 14 },
    color: '#9c27b0',
    lineWidth: 2
  },
  macd: {
    enabled: false,
    config: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
    color: '#00bcd4',
    lineWidth: 2
  },
  bollingerBands: {
    enabled: false,
    config: { period: 20, stdDev: 2 },
    color: '#795548',
    lineWidth: 1
  },
  stochastic: {
    enabled: false,
    config: { kPeriod: 14, dPeriod: 3 },
    color: '#e91e63',
    lineWidth: 2
  },
  atr: {
    enabled: false,
    config: { period: 14 },
    color: '#607d8b',
    lineWidth: 2
  },
  obv: {
    enabled: false,
    config: {},
    color: '#3f51b5',
    lineWidth: 2
  }
};

export interface CalculatedIndicators {
  sma20: Array<{ time: number; value: number }>;
  sma50: Array<{ time: number; value: number }>;
  ema12: Array<{ time: number; value: number }>;
  ema26: Array<{ time: number; value: number }>;
  rsi: Array<{ time: number; value: number }>;
  macd: Array<{ time: number; MACD: number; signal: number; histogram: number }>;
  bollingerBands: Array<{ time: number; upper: number; middle: number; lower: number }>;
  stochastic: Array<{ time: number; k: number; d: number }>;
  atr: Array<{ time: number; value: number }>;
  obv: Array<{ time: number; value: number }>;
}

export const useIndicators = (chartData: ChartDataPoint[]) => {
  const [indicatorSettings, setIndicatorSettings] = useState<AllIndicatorSettings>(
    defaultIndicatorSettings
  );

  // Calculate all indicators based on current settings
  const calculatedIndicators = useMemo<CalculatedIndicators>(() => {
    if (!chartData || chartData.length === 0) {
      return {
        sma20: [],
        sma50: [],
        ema12: [],
        ema26: [],
        rsi: [],
        macd: [],
        bollingerBands: [],
        stochastic: [],
        atr: [],
        obv: []
      };
    }

    // Convert chart data to OHLCV format for calculations
    const ohlcvData = chartData.map(point => ({
      open: point.open,
      high: point.high,
      low: point.low,
      close: point.close,
      volume: point.volume || 0
    }));

    // Build config object for enabled indicators only
    const configs: Record<string, IndicatorConfig> = {};
    Object.entries(indicatorSettings).forEach(([key, settings]) => {
      if (settings.enabled) {
        configs[key] = settings.config;
      }
    });

    try {
      const calculated = TechnicalIndicatorsService.calculateAllIndicators(ohlcvData, configs);
      
      // Add time stamps from original data
      const addTimeStamps = (values: any[], startIndex: number = 0) => {
        return values.map((value, index) => {
          const dataIndex = startIndex + index;
          const time = dataIndex < chartData.length ? chartData[dataIndex].time : chartData[chartData.length - 1].time;
          return { ...value, time };
        });
      };

      return {
        sma20: addTimeStamps(calculated.sma20, chartData.length - calculated.sma20.length),
        sma50: addTimeStamps(calculated.sma50, chartData.length - calculated.sma50.length),
        ema12: addTimeStamps(calculated.ema12, chartData.length - calculated.ema12.length),
        ema26: addTimeStamps(calculated.ema26, chartData.length - calculated.ema26.length),
        rsi: addTimeStamps(calculated.rsi, chartData.length - calculated.rsi.length),
        macd: addTimeStamps(calculated.macd, chartData.length - calculated.macd.length),
        bollingerBands: addTimeStamps(calculated.bollingerBands, chartData.length - calculated.bollingerBands.length),
        stochastic: addTimeStamps(calculated.stochastic, chartData.length - calculated.stochastic.length),
        atr: addTimeStamps(calculated.atr, chartData.length - calculated.atr.length),
        obv: addTimeStamps(calculated.obv, chartData.length - calculated.obv.length)
      };
    } catch (error) {
      console.error('Error calculating indicators:', error);
      return {
        sma20: [],
        sma50: [],
        ema12: [],
        ema26: [],
        rsi: [],
        macd: [],
        bollingerBands: [],
        stochastic: [],
        atr: [],
        obv: []
      };
    }
  }, [chartData, indicatorSettings]);

  // Get enabled indicators
  const enabledIndicators = useMemo(() => {
    return Object.entries(indicatorSettings)
      .filter(([_, settings]) => settings.enabled)
      .map(([key, settings]) => ({
        key: key as keyof AllIndicatorSettings,
        settings,
        data: calculatedIndicators[key as keyof CalculatedIndicators]
      }));
  }, [indicatorSettings, calculatedIndicators]);

  // Update indicator settings
  const updateIndicatorSettings = useCallback((
    indicatorKey: keyof AllIndicatorSettings,
    newSettings: IndicatorSettings
  ) => {
    setIndicatorSettings(prev => ({
      ...prev,
      [indicatorKey]: newSettings
    }));
  }, []);

  // Reset all indicators
  const resetAllIndicators = useCallback(() => {
    setIndicatorSettings(defaultIndicatorSettings);
  }, []);

  // Get indicators by type for different chart sections
  const getOverlayIndicators = useCallback(() => {
    return enabledIndicators.filter(({ key }) => 
      ['sma20', 'sma50', 'ema12', 'ema26', 'bollingerBands'].includes(key)
    );
  }, [enabledIndicators]);

  const getOscillatorIndicators = useCallback(() => {
    return enabledIndicators.filter(({ key }) => 
      ['rsi', 'macd', 'stochastic'].includes(key)
    );
  }, [enabledIndicators]);

  const getVolumeIndicators = useCallback(() => {
    return enabledIndicators.filter(({ key }) => 
      ['obv'].includes(key)
    );
  }, [enabledIndicators]);

  const getVolatilityIndicators = useCallback(() => {
    return enabledIndicators.filter(({ key }) => 
      ['atr'].includes(key)
    );
  }, [enabledIndicators]);

  return {
    indicatorSettings,
    calculatedIndicators,
    enabledIndicators,
    updateIndicatorSettings,
    resetAllIndicators,
    getOverlayIndicators,
    getOscillatorIndicators,
    getVolumeIndicators,
    getVolatilityIndicators
  };
};

export default useIndicators;