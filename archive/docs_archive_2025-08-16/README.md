# Jware-Trader7 - Automated Stock Trading System

A comprehensive automated stock trading application built with React PWA frontend and Python FastAPI backend, featuring strategy building, backtesting, and live trading capabilities.

## Features

- 📈 **Real-time Charting** with technical indicators
- 🤖 **Strategy Builder** with visual interface and custom scripting
- 📊 **Backtesting Engine** with comprehensive performance analytics
- 💰 **Multi-Asset Trading** (stocks, options, crypto)
- 🔗 **API Integrations** with Alpaca and Polygon.io
- 📰 **Analyst Data** aggregation and sentiment analysis
- 🏗️ **Modular Architecture** for easy data source replacement
- 📱 **Progressive Web App** with offline capabilities

## Tech Stack

### Frontend
- **React 18** with TypeScript
- **Material-UI** for components
- **Redux Toolkit** for state management
- **TradingView Charts** for financial data visualization
- **Progressive Web App** capabilities

### Backend
- **Python FastAPI** with async support
- **TimescaleDB** for time-series data
- **Redis** for caching and real-time data
- **SQLAlchemy** with async ORM
- **WebSocket** for real-time updates

### Infrastructure
- **Docker & Docker Compose** for containerization
- **NGINX** for reverse proxy (production)
- **Alembic** for database migrations

## Quick Start

### Prerequisites
- Docker and Docker Compose
- Git
- 16GB+ RAM recommended
- 100GB+ storage for market data

### 1. Clone the Repository
```bash
git clone <repository-url>
cd jware-trader7
```

### 2. Environment Setup
```bash
# Copy environment template
cp .env.example .env

# Edit .env with your API keys (already configured with your keys)
# ALPACA_API_KEY=PKK35JOZB8BM4XCE56H9
# ALPACA_SECRET_KEY=QDWmuVSkp7w8EJEmP3i7bxKfxIYP6CkQ0wuj5or8
# POLYGON_API_KEY=HxLdH_f6aO8Yp2pHgFA9AZSQIlN6cEnH
```

### 3. Start the Application
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f
```

### 4. Access the Application
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs

### 5. Initialize Database (First Run)
```bash
# The database will be automatically initialized with sample data
# Check logs to ensure successful startup:
docker-compose logs backend
```

## Development

### Backend Development
```bash
# Enter backend container
docker-compose exec backend bash

# Run tests
pytest

# Create database migration
alembic revision --autogenerate -m "description"

# Apply migrations
alembic upgrade head

# Access Python shell with app context
python -c "from app.main import app; import asyncio"
```

### Frontend Development
```bash
# Enter frontend container
docker-compose exec frontend sh

# Install new dependencies
npm install <package-name>

# Run tests
npm test

# Build for production
npm run build
```

### Database Access
```bash
# Connect to TimescaleDB
docker-compose exec timescaledb psql -U trading_user -d trading_db

# Common queries
SELECT * FROM latest_prices LIMIT 10;
SELECT * FROM strategies WHERE is_active = true;
SELECT * FROM strategy_performance;
```

### Redis Access
```bash
# Connect to Redis
docker-compose exec redis redis-cli

# Check cached data
KEYS market:*
GET market:latest:AAPL
```

## Project Structure

```
jware-trader7/
├── backend/                 # Python FastAPI backend
│   ├── app/
│   │   ├── api/            # API routes
│   │   ├── core/           # Core configuration
│   │   ├── models/         # Database models
│   │   ├── services/       # Business services
│   │   └── providers/      # Data providers
│   ├── alembic/            # Database migrations
│   ├── tests/              # Backend tests
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/               # React PWA frontend
│   ├── src/
│   │   ├── components/     # UI components
│   │   ├── pages/          # Page components
│   │   ├── services/       # API services
│   │   ├── store/          # Redux store
│   │   └── utils/          # Utilities
│   ├── public/             # PWA assets
│   ├── Dockerfile
│   └── package.json
├── database/               # Database setup
│   └── init/               # Initialization scripts
├── docs/                   # Documentation
├── docker-compose.yml      # Docker services
└── README.md
```

## API Endpoints

### Market Data
- `GET /api/v1/market-data/{symbol}` - Get market data for symbol
- `GET /api/v1/market-data/{symbol}/latest` - Get latest price
- `WebSocket /ws/{client_id}` - Real-time data stream

### Strategies
- `GET /api/v1/strategies` - List all strategies
- `POST /api/v1/strategies` - Create new strategy
- `PUT /api/v1/strategies/{id}` - Update strategy
- `POST /api/v1/strategies/{id}/backtest` - Run backtest

### Trading
- `POST /api/v1/orders` - Place order
- `GET /api/v1/positions` - Get positions
- `GET /api/v1/portfolio` - Get portfolio status

## Strategy Development

### Basic Strategy Example
```python
# Simple Moving Average Crossover
{
    "indicators": [
        {"name": "sma", "params": {"period": 10}, "alias": "sma_fast"},
        {"name": "sma", "params": {"period": 30}, "alias": "sma_slow"}
    ],
    "entry_conditions": {
        "buy": "sma_fast > sma_slow and sma_fast[-1] <= sma_slow[-1]",
        "sell": "sma_fast < sma_slow and sma_fast[-1] >= sma_slow[-1]"
    },
    "risk_management": {
        "stop_loss_percent": 2.0,
        "take_profit_percent": 4.0,
        "position_size_percent": 10.0
    }
}
```

### Available Indicators
- **Trend**: SMA, EMA, Bollinger Bands
- **Momentum**: RSI, MACD, Stochastic, Williams %R
- **Volatility**: ATR, Bollinger Bands
- **Volume**: Volume SMA, Volume indicators

## Deployment

### Production Deployment
```bash
# Use production profile
docker-compose --profile production up -d

# This includes NGINX reverse proxy
# Access via http://localhost (port 80)
```

### Environment Variables
Key environment variables for production:
- `ENVIRONMENT=production`
- `SECRET_KEY=<long-random-string>`
- `DATABASE_URL=<production-db-url>`
- `REAL_TIME_STREAMING=true`

## Security

### API Keys
- Never commit API keys to version control
- Use environment variables for all secrets
- Rotate keys regularly
- Monitor API usage and costs

### Trading Safety
- Paper trading enabled by default
- Position limits and risk controls
- Stop-loss and take-profit enforcement
- Comprehensive audit logging

## Monitoring

### Health Checks
- Backend: http://localhost:8000/health
- Database connectivity
- Redis connectivity
- API endpoints status

### Logs
```bash
# Application logs
docker-compose logs -f backend frontend

# Database logs
docker-compose logs timescaledb

# All services
docker-compose logs -f
```

## Troubleshooting

### Common Issues

1. **Database Connection Failed**
   ```bash
   docker-compose down
   docker-compose up -d timescaledb
   # Wait for database to be ready, then:
   docker-compose up -d
   ```

2. **Frontend Not Loading**
   ```bash
   docker-compose exec frontend npm install
   docker-compose restart frontend
   ```

3. **API Keys Not Working**
   - Verify keys in .env file
   - Check Alpaca account status
   - Ensure Polygon subscription is active

4. **Memory Issues**
   - Increase Docker memory limits
   - Reduce market data retention period
   - Use data pagination

### Getting Help

1. Check application logs: `docker-compose logs -f`
2. Verify all services are running: `docker-compose ps`
3. Test database connection: `docker-compose exec backend python -c "from app.core.database import db_manager; import asyncio; print(asyncio.run(db_manager.health_check()))"`
4. Test Redis connection: `docker-compose exec redis redis-cli ping`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Disclaimer

This software is for educational and research purposes only. Trading financial instruments carries risk of loss. The authors are not responsible for any financial losses incurred through the use of this software.