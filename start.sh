#!/bin/bash

echo "🚀 Starting Jware Trader 7 - Automated Trading System"
echo "=================================================="

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if Docker Compose is available
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose and try again."
    exit 1
fi

echo "✅ Docker is running"

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "⚠️  Please update the API keys in .env file before running the application"
else
    echo "✅ .env file exists"
fi

echo ""
echo "🔧 Building and starting services..."
echo "This may take a few minutes on first run..."

# Stop any existing containers
docker-compose down

# Build and start services
docker-compose up -d --build

echo ""
echo "⏳ Waiting for services to start..."
sleep 10

# Check service status
echo ""
echo "📊 Service Status:"
echo "=================="

# Check TimescaleDB
if docker-compose exec -T timescaledb pg_isready -U trading_user > /dev/null 2>&1; then
    echo "✅ TimescaleDB: Running"
else
    echo "❌ TimescaleDB: Not ready"
fi

# Check Redis
if docker-compose exec -T redis redis-cli ping > /dev/null 2>&1; then
    echo "✅ Redis: Running"
else
    echo "❌ Redis: Not ready"
fi

# Check Backend
if curl -f http://localhost:8000/health > /dev/null 2>&1; then
    echo "✅ Backend API: Running"
else
    echo "⏳ Backend API: Starting up..."
fi

# Check Frontend
if curl -f http://localhost:3000 > /dev/null 2>&1; then
    echo "✅ Frontend: Running"
else
    echo "⏳ Frontend: Starting up..."
fi

echo ""
echo "🎉 Jware Trader 7 is starting up!"
echo "=================================="
echo ""
echo "📱 Frontend:     http://localhost:3000"
echo "🔗 Backend API:  http://localhost:8000"
echo "📖 API Docs:     http://localhost:8000/docs"
echo ""
echo "📋 Useful Commands:"
echo "==================="
echo "View logs:           docker-compose logs -f"
echo "Stop services:       docker-compose down"
echo "Restart services:    docker-compose restart"
echo "Backend shell:       docker-compose exec backend bash"
echo "Frontend shell:      docker-compose exec frontend sh"
echo "Database access:     docker-compose exec timescaledb psql -U trading_user -d trading_db"
echo ""
echo "⚠️  Note: Services may take a few more minutes to fully initialize"
echo "   Check logs with: docker-compose logs -f"