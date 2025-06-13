import { Time } from 'lightweight-charts';
import { ChartDataPoint } from '../types/chart';

// Realistic base prices based on actual market ranges
const SYMBOL_BASE_PRICES: Record<string, number> = {
  // NASDAQ Stocks
  AAPL: 175.50,
  GOOGL: 139.80,
  MSFT: 415.20,
  AMZN: 155.75,
  TSLA: 248.90,
  NVDA: 138.45,
  META: 488.20,
  NFLX: 485.60,
  AMD: 142.35,  
  INTC: 23.85,

  // Crypto pairs
  BTCUSD: 42750.50,
  ETHUSD: 2580.75,
  ADAUSD: 0.485,
  SOLUSD: 96.25,
  MATICUSD: 0.875,
  DOGEUSD: 0.082,
  LTCUSD: 72.40,
  LINKUSD: 14.85,
};

// Market volatility patterns (daily volatility as percentage)
const SYMBOL_VOLATILITY: Record<string, number> = {
  // Stocks - generally lower volatility
  AAPL: 0.025,
  GOOGL: 0.028,
  MSFT: 0.022,
  AMZN: 0.032,
  TSLA: 0.055, // Higher volatility
  NVDA: 0.045,
  META: 0.038,
  NFLX: 0.040,
  AMD: 0.048,
  INTC: 0.035,

  // Crypto - much higher volatility
  BTCUSD: 0.065,
  ETHUSD: 0.075,
  ADAUSD: 0.085,
  SOLUSD: 0.095,
  MATICUSD: 0.105,
  DOGEUSD: 0.120,
  LTCUSD: 0.080,
  LINKUSD: 0.090,
};

// Volume patterns (base daily volume)
const SYMBOL_BASE_VOLUME: Record<string, number> = {
  // Stock volumes (millions)
  AAPL: 45_000_000,
  GOOGL: 25_000_000,
  MSFT: 35_000_000,
  AMZN: 28_000_000,
  TSLA: 85_000_000,
  NVDA: 55_000_000,
  META: 18_000_000,
  NFLX: 8_500_000,
  AMD: 45_000_000,
  INTC: 32_000_000,

  // Crypto volumes (much higher, in tokens/coins)
  BTCUSD: 15_000,
  ETHUSD: 180_000,
  ADAUSD: 120_000_000,
  SOLUSD: 8_500_000,
  MATICUSD: 85_000_000,
  DOGEUSD: 2_500_000_000,
  LTCUSD: 2_800_000,
  LINKUSD: 12_000_000,
};

interface MarketSession {
  name: string;
  startHour: number;
  endHour: number;
  volumeMultiplier: number;
  volatilityMultiplier: number;
}

// Market session patterns (UTC hours)
const MARKET_SESSIONS: MarketSession[] = [
  { name: 'pre-market', startHour: 9, endHour: 14, volumeMultiplier: 0.3, volatilityMultiplier: 1.2 },
  { name: 'market-open', startHour: 14, endHour: 16, volumeMultiplier: 2.5, volatilityMultiplier: 1.8 },
  { name: 'mid-day', startHour: 16, endHour: 19, volumeMultiplier: 1.0, volatilityMultiplier: 1.0 },
  { name: 'market-close', startHour: 19, endHour: 21, volumeMultiplier: 2.0, volatilityMultiplier: 1.6 },
  { name: 'after-hours', startHour: 21, endHour: 9, volumeMultiplier: 0.2, volatilityMultiplier: 0.8 },
];

/**
 * Generate realistic OHLCV data based on Polygon.io patterns
 */
export class RealisticMarketDataGenerator {
  private static getTimeframeMinutes(timeframe: string): number {
    const mapping: Record<string, number> = {
      '1sec': 1/60,
      '10sec': 10/60,
      '1min': 1,
      '5min': 5,
      '15min': 15,
      '30min': 30,
      '1hour': 60,
      '4hour': 240,
      '1day': 1440,
    };
    return mapping[timeframe] || 60;
  }

  private static getMarketSession(timestamp: number): MarketSession {
    const date = new Date(timestamp * 1000);
    const hour = date.getUTCHours();
    
    return MARKET_SESSIONS.find(session => {
      if (session.startHour <= session.endHour) {
        return hour >= session.startHour && hour < session.endHour;
      } else {
        // Handle overnight sessions
        return hour >= session.startHour || hour < session.endHour;
      }
    }) || MARKET_SESSIONS[2]; // Default to mid-day
  }

  private static generateRealisticPrice(
    previousClose: number,
    baseVolatility: number,
    sessionMultiplier: number,
    timeframeMinutes: number
  ): { open: number; high: number; low: number; close: number } {
    // Scale volatility by timeframe (longer timeframes = more movement potential)
    const timeframeVolatility = baseVolatility * Math.sqrt(timeframeMinutes / 60);
    const adjustedVolatility = timeframeVolatility * sessionMultiplier;

    // Generate realistic price movement using GBM (Geometric Brownian Motion)
    const drift = 0.0001; // Small upward bias
    const shock = (Math.random() - 0.5) * 2; // Random shock
    const priceChange = drift + adjustedVolatility * shock;
    
    const open = previousClose;
    const close = open * (1 + priceChange);
    
    // Generate intrabar high/low with realistic patterns
    const maxMove = Math.abs(priceChange) + adjustedVolatility * 0.3;
    const highMove = Math.random() * maxMove;
    const lowMove = -Math.random() * maxMove;
    
    const high = Math.max(open, close) * (1 + highMove);
    const low = Math.min(open, close) * (1 + lowMove);

    return {
      open: Number(open.toFixed(this.getPriceDecimals(open))),
      high: Number(high.toFixed(this.getPriceDecimals(high))),
      low: Number(low.toFixed(this.getPriceDecimals(low))),
      close: Number(close.toFixed(this.getPriceDecimals(close))),
    };
  }

  private static getPriceDecimals(price: number): number {
    if (price < 1) return 6;      // Crypto altcoins
    if (price < 10) return 4;     // Small price stocks
    if (price < 100) return 3;    // Medium price stocks  
    if (price < 1000) return 2;   // High price stocks
    return 2;                     // Very high price (BTC, etc.)
  }

  private static generateRealisticVolume(
    baseVolume: number,
    sessionMultiplier: number,
    timeframeMinutes: number,
    priceVolatility: number
  ): number {
    // Volume is higher during volatile periods
    const volatilityBoost = 1 + Math.abs(priceVolatility) * 10;
    
    // Scale volume by timeframe
    const timeframeScale = timeframeMinutes / 60;
    
    // Add some randomness
    const randomFactor = 0.5 + Math.random();
    
    const volume = Math.floor(
      baseVolume * sessionMultiplier * timeframeScale * volatilityBoost * randomFactor
    );
    
    return Math.max(volume, Math.floor(baseVolume * 0.01)); // Minimum volume
  }

  /**
   * Generate realistic market data that mimics Polygon.io aggregate responses
   */
  static generateRealisticData(
    symbol: string,
    timeframe: string,
    dataPoints: number = 100
  ): ChartDataPoint[] {
    const basePrice = SYMBOL_BASE_PRICES[symbol] || 100;
    const baseVolatility = SYMBOL_VOLATILITY[symbol] || 0.03;
    const baseVolume = SYMBOL_BASE_VOLUME[symbol] || 1_000_000;
    const timeframeMinutes = this.getTimeframeMinutes(timeframe);

    const data: ChartDataPoint[] = [];
    const now = Date.now();
    
    let currentPrice = basePrice;

    // Add some longer-term trend
    const trendDirection = Math.random() > 0.5 ? 1 : -1;
    const trendStrength = Math.random() * 0.002; // Max 0.2% per bar trend

    for (let i = dataPoints; i >= 0; i--) {
      const timestamp = Math.floor((now - i * timeframeMinutes * 60 * 1000) / 1000);
      const session = this.getMarketSession(timestamp);
      
      // Apply longer-term trend
      const trendAdjustment = trendDirection * trendStrength * Math.random();
      currentPrice *= (1 + trendAdjustment);
      
      const priceData = this.generateRealisticPrice(
        currentPrice,
        baseVolatility,
        session.volatilityMultiplier,
        timeframeMinutes
      );

      const priceChange = (priceData.close - priceData.open) / priceData.open;
      const volume = this.generateRealisticVolume(
        baseVolume,
        session.volumeMultiplier,
        timeframeMinutes,
        priceChange
      );

      data.push({
        time: timestamp as Time,
        open: priceData.open,
        high: priceData.high,
        low: priceData.low,
        close: priceData.close,
        volume,
      });

      currentPrice = priceData.close;
    }

    return data.sort((a, b) => (a.time as number) - (b.time as number));
  }

  /**
   * Generate a single realistic bar for real-time updates
   */
  static generateRealtimeBar(
    symbol: string,
    timeframe: string,
    previousBar: ChartDataPoint
  ): ChartDataPoint {
    const baseVolatility = SYMBOL_VOLATILITY[symbol] || 0.03;
    const baseVolume = SYMBOL_BASE_VOLUME[symbol] || 1_000_000;
    const timeframeMinutes = this.getTimeframeMinutes(timeframe);

    const now = Math.floor(Date.now() / 1000);
    const session = this.getMarketSession(now);

    const priceData = this.generateRealisticPrice(
      previousBar.close,
      baseVolatility,
      session.volatilityMultiplier,
      timeframeMinutes
    );

    const priceChange = (priceData.close - priceData.open) / priceData.open;
    const volume = this.generateRealisticVolume(
      baseVolume,
      session.volumeMultiplier,
      timeframeMinutes,
      priceChange
    );

    return {
      time: now as Time,
      open: priceData.open,
      high: priceData.high,
      low: priceData.low,
      close: priceData.close,
      volume,
    };
  }

  /**
   * Create sample data that matches Polygon.io aggregate response format
   */
  static createPolygonStyleResponse(symbol: string, timeframe: string, dataPoints: number = 100) {
    const data = this.generateRealisticData(symbol, timeframe, dataPoints);
    
    // Transform to match Polygon.io aggregate API response format
    return {
      ticker: symbol,
      status: 'OK',
      request_id: `mock-${Date.now()}`,
      next_url: null,
      results: data.map(bar => ({
        t: (bar.time as number) * 1000, // Polygon uses milliseconds
        o: bar.open,
        h: bar.high,
        l: bar.low,
        c: bar.close,
        v: bar.volume,
        vw: (bar.open + bar.high + bar.low + bar.close) / 4, // VWAP approximation
        n: Math.floor(Math.random() * 1000) + 100, // Number of transactions
      })),
      resultsCount: data.length,
    };
  }

  /**
   * Generate data with specific market conditions for testing
   */
  static generateTestScenario(
    symbol: string,
    timeframe: string,
    scenario: 'bullish' | 'bearish' | 'sideways' | 'volatile',
    dataPoints: number = 100
  ): ChartDataPoint[] {
    const baseData = this.generateRealisticData(symbol, timeframe, dataPoints);
    
    switch (scenario) {
      case 'bullish':
        // Apply consistent upward trend
        return baseData.map((bar, i) => ({
          ...bar,
          open: bar.open * (1 + i * 0.001),
          high: bar.high * (1 + i * 0.001),
          low: bar.low * (1 + i * 0.001),
          close: bar.close * (1 + i * 0.001),
        }));
        
      case 'bearish':
        // Apply consistent downward trend
        return baseData.map((bar, i) => ({
          ...bar,
          open: bar.open * (1 - i * 0.001),
          high: bar.high * (1 - i * 0.001),
          low: bar.low * (1 - i * 0.001),
          close: bar.close * (1 - i * 0.001),
        }));
        
      case 'sideways':
        // Reduce volatility significantly
        const avgPrice = baseData.reduce((sum, bar) => sum + bar.close, 0) / baseData.length;
        return baseData.map(bar => ({
          ...bar,
          open: avgPrice + (bar.open - avgPrice) * 0.2,
          high: avgPrice + (bar.high - avgPrice) * 0.2,
          low: avgPrice + (bar.low - avgPrice) * 0.2,
          close: avgPrice + (bar.close - avgPrice) * 0.2,
        }));
        
      case 'volatile':
        // Increase volatility significantly
        const basePrice = baseData[0].close;
        return baseData.map(bar => ({
          ...bar,
          open: basePrice + (bar.open - basePrice) * 2,
          high: basePrice + (bar.high - basePrice) * 2,
          low: basePrice + (bar.low - basePrice) * 2,
          close: basePrice + (bar.close - basePrice) * 2,
          volume: (bar.volume || 0) * 1.5, // More volume during volatile periods
        }));
        
      default:
        return baseData;
    }
  }
}

export default RealisticMarketDataGenerator;