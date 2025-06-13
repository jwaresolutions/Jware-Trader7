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

// New types for the enhanced chart system
export type MarketType = 'NASDAQ' | 'CRYPTO';

export type TimeframeOption = '1sec' | '10sec' | '1min' | '5min' | '15min' | '30min' | '1hour' | '4hour' | '1day';

export type AggregationType = 'time' | 'tick' | 'volume' | 'renko';

export interface VisualizationSettings {
  color?: string;
  lineWidth?: number;
  opacity?: number;
  style?: 'solid' | 'dashed' | 'dotted';
  showValues?: boolean;
}

export interface IndicatorConfig {
  id: string;
  type: string;
  parameters: Record<string, any>;
  subChart: boolean;
  visualization: VisualizationSettings;
  enabled?: boolean;
}

export interface ChartConfig {
  id: string;
  symbol: string;
  market: MarketType;
  timeframe: TimeframeOption;
  aggregation: AggregationType;
  indicators: IndicatorConfig[];
  isFullscreen: boolean;
  customHeight?: number; // Custom height in pixels
}

export interface ChartGridProps {
  columns: number;
  charts: ChartConfig[];
  onAddChart: () => void;
  onRemoveChart: (chartId: string) => void;
  onUpdateChart: (chartId: string, updates: Partial<ChartConfig>) => void;
  onColumnsChange: (columns: number) => void;
}

export interface ChartLayoutSettings {
  columns: number;
  charts: ChartConfig[];
  adaptiveSpacing: boolean;
  maintainAspectRatio: boolean;
}