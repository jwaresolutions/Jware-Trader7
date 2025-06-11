import { Time } from 'lightweight-charts';

export interface ChartDataPoint {
  time: Time;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface IndicatorSettings {
  enabled: boolean;
  config: any; // Using any to accommodate different indicator configurations
  color?: string;
  lineWidth?: number;
}

export interface AllIndicatorSettings {
  sma20: IndicatorSettings;
  sma50: IndicatorSettings;
  ema12: IndicatorSettings;
  ema26: IndicatorSettings;
  rsi: IndicatorSettings;
  macd: IndicatorSettings;
  bollingerBands: IndicatorSettings;
  stochastic: IndicatorSettings;
  atr: IndicatorSettings;
  obv: IndicatorSettings;
}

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