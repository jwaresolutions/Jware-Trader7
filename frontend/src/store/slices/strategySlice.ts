import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface ConditionOperator {
  type: 'greater_than' | 'less_than' | 'equals' | 'crosses_above' | 'crosses_below';
  label: string;
}

export interface IndicatorReference {
  type: 'indicator' | 'price' | 'value';
  indicator?: string;
  priceType?: 'open' | 'high' | 'low' | 'close';
  value?: number;
  period?: number;
}

export interface TradingCondition {
  id: string;
  leftOperand: IndicatorReference;
  operator: ConditionOperator;
  rightOperand: IndicatorReference;
  enabled: boolean;
}

export interface RiskManagement {
  stopLossType: 'percentage' | 'fixed' | 'atr';
  stopLossValue: number;
  takeProfitType: 'percentage' | 'fixed' | 'ratio';
  takeProfitValue: number;
  positionSizeType: 'percentage' | 'fixed' | 'kelly';
  positionSizeValue: number;
  maxPositions: number;
}

// New interfaces for advanced features
export interface CustomScript {
  id: string;
  name: string;
  code: string;
  language: 'python' | 'javascript';
  parameters: Record<string, any>;
  enabled: boolean;
}

export interface MultiTimeframeConfig {
  primary: string;
  secondary: string[];
  alignment: 'strict' | 'loose';
  lookback: number;
}

export interface PortfolioStrategy {
  maxConcurrentPositions: number;
  correlationThreshold: number;
  sectorLimits: Record<string, number>;
  riskBudget: number;
  rebalanceFrequency: 'daily' | 'weekly' | 'monthly';
}

export interface StrategyTemplate {
  id: string;
  name: string;
  description: string;
  category: 'momentum' | 'mean_reversion' | 'breakout' | 'scalping' | 'swing' | 'custom';
  tags: string[];
  config: Partial<Strategy>;
  author: string;
  rating: number;
  downloads: number;
  isPublic: boolean;
  created: string;
}

export interface Strategy {
  id: string;
  name: string;
  description: string;
  buyConditions: TradingCondition[];
  sellConditions: TradingCondition[];
  riskManagement: RiskManagement;
  timeframe: string;
  symbols: string[];
  isActive: boolean;
  created: string;
  lastModified: string;
  // New advanced features
  customScripts: CustomScript[];
  multiTimeframe?: MultiTimeframeConfig;
  portfolioConfig?: PortfolioStrategy;
  templateId?: string;
  version: number;
  backtestedReturns?: number;
  tags: string[];
}

export interface StrategyBuilderState {
  strategies: Strategy[];
  currentStrategy: Strategy | null;
  isBuilderOpen: boolean;
  selectedConditionId: string | null;
  draggedCondition: TradingCondition | null;
  availableIndicators: string[];
  availableOperators: ConditionOperator[];
  // New advanced features state
  templates: StrategyTemplate[];
  scriptEditor: {
    isOpen: boolean;
    currentScript: CustomScript | null;
  };
  multiTimeframeEditor: {
    isOpen: boolean;
  };
  portfolioEditor: {
    isOpen: boolean;
  };
  activeAdvancedTab: number;
}

const defaultRiskManagement: RiskManagement = {
  stopLossType: 'percentage',
  stopLossValue: 2,
  takeProfitType: 'ratio',
  takeProfitValue: 2,
  positionSizeType: 'percentage',
  positionSizeValue: 5,
  maxPositions: 3
};

const defaultPortfolioConfig: PortfolioStrategy = {
  maxConcurrentPositions: 5,
  correlationThreshold: 0.7,
  sectorLimits: {},
  riskBudget: 10,
  rebalanceFrequency: 'weekly'
};

const defaultMultiTimeframeConfig: MultiTimeframeConfig = {
  primary: '1h',
  secondary: ['4h', '1d'],
  alignment: 'loose',
  lookback: 50
};

const availableOperators: ConditionOperator[] = [
  { type: 'greater_than', label: '>' },
  { type: 'less_than', label: '<' },
  { type: 'equals', label: '=' },
  { type: 'crosses_above', label: 'crosses above' },
  { type: 'crosses_below', label: 'crosses below' }
];

const availableIndicators = [
  'SMA',
  'EMA',
  'RSI',
  'MACD',
  'Bollinger Bands',
  'Stochastic',
  'ATR',
  'OBV'
];

// Strategy templates
const defaultTemplates: StrategyTemplate[] = [
  {
    id: 'template_moving_average_crossover',
    name: 'Moving Average Crossover',
    description: 'Buy when fast MA crosses above slow MA, sell when it crosses below',
    category: 'momentum',
    tags: ['beginner', 'trend-following', 'crossover'],
    config: {
      name: 'MA Crossover Strategy',
      description: 'Simple moving average crossover strategy',
      timeframe: '1h',
      symbols: ['AAPL'],
      buyConditions: [{
        id: 'buy_1',
        leftOperand: { type: 'indicator', indicator: 'SMA', period: 20 },
        operator: { type: 'crosses_above', label: 'crosses above' },
        rightOperand: { type: 'indicator', indicator: 'SMA', period: 50 },
        enabled: true
      }],
      sellConditions: [{
        id: 'sell_1',
        leftOperand: { type: 'indicator', indicator: 'SMA', period: 20 },
        operator: { type: 'crosses_below', label: 'crosses below' },
        rightOperand: { type: 'indicator', indicator: 'SMA', period: 50 },
        enabled: true
      }],
      tags: ['momentum', 'crossover']
    },
    author: 'System',
    rating: 4.2,
    downloads: 1250,
    isPublic: true,
    created: new Date().toISOString()
  },
  {
    id: 'template_rsi_mean_reversion',
    name: 'RSI Mean Reversion',
    description: 'Buy when RSI is oversold, sell when overbought',
    category: 'mean_reversion',
    tags: ['oscillator', 'oversold', 'overbought'],
    config: {
      name: 'RSI Mean Reversion',
      description: 'Mean reversion strategy using RSI indicator',
      timeframe: '15m',
      symbols: ['SPY'],
      buyConditions: [{
        id: 'buy_1',
        leftOperand: { type: 'indicator', indicator: 'RSI', period: 14 },
        operator: { type: 'less_than', label: '<' },
        rightOperand: { type: 'value', value: 30 },
        enabled: true
      }],
      sellConditions: [{
        id: 'sell_1',
        leftOperand: { type: 'indicator', indicator: 'RSI', period: 14 },
        operator: { type: 'greater_than', label: '>' },
        rightOperand: { type: 'value', value: 70 },
        enabled: true
      }],
      tags: ['mean-reversion', 'rsi']
    },
    author: 'System',
    rating: 4.0,
    downloads: 890,
    isPublic: true,
    created: new Date().toISOString()
  },
  {
    id: 'template_bollinger_breakout',
    name: 'Bollinger Band Breakout',
    description: 'Buy on upper band breakout, sell on lower band breakdown',
    category: 'breakout',
    tags: ['volatility', 'breakout', 'bollinger'],
    config: {
      name: 'Bollinger Breakout',
      description: 'Breakout strategy using Bollinger Bands',
      timeframe: '30m',
      symbols: ['QQQ'],
      buyConditions: [{
        id: 'buy_1',
        leftOperand: { type: 'price', priceType: 'close' },
        operator: { type: 'greater_than', label: '>' },
        rightOperand: { type: 'indicator', indicator: 'Bollinger Bands', period: 20 },
        enabled: true
      }],
      sellConditions: [{
        id: 'sell_1',
        leftOperand: { type: 'price', priceType: 'close' },
        operator: { type: 'less_than', label: '<' },
        rightOperand: { type: 'indicator', indicator: 'Bollinger Bands', period: 20 },
        enabled: true
      }],
      tags: ['breakout', 'volatility']
    },
    author: 'System',
    rating: 3.8,
    downloads: 567,
    isPublic: true,
    created: new Date().toISOString()
  }
];

const initialState: StrategyBuilderState = {
  strategies: [],
  currentStrategy: null,
  isBuilderOpen: false,
  selectedConditionId: null,
  draggedCondition: null,
  availableIndicators,
  availableOperators,
  templates: defaultTemplates,
  scriptEditor: {
    isOpen: false,
    currentScript: null
  },
  multiTimeframeEditor: {
    isOpen: false
  },
  portfolioEditor: {
    isOpen: false
  },
  activeAdvancedTab: 0
};

const strategySlice = createSlice({
  name: 'strategy',
  initialState,
  reducers: {
    openStrategyBuilder: (state) => {
      state.isBuilderOpen = true;
    },
    closeStrategyBuilder: (state) => {
      state.isBuilderOpen = false;
      state.currentStrategy = null;
      state.selectedConditionId = null;
    },
    createNewStrategy: (state, action: PayloadAction<{ name: string; description: string; templateId?: string }>) => {
      const template = action.payload.templateId
        ? state.templates.find(t => t.id === action.payload.templateId)
        : null;

      const newStrategy: Strategy = {
        id: `strategy_${Date.now()}`,
        name: action.payload.name,
        description: action.payload.description,
        buyConditions: template?.config.buyConditions || [],
        sellConditions: template?.config.sellConditions || [],
        riskManagement: { ...defaultRiskManagement },
        timeframe: template?.config.timeframe || '1h',
        symbols: template?.config.symbols || ['AAPL'],
        isActive: false,
        created: new Date().toISOString(),
        lastModified: new Date().toISOString(),
        customScripts: [],
        templateId: action.payload.templateId,
        version: 1,
        tags: template?.config.tags || []
      };
      state.strategies.push(newStrategy);
      state.currentStrategy = newStrategy;
    },
    loadStrategy: (state, action: PayloadAction<string>) => {
      const strategy = state.strategies.find(s => s.id === action.payload);
      if (strategy) {
        state.currentStrategy = { ...strategy };
      }
    },
    updateStrategyBasics: (state, action: PayloadAction<{
      name?: string;
      description?: string;
      timeframe?: string;
      symbols?: string[];
    }>) => {
      if (state.currentStrategy) {
        Object.assign(state.currentStrategy, action.payload);
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    addBuyCondition: (state, action: PayloadAction<TradingCondition>) => {
      if (state.currentStrategy) {
        state.currentStrategy.buyConditions.push(action.payload);
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    addSellCondition: (state, action: PayloadAction<TradingCondition>) => {
      if (state.currentStrategy) {
        state.currentStrategy.sellConditions.push(action.payload);
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    updateCondition: (state, action: PayloadAction<{
      conditionId: string;
      conditionType: 'buy' | 'sell';
      updates: Partial<TradingCondition>;
    }>) => {
      if (state.currentStrategy) {
        const conditions = action.payload.conditionType === 'buy' 
          ? state.currentStrategy.buyConditions 
          : state.currentStrategy.sellConditions;
        
        const index = conditions.findIndex(c => c.id === action.payload.conditionId);
        if (index !== -1) {
          Object.assign(conditions[index], action.payload.updates);
          state.currentStrategy.lastModified = new Date().toISOString();
        }
      }
    },
    removeCondition: (state, action: PayloadAction<{
      conditionId: string;
      conditionType: 'buy' | 'sell';
    }>) => {
      if (state.currentStrategy) {
        if (action.payload.conditionType === 'buy') {
          state.currentStrategy.buyConditions = state.currentStrategy.buyConditions
            .filter(c => c.id !== action.payload.conditionId);
        } else {
          state.currentStrategy.sellConditions = state.currentStrategy.sellConditions
            .filter(c => c.id !== action.payload.conditionId);
        }
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    updateRiskManagement: (state, action: PayloadAction<Partial<RiskManagement>>) => {
      if (state.currentStrategy) {
        Object.assign(state.currentStrategy.riskManagement, action.payload);
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    saveStrategy: (state) => {
      if (state.currentStrategy) {
        const index = state.strategies.findIndex(s => s.id === state.currentStrategy!.id);
        if (index !== -1) {
          state.strategies[index] = { ...state.currentStrategy };
        }
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    deleteStrategy: (state, action: PayloadAction<string>) => {
      state.strategies = state.strategies.filter(s => s.id !== action.payload);
      if (state.currentStrategy?.id === action.payload) {
        state.currentStrategy = null;
      }
    },
    toggleStrategyActive: (state, action: PayloadAction<string>) => {
      const strategy = state.strategies.find(s => s.id === action.payload);
      if (strategy) {
        strategy.isActive = !strategy.isActive;
        strategy.lastModified = new Date().toISOString();
      }
    },
    setSelectedCondition: (state, action: PayloadAction<string | null>) => {
      state.selectedConditionId = action.payload;
    },
    setDraggedCondition: (state, action: PayloadAction<TradingCondition | null>) => {
      state.draggedCondition = action.payload;
    },
    // Advanced Features Actions
    createFromTemplate: (state, action: PayloadAction<{ templateId: string; name: string }>) => {
      const template = state.templates.find(t => t.id === action.payload.templateId);
      if (template) {
        const newStrategy: Strategy = {
          id: `strategy_${Date.now()}`,
          name: action.payload.name,
          description: template.description,
          buyConditions: template.config.buyConditions || [],
          sellConditions: template.config.sellConditions || [],
          riskManagement: { ...defaultRiskManagement },
          timeframe: template.config.timeframe || '1h',
          symbols: template.config.symbols || ['AAPL'],
          isActive: false,
          created: new Date().toISOString(),
          lastModified: new Date().toISOString(),
          customScripts: [],
          templateId: action.payload.templateId,
          version: 1,
          tags: template.config.tags || []
        };
        state.strategies.push(newStrategy);
        state.currentStrategy = newStrategy;
      }
    },
    // Custom Script Actions
    openScriptEditor: (state, action: PayloadAction<CustomScript | null>) => {
      state.scriptEditor.isOpen = true;
      state.scriptEditor.currentScript = action.payload;
    },
    closeScriptEditor: (state) => {
      state.scriptEditor.isOpen = false;
      state.scriptEditor.currentScript = null;
    },
    addCustomScript: (state, action: PayloadAction<CustomScript>) => {
      if (state.currentStrategy) {
        state.currentStrategy.customScripts.push(action.payload);
        state.currentStrategy.lastModified = new Date().toISOString();
        state.currentStrategy.version++;
      }
    },
    updateCustomScript: (state, action: PayloadAction<{ scriptId: string; updates: Partial<CustomScript> }>) => {
      if (state.currentStrategy) {
        const scriptIndex = state.currentStrategy.customScripts.findIndex(s => s.id === action.payload.scriptId);
        if (scriptIndex !== -1) {
          Object.assign(state.currentStrategy.customScripts[scriptIndex], action.payload.updates);
          state.currentStrategy.lastModified = new Date().toISOString();
          state.currentStrategy.version++;
        }
      }
    },
    removeCustomScript: (state, action: PayloadAction<string>) => {
      if (state.currentStrategy) {
        state.currentStrategy.customScripts = state.currentStrategy.customScripts
          .filter(s => s.id !== action.payload);
        state.currentStrategy.lastModified = new Date().toISOString();
        state.currentStrategy.version++;
      }
    },
    toggleScriptEnabled: (state, action: PayloadAction<string>) => {
      if (state.currentStrategy) {
        const script = state.currentStrategy.customScripts.find(s => s.id === action.payload);
        if (script) {
          script.enabled = !script.enabled;
          state.currentStrategy.lastModified = new Date().toISOString();
        }
      }
    },
    // Multi-timeframe Actions
    openMultiTimeframeEditor: (state) => {
      state.multiTimeframeEditor.isOpen = true;
    },
    closeMultiTimeframeEditor: (state) => {
      state.multiTimeframeEditor.isOpen = false;
    },
    updateMultiTimeframeConfig: (state, action: PayloadAction<Partial<MultiTimeframeConfig>>) => {
      if (state.currentStrategy) {
        state.currentStrategy.multiTimeframe = {
          ...defaultMultiTimeframeConfig,
          ...state.currentStrategy.multiTimeframe,
          ...action.payload
        };
        state.currentStrategy.lastModified = new Date().toISOString();
        state.currentStrategy.version++;
      }
    },
    enableMultiTimeframe: (state) => {
      if (state.currentStrategy) {
        state.currentStrategy.multiTimeframe = { ...defaultMultiTimeframeConfig };
        state.currentStrategy.lastModified = new Date().toISOString();
        state.currentStrategy.version++;
      }
    },
    disableMultiTimeframe: (state) => {
      if (state.currentStrategy) {
        state.currentStrategy.multiTimeframe = undefined;
        state.currentStrategy.lastModified = new Date().toISOString();
        state.currentStrategy.version++;
      }
    },
    // Portfolio Strategy Actions
    openPortfolioEditor: (state) => {
      state.portfolioEditor.isOpen = true;
    },
    closePortfolioEditor: (state) => {
      state.portfolioEditor.isOpen = false;
    },
    updatePortfolioConfig: (state, action: PayloadAction<Partial<PortfolioStrategy>>) => {
      if (state.currentStrategy) {
        state.currentStrategy.portfolioConfig = {
          ...defaultPortfolioConfig,
          ...state.currentStrategy.portfolioConfig,
          ...action.payload
        };
        state.currentStrategy.lastModified = new Date().toISOString();
        state.currentStrategy.version++;
      }
    },
    enablePortfolioStrategy: (state) => {
      if (state.currentStrategy) {
        state.currentStrategy.portfolioConfig = { ...defaultPortfolioConfig };
        state.currentStrategy.lastModified = new Date().toISOString();
        state.currentStrategy.version++;
      }
    },
    disablePortfolioStrategy: (state) => {
      if (state.currentStrategy) {
        state.currentStrategy.portfolioConfig = undefined;
        state.currentStrategy.lastModified = new Date().toISOString();
        state.currentStrategy.version++;
      }
    },
    // Template Actions
    addTemplate: (state, action: PayloadAction<StrategyTemplate>) => {
      state.templates.push(action.payload);
    },
    updateTemplate: (state, action: PayloadAction<{ templateId: string; updates: Partial<StrategyTemplate> }>) => {
      const templateIndex = state.templates.findIndex(t => t.id === action.payload.templateId);
      if (templateIndex !== -1) {
        Object.assign(state.templates[templateIndex], action.payload.updates);
      }
    },
    removeTemplate: (state, action: PayloadAction<string>) => {
      state.templates = state.templates.filter(t => t.id !== action.payload);
    },
    saveAsTemplate: (state, action: PayloadAction<{ name: string; description: string; category: StrategyTemplate['category']; isPublic: boolean }>) => {
      if (state.currentStrategy) {
        const newTemplate: StrategyTemplate = {
          id: `template_${Date.now()}`,
          name: action.payload.name,
          description: action.payload.description,
          category: action.payload.category,
          tags: [...state.currentStrategy.tags],
          config: {
            name: state.currentStrategy.name,
            description: state.currentStrategy.description,
            timeframe: state.currentStrategy.timeframe,
            symbols: [...state.currentStrategy.symbols],
            buyConditions: [...state.currentStrategy.buyConditions],
            sellConditions: [...state.currentStrategy.sellConditions],
            tags: [...state.currentStrategy.tags]
          },
          author: 'User',
          rating: 0,
          downloads: 0,
          isPublic: action.payload.isPublic,
          created: new Date().toISOString()
        };
        state.templates.push(newTemplate);
      }
    },
    // Advanced UI Actions
    setActiveAdvancedTab: (state, action: PayloadAction<number>) => {
      state.activeAdvancedTab = action.payload;
    },
    updateStrategyTags: (state, action: PayloadAction<string[]>) => {
      if (state.currentStrategy) {
        state.currentStrategy.tags = action.payload;
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    }
  }
});

export const {
  openStrategyBuilder,
  closeStrategyBuilder,
  createNewStrategy,
  loadStrategy,
  updateStrategyBasics,
  addBuyCondition,
  addSellCondition,
  updateCondition,
  removeCondition,
  updateRiskManagement,
  saveStrategy,
  deleteStrategy,
  toggleStrategyActive,
  setSelectedCondition,
  setDraggedCondition,
  // Advanced Features
  createFromTemplate,
  openScriptEditor,
  closeScriptEditor,
  addCustomScript,
  updateCustomScript,
  removeCustomScript,
  toggleScriptEnabled,
  openMultiTimeframeEditor,
  closeMultiTimeframeEditor,
  updateMultiTimeframeConfig,
  enableMultiTimeframe,
  disableMultiTimeframe,
  openPortfolioEditor,
  closePortfolioEditor,
  updatePortfolioConfig,
  enablePortfolioStrategy,
  disablePortfolioStrategy,
  addTemplate,
  updateTemplate,
  removeTemplate,
  saveAsTemplate,
  setActiveAdvancedTab,
  updateStrategyTags
} = strategySlice.actions;

export default strategySlice.reducer;