# Automated Stock Trading App - Quick Reference Guide

## Key Technical Decisions

### Frontend Stack
- **Framework**: React 18 + TypeScript
- **App Type**: Progressive Web App (PWA)
- **UI Library**: Material-UI or Ant Design
- **Charts**: TradingView Charting Library (lightweight)
- **State**: Redux Toolkit + React Query
- **WebSocket**: Socket.io-client

### Backend Stack
- **Framework**: Python FastAPI
- **Language**: Python 3.11+
- **ORM**: SQLAlchemy (async)
- **Validation**: Pydantic
- **Technical Analysis**: TA-Lib
- **WebSocket**: FastAPI native WebSocket

### Database & Storage
- **Primary DB**: TimescaleDB (PostgreSQL + time-series)
- **Cache**: Redis
- **Data Types**: OHLCV market data, strategies, trades, backtests

### Deployment
- **Containerization**: Docker + Docker Compose
- **Target**: Single-user local deployment
- **Platform**: Cross-platform (macOS, Linux, Windows)

## API Integrations

### Market Data & Trading
- **Primary**: Alpaca (paper/live trading)
  - API Key: `PKK35JOZB8BM4XCE56H9`
  - Secret: `QDWmuVSkp7w8EJEmP3i7bxKfxIYP6CkQ0wuj5or8`
- **Enhanced Data**: Polygon.io (real-time quotes, historical data)
  - API Key: `HxLdH_f6aO8Yp2pHgFA9AZSQIlN6cEnH`

### Analytics & Sentiment
- **Analyst Data**: Alpha Vantage, Financial Modeling Prep (free tiers)
- **Sentiment**: Twitter API v2, Reddit API, News APIs
- **Backup Options**: Yahoo Finance, IEX Cloud

## Core Features Implementation

### 1. Charting System
- **Library**: TradingView Charting Library
- **Timeframes**: 1m, 5m, 15m, 1h, 4h, 1d, 1w
- **Indicators**: SMA, EMA, RSI, MACD, Bollinger Bands, Volume
- **Updates**: Real-time via WebSocket

### 2. Strategy Builder
- **Basic Mode**: Drag-and-drop condition builder
- **Advanced Mode**: Custom scripting (Python-like syntax)
- **Components**: Indicators, buy/sell signals, risk management
- **Testing**: Integrated backtesting for instant feedback

### 3. Backtesting Engine
- **Type**: Event-driven simulation
- **Features**: Slippage, commissions, realistic execution
- **Metrics**: Returns, Sharpe ratio, drawdown, win rate
- **Assets**: Stocks, options (basic), cryptocurrency

### 4. Trading System
- **Modes**: Paper trading (default), live trading
- **Order Types**: Market, limit, stop, bracket orders
- **Risk Management**: Position sizing, stop-loss, take-profit
- **Assets**: Stocks, crypto, basic options

### 5. Data Architecture
- **Pattern**: Abstract provider interfaces
- **Current**: Alpaca + Polygon providers
- **Future**: Easy to add Yahoo, IB, etc.
- **Storage**: Time-series optimized with TimescaleDB

## Project Structure

```
jware-trader7/
├── frontend/                 # React PWA
│   ├── src/
│   │   ├── components/      # UI components
│   │   ├── pages/          # Page components
│   │   ├── services/       # API and WebSocket services
│   │   ├── store/          # Redux store
│   │   └── utils/          # Utilities
│   └── public/             # PWA assets
├── backend/                 # Python FastAPI
│   ├── app/
│   │   ├── api/            # API routes
│   │   ├── core/           # Core business logic
│   │   ├── models/         # Database models
│   │   ├── services/       # Business services
│   │   └── providers/      # Data providers
│   └── alembic/            # Database migrations
├── database/               # Database setup
│   ├── init/               # Initialization scripts
│   └── migrations/         # Schema migrations
├── docker/                 # Docker configurations
└── docs/                   # Documentation
```

## Development Commands

### Initial Setup
```bash
# Clone and start all services
git clone <repo>
cd jware-trader7
docker-compose up -d

# Initialize database
docker-compose exec backend alembic upgrade head

# Install frontend dependencies
docker-compose exec frontend npm install
```

### Daily Development
```bash
# Start development environment
docker-compose up -d

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend

# Run tests
docker-compose exec backend pytest
docker-compose exec frontend npm test

# Database operations
docker-compose exec backend alembic revision --autogenerate -m "description"
docker-compose exec backend alembic upgrade head
```

## Security Checklist

### API Keys
- [ ] Store in environment variables
- [ ] Never commit to version control
- [ ] Use separate keys for development/production
- [ ] Implement key rotation strategy

### Application Security
- [ ] Input validation on all endpoints
- [ ] SQL injection prevention via ORM
- [ ] Rate limiting on API endpoints
- [ ] HTTPS/WSS for all communications
- [ ] Secure session management

### Trading Safety
- [ ] Paper trading as default mode
- [ ] Position limits and risk controls
- [ ] Order validation before execution
- [ ] Audit logging for all trades
- [ ] Emergency stop functionality

## Performance Targets

### Response Times
- API endpoints: < 100ms
- Chart updates: < 50ms
- Strategy execution: < 10ms
- Backtest completion: < 30 seconds (1 year data)

### Scalability
- Market data ingestion: 1000+ symbols
- Concurrent strategies: 10+ running
- Historical data: 5+ years storage
- Memory usage: < 2GB total

## Troubleshooting

### Common Issues
1. **API Rate Limits**: Implement exponential backoff
2. **WebSocket Disconnections**: Auto-reconnect with fallback
3. **Database Locks**: Use connection pooling
4. **Memory Issues**: Implement data pagination
5. **Chart Performance**: Use data decimation for large datasets

### Monitoring
- API response times and error rates
- Database query performance
- Memory and CPU usage
- WebSocket connection health
- Trading execution success rates

## Future Enhancements

### Phase 2 Features
- Machine learning integration
- Advanced options strategies
- Portfolio optimization
- Social trading features
- Mobile companion app

### Scalability Path
- Multi-user support
- Cloud deployment
- Microservices architecture
- High-frequency trading support
- Professional data feeds

## Regulatory Considerations

### Compliance
- Investment disclaimers required
- Risk warnings for live trading
- Data privacy compliance (GDPR)
- Financial regulations awareness
- Audit trail maintenance

### Best Practices
- Default to paper trading
- Implement position limits
- Provide educational resources
- Clear risk disclosure
- Emergency trading controls