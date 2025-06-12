import { useEffect, useRef, useState, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { updateQuote, setChartData } from '../store/slices/marketDataSlice.ts';
import { io, Socket } from 'socket.io-client';

export interface WebSocketMessage {
  type: 'quote' | 'bar' | 'trade' | 'error';
  symbol?: string;
  data?: any;
  error?: string;
}

export interface QuoteUpdate {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  timestamp: string;
}

export interface BarUpdate {
  symbol: string;
  timeframe: string;
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface UseWebSocketOptions {
  enabled?: boolean;
  symbols?: string[];
  timeframes?: string[];
  reconnectAttempts?: number;
  reconnectInterval?: number;
}

interface UseWebSocketReturn {
  isConnected: boolean;
  error: string | null;
  subscribe: (symbols: string[], timeframes?: string[]) => void;
  unsubscribe: (symbols: string[], timeframes?: string[]) => void;
  sendMessage: (message: any) => void;
  lastMessage: WebSocketMessage | null;
}

const useWebSocket = (options: UseWebSocketOptions = {}): UseWebSocketReturn => {
  const {
    enabled = true,
    symbols = [],
    timeframes = ['1m'],
    reconnectAttempts = 5,
    reconnectInterval = 3000
  } = options;

  const dispatch = useDispatch();
  const socketRef = useRef<Socket | null>(null);
  const reconnectCountRef = useRef(0);
  const reconnectTimeoutRef = useRef<number | null>(null);
  
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);

  // Get WebSocket URL from environment or default
  const getWebSocketUrl = useCallback(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    return `${protocol}//${host}/ws`;
  }, []);

  // Handle incoming messages
  const handleMessage = useCallback((message: WebSocketMessage) => {
    setLastMessage(message);
    
    try {
      switch (message.type) {
        case 'quote':
          if (message.data && message.symbol) {
            const quoteUpdate: QuoteUpdate = {
              symbol: message.symbol,
              price: message.data.price,
              change: message.data.change,
              changePercent: message.data.changePercent,
              volume: message.data.volume,
              timestamp: message.data.timestamp || new Date().toISOString(),
            };
            dispatch(updateQuote(quoteUpdate));
          }
          break;

        case 'bar':
          if (message.data && message.symbol) {
            const barUpdate: BarUpdate = message.data;
            // Convert bar update to chart data format
            const chartData = [{
              timestamp: barUpdate.timestamp,
              open: barUpdate.open,
              high: barUpdate.high,
              low: barUpdate.low,
              close: barUpdate.close,
              volume: barUpdate.volume,
            }];
            dispatch(setChartData({ symbol: message.symbol, data: chartData }));
          }
          break;

        case 'error':
          console.error('WebSocket error:', message.error);
          setError(message.error || 'Unknown WebSocket error');
          break;

        default:
          console.log('Unknown message type:', message.type);
      }
    } catch (err) {
      console.error('Error processing WebSocket message:', err);
      setError('Error processing message');
    }
  }, [dispatch]);

  // Connect to WebSocket
  const connect = useCallback(() => {
    if (!enabled || socketRef.current?.connected) return;

    try {
      const socket = io(getWebSocketUrl(), {
        transports: ['websocket', 'polling'],
        timeout: 10000,
        forceNew: true,
      });

      socket.on('connect', () => {
        console.log('WebSocket connected');
        setIsConnected(true);
        setError(null);
        reconnectCountRef.current = 0;

        // Subscribe to initial symbols and timeframes
        if (symbols.length > 0) {
          socket.emit('subscribe', {
            symbols,
            timeframes,
            type: 'quotes'
          });
        }
      });

      socket.on('disconnect', (reason) => {
        console.log('WebSocket disconnected:', reason);
        setIsConnected(false);
        
        // Attempt reconnection if not manually disconnected
        if (reason !== 'io client disconnect' && reconnectCountRef.current < reconnectAttempts) {
          reconnectCountRef.current++;
          console.log(`Attempting reconnection ${reconnectCountRef.current}/${reconnectAttempts}`);
          
          reconnectTimeoutRef.current = window.setTimeout(() => {
            connect();
          }, reconnectInterval);
        }
      });

      socket.on('error', (error) => {
        console.error('WebSocket error:', error);
        setError(error.message || 'Connection error');
      });

      socket.on('message', handleMessage);

      socketRef.current = socket;

    } catch (err) {
      console.error('Failed to connect to WebSocket:', err);
      setError('Failed to connect');
    }
  }, [enabled, getWebSocketUrl, symbols, timeframes, reconnectAttempts, reconnectInterval, handleMessage]);

  // Disconnect from WebSocket
  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      window.clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    
    setIsConnected(false);
  }, []);

  // Subscribe to symbols
  const subscribe = useCallback((newSymbols: string[], newTimeframes: string[] = ['1m']) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('subscribe', {
        symbols: newSymbols,
        timeframes: newTimeframes,
        type: 'quotes'
      });
    }
  }, []);

  // Unsubscribe from symbols
  const unsubscribe = useCallback((symbolsToRemove: string[], timeframesToRemove: string[] = ['1m']) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('unsubscribe', {
        symbols: symbolsToRemove,
        timeframes: timeframesToRemove,
        type: 'quotes'
      });
    }
  }, []);

  // Send custom message
  const sendMessage = useCallback((message: any) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('message', message);
    }
  }, []);

  // Connect on mount and when enabled changes
  useEffect(() => {
    if (enabled) {
      connect();
    } else {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [enabled, connect, disconnect]);

  // Update subscriptions when symbols or timeframes change
  useEffect(() => {
    if (isConnected && symbols.length > 0) {
      subscribe(symbols, timeframes);
    }
  }, [isConnected, symbols, timeframes, subscribe]);

  return {
    isConnected,
    error,
    subscribe,
    unsubscribe,
    sendMessage,
    lastMessage,
  };
};

export default useWebSocket;