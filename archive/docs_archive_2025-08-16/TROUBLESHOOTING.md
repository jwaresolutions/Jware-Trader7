# Troubleshooting Guide - Jware Trader 7

## Quick Start Issues

### 1. Docker Build Fails on TA-Lib

If you encounter errors building the backend container related to TA-Lib:

**Solution 1: Use pre-built TA-Lib image**
```bash
# Stop any running containers
docker-compose down

# Build just the database and Redis first
docker-compose up -d timescaledb redis

# Wait for database to be ready
sleep 30

# Try building backend again
docker-compose up -d --build backend
```

**Solution 2: Alternative TA-Lib installation**
If the build still fails, temporarily comment out TA-Lib in `backend/requirements.txt`:
```
# TA-Lib==0.4.28
```

### 2. Manual Startup Steps

If the automated script fails, start services manually:

```bash
# 1. Stop any existing containers
docker-compose down

# 2. Start database first
docker-compose up -d timescaledb

# 3. Wait for database to initialize (first time takes longer)
sleep 60

# 4. Start Redis
docker-compose up -d redis

# 5. Start backend (may take time to build)
docker-compose up -d backend

# 6. Start frontend
docker-compose up -d frontend
```

### 3. Check Service Status

```bash
# View all container status
docker-compose ps

# Check logs for specific service
docker-compose logs backend
docker-compose logs frontend
docker-compose logs timescaledb

# Follow logs in real-time
docker-compose logs -f
```

### 4. Database Connection Issues

**Check if TimescaleDB is ready:**
```bash
docker-compose exec timescaledb pg_isready -U trading_user
```

**Connect to database manually:**
```bash
docker-compose exec timescaledb psql -U trading_user -d trading_db
```

**Reset database if needed:**
```bash
docker-compose down
docker volume rm jware-trader7_timescale_data
docker-compose up -d timescaledb
```

### 5. Frontend Build Issues

If frontend container fails to start:

```bash
# Check Node.js version in container
docker-compose exec frontend node --version

# Manually install dependencies
docker-compose exec frontend npm install

# Clear npm cache if needed
docker-compose exec frontend npm cache clean --force
```

### 6. API Key Issues

**Verify API keys are set correctly:**
```bash
# Check environment variables in backend
docker-compose exec backend env | grep ALPACA
docker-compose exec backend env | grep POLYGON
```

**Test Alpaca API connectivity:**
```bash
docker-compose exec backend python -c "
import os
print('Alpaca Key:', os.getenv('ALPACA_API_KEY', 'Not set'))
print('Polygon Key:', os.getenv('POLYGON_API_KEY', 'Not set'))
"
```

### 7. Port Conflicts

If ports 3000, 8000, 5432, or 6379 are already in use:

**Option 1: Stop conflicting services**
```bash
# Check what's using the ports
lsof -i :3000
lsof -i :8000
lsof -i :5432
lsof -i :6379
```

**Option 2: Change ports in docker-compose.yml**
```yaml
# Example: Change frontend port from 3000 to 3001
frontend:
  ports:
    - "3001:3000"
```

### 8. Memory Issues

If containers crash due to memory:

**Check Docker memory limits:**
```bash
docker system info | grep Memory
```

**Increase Docker memory:**
- Docker Desktop: Settings > Resources > Memory (increase to 8GB+)

**Reduce memory usage:**
```bash
# Start only essential services
docker-compose up -d timescaledb redis backend
```

### 9. Complete Reset

If all else fails, complete clean reset:

```bash
# Stop and remove everything
docker-compose down -v
docker system prune -f
docker volume prune -f

# Remove all project containers
docker rm $(docker ps -aq --filter "name=jware")

# Start fresh
docker-compose up -d --build
```

### 10. Development Mode

For development with hot reloading:

```bash
# Backend development
docker-compose exec backend uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Frontend development (in separate terminal)
docker-compose exec frontend npm start
```

## Service URLs

Once running, access:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs
- **TimescaleDB**: localhost:5432 (user: trading_user, db: trading_db)
- **Redis**: localhost:6379

## Health Checks

```bash
# Test backend health
curl http://localhost:8000/health

# Test frontend
curl http://localhost:3000

# Test database
docker-compose exec timescaledb pg_isready -U trading_user

# Test Redis
docker-compose exec redis redis-cli ping
```

## Common Error Messages

### "libta-lib-dev: Unable to locate package"
- This is fixed in the updated Dockerfile that builds TA-Lib from source

### "ModuleNotFoundError: No module named 'app'"
- Backend container hasn't finished installing dependencies
- Wait longer or check logs: `docker-compose logs backend`

### "Connection refused" on port 8000
- Backend isn't ready yet
- Check backend logs for errors
- Ensure no other service is using port 8000

### Frontend shows "Cannot GET /"
- Frontend build failed or is still building
- Check frontend logs: `docker-compose logs frontend`
- Ensure Node.js dependencies installed properly

## Need Help?

If you continue having issues:

1. **Check logs:** `docker-compose logs -f`
2. **Verify Docker resources:** Ensure 8GB+ RAM allocated
3. **Check ports:** Make sure 3000, 8000, 5432, 6379 are free
4. **Review environment:** Ensure .env file has correct API keys
5. **Manual build:** Try building each service individually

The system is designed to be robust, but the first run may take 10-15 minutes depending on your system and internet connection.