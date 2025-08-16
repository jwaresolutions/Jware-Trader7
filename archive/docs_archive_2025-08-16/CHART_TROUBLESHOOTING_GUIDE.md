# Chart Troubleshooting Guide

This comprehensive guide covers common issues with chart visibility and their solutions. Use this as a reference when charts are not displaying properly.

## Table of Contents
1. [ChunkLoadError Issues](#1-chunkloaderror-issues)
2. [Chart Disposal/Lifecycle Management](#2-chart-disposallifecycle-management)
3. [Data Formatting Problems](#3-data-formatting-problems)
4. [Container Sizing and CSS Issues](#4-container-sizing-and-css-issues)
5. [TypeScript Type Casting Issues](#5-typescript-type-casting-issues)
6. [Common Debugging Steps](#6-common-debugging-steps)
7. [Step-by-Step Troubleshooting Checklist](#7-step-by-step-troubleshooting-checklist)
8. [Working vs Broken Implementation Examples](#8-working-vs-broken-implementation-examples)

---

## 1. ChunkLoadError Issues

### Problem
Charts fail to load with `ChunkLoadError` or dynamic import failures, especially with `lightweight-charts`.

### Root Cause
Dynamic imports can fail when modules are not properly bundled or when there are network issues during chunk loading.

### Solution: Use Static Imports

❌ **Broken - Dynamic Import:**
```typescript
// This can cause ChunkLoadError
const createChart = await import('lightweight-charts').then(m => m.createChart);
```

✅ **Working - Static Import:**
```typescript
import { createChart, ColorType, Time } from 'lightweight-charts';

// Use directly without await
const chart = createChart(container, options);
```

### Implementation Pattern
Always import `lightweight-charts` statically at the top of your component:

```typescript
import React, { useEffect, useRef } from 'react';
import { createChart, ColorType, Time } from 'lightweight-charts';

const MyChart: React.FC = () => {
  // Chart implementation
};
```

---

## 2. Chart Disposal/Lifecycle Management

### Problem
- Charts don't appear after navigation
- Memory leaks from undisposed charts
- Multiple charts created on re-renders
- Resize handlers not cleaned up

### Root Cause
Improper cleanup of chart instances and event listeners.

### Solution: Proper Lifecycle Management

✅ **Working Pattern:**
```typescript
const TradingChart: React.FC = ({ data }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  // Cleanup function
  const cleanupChart = useCallback(() => {
    if (chartRef.current) {
      try {
        chartRef.current.remove();
      } catch (error) {
        console.warn('Chart cleanup error (safe to ignore):', error);
      }
      chartRef.current = null;
    }
    
    if (resizeObserverRef.current) {
      resizeObserverRef.current.disconnect();
      resizeObserverRef.current = null;
    }
  }, []);

  useEffect(() => {
    // Clean up existing chart before creating new one
    cleanupChart();
    
    if (!chartContainerRef.current || !data.length) return;

    // Create chart
    const chart = createChart(chartContainerRef.current, options);
    chartRef.current = chart;

    // Set up resize observer
    resizeObserverRef.current = new ResizeObserver(() => {
      if (chartRef.current && chartContainerRef.current) {
        const rect = chartContainerRef.current.getBoundingClientRect();
        chartRef.current.applyOptions({
          width: rect.width,
          height: rect.height,
        });
      }
    });

    resizeObserverRef.current.observe(chartContainerRef.current);

    return cleanupChart; // Cleanup on unmount
  }, [data, cleanupChart]);

  // Cleanup on component unmount
  useEffect(() => cleanupChart, [cleanupChart]);
};
```

### Key Points
- Always clean up existing charts before creating new ones
- Use `ResizeObserver` instead of window resize events
- Handle cleanup errors gracefully
- Clean up on both re-renders and unmount

---

## 3. Data Formatting Problems

### Problem
- Charts appear empty despite having data
- Incorrect time formatting
- Invalid OHLC values
- Missing or corrupted data points

### Root Cause
`lightweight-charts` is strict about data format and validation.

### Solution: Proper Data Validation and Formatting

✅ **Working Data Processing:**
```typescript
const processChartData = (rawData: any[]): ChartDataPoint[] => {
  return rawData
    .filter(point => {
      // Validate required fields exist and are numbers
      return point.time &&
        typeof point.open === 'number' &&
        typeof point.high === 'number' &&
        typeof point.low === 'number' &&
        typeof point.close === 'number' &&
        !isNaN(point.open) &&
        !isNaN(point.high) &&
        !isNaN(point.low) &&
        !isNaN(point.close) &&
        // Validate OHLC relationships
        point.high >= point.low &&
        point.high >= Math.max(point.open, point.close) &&
        point.low <= Math.min(point.open, point.close);
    })
    .map(point => ({
      time: point.time as Time, // Ensure proper Time type
      open: point.open,
      high: point.high,
      low: point.low,
      close: point.close,
    }))
    .sort((a, b) => Number(a.time) - Number(b.time)); // Chronological order
};
```

### Data Validation Checklist
- ✅ All OHLC values are numbers (not strings)
- ✅ No NaN or null values
- ✅ High >= Low
- ✅ High >= max(Open, Close)
- ✅ Low <= min(Open, Close)
- ✅ Time values are properly formatted
- ✅ Data is sorted chronologically
- ✅ No duplicate timestamps

❌ **Common Data Issues:**
```typescript
// String values instead of numbers
{ time: 1640995200, open: "100.50", high: "101.20", low: "99.80", close: "100.90" }

// Invalid OHLC relationships
{ time: 1640995200, open: 100, high: 99, low: 101, close: 100 } // High < Low

// Missing required fields
{ time: 1640995200, open: 100, close: 100 } // Missing high/low

// Unsorted data
[
  { time: 1640995200, ... }, // Later timestamp
  { time: 1640991600, ... }  // Earlier timestamp
]
```

---

## 4. Container Sizing and CSS Issues

### Problem
- Charts don't appear (0x0 size)
- Charts are too small or incorrectly sized
- Charts don't resize properly
- Flickering during resize

### Root Cause
Container has no dimensions or improper CSS styling.

### Solution: Proper Container Setup

✅ **Working Container CSS:**
```typescript
const ChartComponent: React.FC = () => {
  return (
    <Paper sx={{ height: 400, display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ px: 2, py: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Typography>Chart Header</Typography>
      </Box>
      <Box
        ref={chartContainerRef}
        sx={{
          flex: 1,              // Take remaining space
          width: '100%',        // Full width
          minHeight: 200,       // Minimum height
          position: 'relative', // For absolute positioning if needed
        }}
      />
    </Paper>
  );
};
```

### Container Requirements
- Must have explicit dimensions (width/height)
- Use `flex: 1` for flexible sizing
- Set `minHeight` and `minWidth` for safety
- Ensure parent containers have dimensions

### Dimension Checking
```typescript
const createChart = () => {
  if (!chartContainerRef.current) return;

  const rect = chartContainerRef.current.getBoundingClientRect();
  const width = Math.max(rect.width || 400, 300);
  const height = Math.max(rect.height || 300, 200);

  console.log(`Chart dimensions: ${width}x${height}`);

  if (width === 0 || height === 0) {
    console.error('Container has zero dimensions', { rect });
    return;
  }

  const chart = createChart(chartContainerRef.current, {
    width,
    height,
    // ... other options
  });
};
```

---

## 5. TypeScript Type Casting Issues

### Problem
- TypeScript errors with `Time` type
- Incorrect type casting causing runtime errors
- Type mismatches between data and chart API

### Root Cause
`lightweight-charts` has strict typing for Time values.

### Solution: Proper Type Casting

✅ **Working Type Usage:**
```typescript
import { Time } from 'lightweight-charts';

interface RawDataPoint {
  timestamp: number; // Unix timestamp
  open: number;
  high: number;
  low: number;
  close: number;
}

const convertToChartData = (rawData: RawDataPoint[]): ChartDataPoint[] => {
  return rawData.map(point => ({
    time: point.timestamp as Time, // Proper casting
    open: point.open,
    high: point.high,
    low: point.low,
    close: point.close,
  }));
};
```

### Common Type Issues

❌ **Incorrect:**
```typescript
// Don't do this - missing Time type
const data = [{ time: 1640995200, open: 100, ... }];

// Don't do this - wrong type assertion
const time = new Date().getTime() as any;
```

✅ **Correct:**
```typescript
import { Time } from 'lightweight-charts';

// Unix timestamp (seconds)
const time = Math.floor(Date.now() / 1000) as Time;

// Or from existing timestamp
const time = dataPoint.timestamp as Time;
```

---

## 6. Common Debugging Steps

### Console Logging Strategy

Add strategic console logs to identify issues:

```typescript
const createChart = () => {
  console.log('=== Chart Creation Debug ===');
  console.log('1. Container exists:', !!chartContainerRef.current);
  
  if (chartContainerRef.current) {
    const rect = chartContainerRef.current.getBoundingClientRect();
    console.log('2. Container dimensions:', rect);
  }
  
  console.log('3. Data length:', data.length);
  console.log('4. Sample data:', data.slice(0, 2));
  
  const processedData = processChartData(data);
  console.log('5. Processed data length:', processedData.length);
  console.log('6. Sample processed:', processedData.slice(0, 2));
  
  try {
    const chart = createChart(chartContainerRef.current, options);
    console.log('7. Chart created successfully');
    
    candlestickSeries.setData(processedData);
    console.log('8. Data set successfully');
    
    chart.timeScale().fitContent();
    console.log('9. Chart fitted to content');
  } catch (error) {
    console.error('10. Chart creation error:', error);
  }
};
```

### Browser DevTools Checks

1. **Elements Tab:**
   - Check if chart container has dimensions
   - Look for canvas elements inside container
   - Verify CSS styles are applied

2. **Console Tab:**
   - Look for JavaScript errors
   - Check network tab for failed imports
   - Monitor performance warnings

3. **Network Tab:**
   - Verify chart library loaded correctly
   - Check for 404s on chunk files

### Performance Monitoring

```typescript
const createChart = () => {
  const startTime = performance.now();
  
  // Chart creation code...
  
  const endTime = performance.now();
  console.log(`Chart creation took ${endTime - startTime}ms`);
};
```

---

## 7. Step-by-Step Troubleshooting Checklist

When a chart is not visible, follow this checklist:

### Phase 1: Basic Checks
- [ ] **Import Check**: Using static imports for `lightweight-charts`?
- [ ] **Container Exists**: `chartContainerRef.current` is not null?
- [ ] **Container Dimensions**: Container has width/height > 0?
- [ ] **Data Exists**: Data array has length > 0?
- [ ] **Console Errors**: No JavaScript errors in console?

### Phase 2: Data Validation
- [ ] **Data Format**: All OHLC values are numbers?
- [ ] **No NaN Values**: No NaN or null in data?
- [ ] **OHLC Relationships**: High >= Low, proper relationships?
- [ ] **Time Format**: Time values properly cast to `Time` type?
- [ ] **Chronological Order**: Data sorted by time ascending?
- [ ] **No Duplicates**: No duplicate timestamps?

### Phase 3: Lifecycle Management
- [ ] **Cleanup**: Previous charts properly disposed?
- [ ] **Re-render Safety**: Chart creation handles re-renders?
- [ ] **Memory Leaks**: Event listeners cleaned up?
- [ ] **Resize Handling**: Proper resize observer setup?

### Phase 4: Styling and Layout
- [ ] **CSS Display**: Container not `display: none`?
- [ ] **CSS Overflow**: Container not `overflow: hidden` with 0 size?
- [ ] **Z-Index**: Chart not hidden behind other elements?
- [ ] **Parent Dimensions**: Parent containers have proper size?

### Phase 5: Advanced Debugging
- [ ] **Network Issues**: Chart library loaded successfully?
- [ ] **Memory Usage**: Browser not running out of memory?
- [ ] **Multiple Charts**: Other charts not interfering?
- [ ] **Theme Issues**: Chart colors not invisible against background?

---

## 8. Working vs Broken Implementation Examples

### Complete Working Example

```typescript
import React, { useEffect, useRef, useCallback } from 'react';
import { Paper, Typography, Box } from '@mui/material';
import { createChart, ColorType, Time } from 'lightweight-charts';

interface ChartProps {
  symbol: string;
  data: Array<{
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
  }>;
  height?: number;
}

const WorkingChart: React.FC<ChartProps> = ({ symbol, data, height = 400 }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const cleanupChart = useCallback(() => {
    if (chartRef.current) {
      try {
        chartRef.current.remove();
      } catch (error) {
        console.warn('Chart cleanup error:', error);
      }
      chartRef.current = null;
    }
    
    if (resizeObserverRef.current) {
      resizeObserverRef.current.disconnect();
      resizeObserverRef.current = null;
    }
  }, []);

  const createLightweightChart = useCallback(() => {
    if (!chartContainerRef.current || !data.length) return;

    cleanupChart();

    try {
      const rect = chartContainerRef.current.getBoundingClientRect();
      const chartWidth = Math.max(rect.width || 400, 300);
      const chartHeight = Math.max(height - 80, 200);

      const chart = createChart(chartContainerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: '#ffffff' },
          textColor: '#333333',
        },
        width: chartWidth,
        height: chartHeight,
        rightPriceScale: {
          borderColor: '#cccccc',
        },
        timeScale: {
          borderColor: '#cccccc',
          timeVisible: true,
        },
      });

      const candlestickSeries = chart.addCandlestickSeries({
        upColor: '#26a69a',
        downColor: '#ef5350',
        borderDownColor: '#ef5350',
        borderUpColor: '#26a69a',
        wickDownColor: '#ef5350',
        wickUpColor: '#26a69a',
      });

      // Validate and process data
      const chartData = data
        .filter(point =>
          point.time &&
          typeof point.open === 'number' &&
          typeof point.high === 'number' &&
          typeof point.low === 'number' &&
          typeof point.close === 'number' &&
          !isNaN(point.open) &&
          !isNaN(point.high) &&
          !isNaN(point.low) &&
          !isNaN(point.close) &&
          point.high >= point.low
        )
        .map(point => ({
          time: point.time as Time,
          open: point.open,
          high: point.high,
          low: point.low,
          close: point.close,
        }))
        .sort((a, b) => Number(a.time) - Number(b.time));

      if (chartData.length > 0) {
        candlestickSeries.setData(chartData);
        chart.timeScale().fitContent();
      }

      chartRef.current = chart;

      // Set up resize observer
      resizeObserverRef.current = new ResizeObserver(() => {
        if (chartRef.current && chartContainerRef.current) {
          const newRect = chartContainerRef.current.getBoundingClientRect();
          chartRef.current.applyOptions({
            width: Math.max(newRect.width, 300),
            height: Math.max(newRect.height, 200),
          });
        }
      });

      resizeObserverRef.current.observe(chartContainerRef.current);

    } catch (error) {
      console.error('Error creating chart:', error);
    }
  }, [data, height, symbol, cleanupChart]);

  useEffect(() => {
    const timeoutId = setTimeout(createLightweightChart, 100);
    return () => clearTimeout(timeoutId);
  }, [createLightweightChart]);

  useEffect(() => cleanupChart, [cleanupChart]);

  if (!data.length) {
    return (
      <Paper sx={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Typography>No data available for {symbol}</Typography>
      </Paper>
    );
  }

  return (
    <Paper sx={{ height, display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ px: 2, py: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Typography variant="h6">{symbol} Chart</Typography>
      </Box>
      <Box
        ref={chartContainerRef}
        sx={{
          flex: 1,
          width: '100%',
          minHeight: 200,
          position: 'relative',
        }}
      />
    </Paper>
  );
};

export default WorkingChart;
```

### Common Broken Patterns

❌ **Broken Example 1: No Cleanup**
```typescript
// This will create multiple charts and memory leaks
useEffect(() => {
  const chart = createChart(containerRef.current, options);
  // Missing cleanup!
}, [data]);
```

❌ **Broken Example 2: Invalid Data**
```typescript
// This will create empty chart
const badData = [
  { time: "2023-01-01", open: "100", high: "101", low: "99", close: "100" }, // Strings!
  { time: 1640995200, open: 100, high: 99, low: 101, close: 100 }, // Invalid OHLC!
];
```

❌ **Broken Example 3: No Container Dimensions**
```typescript
// Container with no size
<div ref={chartContainerRef} /> // Will be 0x0!
```

❌ **Broken Example 4: Dynamic Import Issues**
```typescript
// Unreliable dynamic import
useEffect(() => {
  import('lightweight-charts').then(({ createChart }) => {
    // May fail with ChunkLoadError
    const chart = createChart(container, options);
  });
}, []);
```

---

## Quick Reference for Emergency Fixes

### Chart Not Appearing At All
1. Check container has dimensions: `getBoundingClientRect()`
2. Verify data format and length
3. Look for console errors
4. Use static imports only

### Chart Appears Then Disappears
1. Check cleanup logic in useEffect
2. Verify no conflicting state updates
3. Check for memory leaks

### Chart Wrong Size
1. Verify container CSS (`flex: 1`, explicit dimensions)
2. Check resize observer setup
3. Validate parent container sizes

### Performance Issues
1. Implement proper cleanup
2. Debounce resize events
3. Limit data points for large datasets
4. Use React.memo for chart components

---

## Prevention Best Practices

1. **Always use static imports** for `lightweight-charts`
2. **Implement proper cleanup** in useEffect
3. **Validate data format** before passing to chart
4. **Set explicit container dimensions**
5. **Use ResizeObserver** for responsive charts
6. **Add comprehensive error handling**
7. **Test with various data scenarios**
8. **Monitor performance and memory usage**

This guide should help you quickly identify and resolve chart visibility issues. Keep it handy during development and refer to the relevant sections when specific problems arise.