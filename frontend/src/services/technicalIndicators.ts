import { 
  SMA, 
  EMA, 
  RSI, 
  MACD, 
  BollingerBands,
  Stochastic,
  ATR,
  OBV
} from 'technicalindicators';

export interface OHLCVData {
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface IndicatorValue {
  time: number;
  value: number | number[] | null;
}

export interface MACDValue {
  time: number;
  MACD: number;
  signal: number;
  histogram: number;
}

export interface BollingerBandValue {
  time: number;
  upper: number;
  middle: number;
  lower: number;
}

export interface StochasticValue {
  time: number;
  k: number;
  d: number;
}

export interface IndicatorConfig {
  period?: number;
  fastPeriod?: number;
  slowPeriod?: number;
  signalPeriod?: number;
  stdDev?: number;
  kPeriod?: number;
  dPeriod?: number;
}

export class TechnicalIndicatorsService {
  /**
   * Calculate Simple Moving Average (SMA)
   */
  static calculateSMA(
    data: number[], 
    period: number = 20
  ): IndicatorValue[] {
    try {
      const smaValues = SMA.calculate({ period, values: data });
      return smaValues.map((value, index) => ({
        time: Date.now() - (smaValues.length - index - 1) * 60000, // Mock timestamps
        value
      }));
    } catch (error) {
      console.error('Error calculating SMA:', error);
      return [];
    }
  }

  /**
   * Calculate Exponential Moving Average (EMA)
   */
  static calculateEMA(
    data: number[], 
    period: number = 20
  ): IndicatorValue[] {
    try {
      const emaValues = EMA.calculate({ period, values: data });
      return emaValues.map((value, index) => ({
        time: Date.now() - (emaValues.length - index - 1) * 60000,
        value
      }));
    } catch (error) {
      console.error('Error calculating EMA:', error);
      return [];
    }
  }

  /**
   * Calculate Relative Strength Index (RSI)
   */
  static calculateRSI(
    data: number[], 
    period: number = 14
  ): IndicatorValue[] {
    try {
      const rsiValues = RSI.calculate({ period, values: data });
      return rsiValues.map((value, index) => ({
        time: Date.now() - (rsiValues.length - index - 1) * 60000,
        value
      }));
    } catch (error) {
      console.error('Error calculating RSI:', error);
      return [];
    }
  }

  /**
   * Calculate MACD (Moving Average Convergence Divergence)
   */
  static calculateMACD(
    data: number[], 
    config: IndicatorConfig = {}
  ): MACDValue[] {
    const {
      fastPeriod = 12,
      slowPeriod = 26,
      signalPeriod = 9
    } = config;

    try {
      const macdValues = MACD.calculate({
        values: data,
        fastPeriod,
        slowPeriod,
        signalPeriod,
        SimpleMAOscillator: false,
        SimpleMASignal: false
      });

      return macdValues.map((value, index) => ({
        time: Date.now() - (macdValues.length - index - 1) * 60000,
        MACD: value.MACD || 0,
        signal: value.signal || 0,
        histogram: value.histogram || 0
      }));
    } catch (error) {
      console.error('Error calculating MACD:', error);
      return [];
    }
  }

  /**
   * Calculate Bollinger Bands
   */
  static calculateBollingerBands(
    data: number[], 
    config: IndicatorConfig = {}
  ): BollingerBandValue[] {
    const {
      period = 20,
      stdDev = 2
    } = config;

    try {
      const bbValues = BollingerBands.calculate({
        period,
        values: data,
        stdDev
      });

      return bbValues.map((value, index) => ({
        time: Date.now() - (bbValues.length - index - 1) * 60000,
        upper: value.upper,
        middle: value.middle,
        lower: value.lower
      }));
    } catch (error) {
      console.error('Error calculating Bollinger Bands:', error);
      return [];
    }
  }

  /**
   * Calculate Stochastic Oscillator
   */
  static calculateStochastic(
    high: number[],
    low: number[],
    close: number[],
    config: IndicatorConfig = {}
  ): StochasticValue[] {
    const {
      kPeriod = 14,
      dPeriod = 3
    } = config;

    try {
      const stochValues = Stochastic.calculate({
        high,
        low,
        close,
        period: kPeriod,
        signalPeriod: dPeriod
      });

      return stochValues.map((value, index) => ({
        time: Date.now() - (stochValues.length - index - 1) * 60000,
        k: value.k,
        d: value.d
      }));
    } catch (error) {
      console.error('Error calculating Stochastic:', error);
      return [];
    }
  }

  /**
   * Calculate Average True Range (ATR)
   */
  static calculateATR(
    high: number[],
    low: number[],
    close: number[],
    period: number = 14
  ): IndicatorValue[] {
    try {
      const atrValues = ATR.calculate({
        high,
        low,
        close,
        period
      });

      return atrValues.map((value, index) => ({
        time: Date.now() - (atrValues.length - index - 1) * 60000,
        value
      }));
    } catch (error) {
      console.error('Error calculating ATR:', error);
      return [];
    }
  }

  /**
   * Calculate On Balance Volume (OBV)
   */
  static calculateOBV(
    close: number[],
    volume: number[]
  ): IndicatorValue[] {
    try {
      const obvValues = OBV.calculate({
        close,
        volume
      });

      return obvValues.map((value, index) => ({
        time: Date.now() - (obvValues.length - index - 1) * 60000,
        value
      }));
    } catch (error) {
      console.error('Error calculating OBV:', error);
      return [];
    }
  }

  /**
   * Helper method to extract OHLCV arrays from chart data
   */
  static extractOHLCVArrays(data: OHLCVData[]) {
    return {
      open: data.map(d => d.open),
      high: data.map(d => d.high),
      low: data.map(d => d.low),
      close: data.map(d => d.close),
      volume: data.map(d => d.volume || 0)
    };
  }

  /**
   * Calculate all indicators for given data
   */
  static calculateAllIndicators(
    data: OHLCVData[],
    configs: Record<string, IndicatorConfig> = {}
  ) {
    const { open, high, low, close, volume } = this.extractOHLCVArrays(data);

    return {
      sma20: this.calculateSMA(close, configs.sma20?.period || 20),
      sma50: this.calculateSMA(close, configs.sma50?.period || 50),
      ema12: this.calculateEMA(close, configs.ema12?.period || 12),
      ema26: this.calculateEMA(close, configs.ema26?.period || 26),
      rsi: this.calculateRSI(close, configs.rsi?.period || 14),
      macd: this.calculateMACD(close, configs.macd || {}),
      bollingerBands: this.calculateBollingerBands(close, configs.bollingerBands || {}),
      stochastic: this.calculateStochastic(high, low, close, configs.stochastic || {}),
      atr: this.calculateATR(high, low, close, configs.atr?.period || 14),
      obv: volume.length > 0 ? this.calculateOBV(close, volume) : []
    };
  }
}

export default TechnicalIndicatorsService;