import {
  calculateChartHeights,
  countSubChartIndicators,
  getIndicatorDisplayInfo,
  DEFAULT_HEIGHT_CONFIG
} from './chartHeightCalculator';
import { IndicatorConfig } from '../types/chart';

// Mock indicators for testing
const mockIndicators: IndicatorConfig[] = [
  {
    id: 'sma_20',
    type: 'SMA',
    parameters: { period: 20 },
    subChart: false,
    visualization: { color: '#ff9800', lineWidth: 1 },
    enabled: true
  },
  {
    id: 'rsi_14',
    type: 'RSI',
    parameters: { period: 14 },
    subChart: true,
    visualization: { color: '#9c27b0', lineWidth: 1 },
    enabled: true
  },
  {
    id: 'macd_12_26_9',
    type: 'MACD',
    parameters: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
    subChart: true,
    visualization: { color: '#2196f3', lineWidth: 1 },
    enabled: true
  },
  {
    id: 'disabled_indicator',
    type: 'VOLUME',
    parameters: {},
    subChart: true,
    visualization: { color: '#4caf50', lineWidth: 1 },
    enabled: false // This should not be counted
  }
];

describe('Chart Height Calculator', () => {
  describe('countSubChartIndicators', () => {
    test('should count only enabled sub-chart indicators', () => {
      const count = countSubChartIndicators(mockIndicators);
      expect(count).toBe(2); // RSI and MACD, not the disabled VOLUME
    });

    test('should return 0 for empty indicators array', () => {
      const count = countSubChartIndicators([]);
      expect(count).toBe(0);
    });

    test('should return 0 for only main-chart indicators', () => {
      const mainChartOnly = [mockIndicators[0]]; // SMA only
      const count = countSubChartIndicators(mainChartOnly);
      expect(count).toBe(0);
    });
  });

  describe('calculateChartHeights', () => {
    test('should calculate correct heights with sub-chart indicators', () => {
      const heights = calculateChartHeights(mockIndicators, 1);
      
      expect(heights.containerHeight).toBeGreaterThan(DEFAULT_HEIGHT_CONFIG.minContainerHeight);
      expect(heights.mainChartHeight).toBeGreaterThan(0);
      expect(heights.subChartHeight).toBeGreaterThan(0);
      expect(heights.totalSubChartsHeight).toBe(heights.subChartHeight * 2); // 2 sub-charts
      expect(heights.availableChartHeight).toBeGreaterThan(0);
    });

    test('should handle multiple columns correctly', () => {
      const heights1Col = calculateChartHeights(mockIndicators, 1);
      const heights2Col = calculateChartHeights(mockIndicators, 2);
      const heights3Col = calculateChartHeights(mockIndicators, 3);
      
      // Heights should decrease as columns increase
      expect(heights1Col.containerHeight).toBeGreaterThan(heights2Col.containerHeight);
      expect(heights2Col.containerHeight).toBeGreaterThan(heights3Col.containerHeight);
    });

    test('should handle no indicators', () => {
      const heights = calculateChartHeights([], 1);
      
      expect(heights.totalSubChartsHeight).toBe(0);
      expect(heights.containerHeight).toBeGreaterThanOrEqual(DEFAULT_HEIGHT_CONFIG.minContainerHeight);
    });
  });

  describe('getIndicatorDisplayInfo', () => {
    test('should correctly categorize indicators', () => {
      const info = getIndicatorDisplayInfo(mockIndicators);
      
      expect(info.total).toBe(3); // Only enabled indicators
      expect(info.mainChart).toBe(1); // SMA
      expect(info.subChart).toBe(2); // RSI and MACD
      expect(info.mainChartIndicators).toHaveLength(1);
      expect(info.subChartIndicators).toHaveLength(2);
    });

    test('should handle empty indicators array', () => {
      const info = getIndicatorDisplayInfo([]);
      
      expect(info.total).toBe(0);
      expect(info.mainChart).toBe(0);
      expect(info.subChart).toBe(0);
      expect(info.mainChartIndicators).toHaveLength(0);
      expect(info.subChartIndicators).toHaveLength(0);
    });
  });
});

// Integration test to verify realistic usage
describe('Integration Tests', () => {
  test('should calculate reasonable heights for common scenarios', () => {
    // Scenario 1: No indicators
    const noIndicators = calculateChartHeights([], 1);
    expect(noIndicators.containerHeight).toBeGreaterThanOrEqual(DEFAULT_HEIGHT_CONFIG.minContainerHeight);
    
    // Scenario 2: Only main chart indicators
    const mainOnly = calculateChartHeights([mockIndicators[0]], 1);
    expect(mainOnly.totalSubChartsHeight).toBe(0);
    
    // Scenario 3: Mixed indicators
    const mixed = calculateChartHeights(mockIndicators, 1);
    expect(mixed.totalSubChartsHeight).toBeGreaterThan(0);
    expect(mixed.containerHeight).toBeGreaterThan(mainOnly.containerHeight);
    
    // Scenario 4: Many sub-chart indicators
    const manySubCharts = Array(5).fill(null).map((_, i) => ({
      id: `rsi_${i}`,
      type: 'RSI',
      parameters: { period: 14 },
      subChart: true,
      visualization: { color: '#9c27b0', lineWidth: 1 },
      enabled: true
    }));
    
    const manyResults = calculateChartHeights(manySubCharts, 1);
    expect(manyResults.totalSubChartsHeight).toBe(manyResults.subChartHeight * 5);
  });
});