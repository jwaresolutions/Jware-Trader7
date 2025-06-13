import { IndicatorConfig } from '../types/chart';

/**
 * Chart Height Calculator Utility
 * Calculates dynamic heights for charts based on indicators and layout requirements
 */

export interface HeightCalculationConfig {
  baseMainChartHeight: number;
  subChartHeight: number;
  chartHeaderHeight: number;
  chartStatsHeight: number;
  toolbarHeight: number;
  minContainerHeight: number;
  maxContainerHeight?: number;
}

export interface CalculatedHeights {
  containerHeight: number;
  mainChartHeight: number;
  subChartHeight: number;
  totalSubChartsHeight: number;
  availableChartHeight: number;
}

/**
 * Default configuration for height calculations
 */
export const DEFAULT_HEIGHT_CONFIG: HeightCalculationConfig = {
  baseMainChartHeight: 400,
  subChartHeight: 150, // Reduced to make more room efficient
  chartHeaderHeight: 48,
  chartStatsHeight: 90,
  toolbarHeight: 48,
  minContainerHeight: 400, // Increased minimum
  maxContainerHeight: 1200,
};

/**
 * Identifies indicators that require their own sub-chart
 */
export const SUB_CHART_INDICATORS = new Set([
  'RSI',
  'MACD',
  'STOCHASTIC',
  'VOLUME',
  'OBV',
  'ATR',
  'CCI',
  'WILLIAMS_R',
  'MFI',
  'ADX',
]);

/**
 * Counts the number of indicators that need sub-charts
 */
export function countSubChartIndicators(indicators: IndicatorConfig[] = []): number {
  return indicators.filter(indicator => 
    indicator.enabled !== false && SUB_CHART_INDICATORS.has(indicator.type)
  ).length;
}

/**
 * Calculates dynamic heights based on the number of sub-chart indicators
 */
export function calculateChartHeights(
  indicators: IndicatorConfig[] = [],
  columns: number = 1,
  config: Partial<HeightCalculationConfig> = {}
): CalculatedHeights {
  const finalConfig = { ...DEFAULT_HEIGHT_CONFIG, ...config };
  
  const subChartCount = countSubChartIndicators(indicators);
  
  // Adjust heights based on grid layout (more columns = less height per chart)
  // Made less aggressive to ensure sub-charts remain readable
  const columnMultiplier = columns === 1 ? 1.0 : columns === 2 ? 0.9 : columns === 3 ? 0.8 : 0.75;
  
  const adjustedMainChartHeight = Math.floor(finalConfig.baseMainChartHeight * columnMultiplier);
  // Sub-charts need minimum height to be readable, so use less aggressive reduction
  const subChartMultiplier = columns === 1 ? 1.0 : columns === 2 ? 0.95 : columns === 3 ? 0.85 : 0.8;
  const adjustedSubChartHeight = Math.floor(finalConfig.subChartHeight * subChartMultiplier);
  
  // Ensure sub-charts have minimum height to remain readable
  const minSubChartHeight = columns === 1 ? 120 : columns === 2 ? 110 : 100;
  const finalSubChartHeight = Math.max(adjustedSubChartHeight, minSubChartHeight);
  
  // Calculate total heights using the final sub-chart height
  const totalSubChartsHeight = subChartCount * finalSubChartHeight;
  const fixedElementsHeight = finalConfig.chartHeaderHeight + finalConfig.chartStatsHeight;
  
  // Calculate main chart height (ensure it gets adequate space)
  const mainChartHeight = Math.max(adjustedMainChartHeight, 250);
  
  // Calculate total container height
  let containerHeight = mainChartHeight + totalSubChartsHeight + fixedElementsHeight;
  
  // Apply min/max constraints
  containerHeight = Math.max(containerHeight, finalConfig.minContainerHeight);
  if (finalConfig.maxContainerHeight) {
    containerHeight = Math.min(containerHeight, finalConfig.maxContainerHeight);
  }
  
  // Available height for actual chart rendering (excluding fixed elements)
  const availableChartHeight = containerHeight - fixedElementsHeight;
  
  return {
    containerHeight,
    mainChartHeight,
    subChartHeight: finalSubChartHeight,
    totalSubChartsHeight,
    availableChartHeight,
  };
}

/**
 * Calculates responsive heights for different screen sizes
 */
export function calculateResponsiveChartHeights(
  indicators: IndicatorConfig[] = [],
  columns: number = 1,
  isMobile: boolean = false,
  isTablet: boolean = false
): CalculatedHeights {
  let config: Partial<HeightCalculationConfig>;
  
  if (isMobile) {
    config = {
      baseMainChartHeight: 300,
      subChartHeight: 120,
      maxContainerHeight: 800,
    };
  } else if (isTablet) {
    config = {
      baseMainChartHeight: 350,
      subChartHeight: 150,
      maxContainerHeight: 1000,
    };
  } else {
    config = {}; // Use defaults
  }
  
  return calculateChartHeights(indicators, columns, config);
}

/**
 * Gets indicator display information
 */
export function getIndicatorDisplayInfo(indicators: IndicatorConfig[] = []) {
  const mainChartIndicators = indicators.filter(ind => 
    ind.enabled !== false && !SUB_CHART_INDICATORS.has(ind.type)
  );
  
  const subChartIndicators = indicators.filter(ind => 
    ind.enabled !== false && SUB_CHART_INDICATORS.has(ind.type)
  );
  
  return {
    total: indicators.filter(ind => ind.enabled !== false).length,
    mainChart: mainChartIndicators.length,
    subChart: subChartIndicators.length,
    mainChartIndicators,
    subChartIndicators,
  };
}

/**
 * Validates that height calculations are reasonable
 */
export function validateHeightCalculation(heights: CalculatedHeights): boolean {
  return (
    heights.containerHeight >= heights.mainChartHeight &&
    heights.containerHeight >= DEFAULT_HEIGHT_CONFIG.minContainerHeight &&
    heights.mainChartHeight > 0 &&
    heights.availableChartHeight > 0
  );
}