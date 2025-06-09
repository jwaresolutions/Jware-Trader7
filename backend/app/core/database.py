"""
Database configuration and session management for PostgreSQL/TimescaleDB.
"""

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base
from sqlalchemy.pool import NullPool
import structlog

from app.core.config import settings

logger = structlog.get_logger()

# Create async engine
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.ENVIRONMENT == "development",
    poolclass=NullPool,  # Use NullPool for development to avoid connection issues
    pool_pre_ping=True,
    pool_recycle=3600,  # Recycle connections every hour
)

# Create async session factory
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)

# Create declarative base
Base = declarative_base()


async def init_db() -> None:
    """Initialize database connection and create tables if needed."""
    try:
        # Test connection
        async with engine.begin() as conn:
            # Import all models to ensure they are registered
            from app.models import (
                market_data,
                strategies, 
                trades,
                backtest_results,
                indicators,
                analyst_data,
                sentiment_data,
                user_sessions
            )
            
            # Create tables (in development only - use Alembic in production)
            if settings.ENVIRONMENT == "development":
                await conn.run_sync(Base.metadata.create_all)
                logger.info("Database tables created/verified")
            
        logger.info("Database connection established")
        
    except Exception as e:
        logger.error(f"Failed to initialize database: {e}")
        raise


async def close_db() -> None:
    """Close database connections."""
    try:
        await engine.dispose()
        logger.info("Database connections closed")
    except Exception as e:
        logger.error(f"Error closing database connections: {e}")


async def get_db() -> AsyncSession:
    """Dependency to get database session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception as e:
            await session.rollback()
            logger.error(f"Database session error: {e}")
            raise
        finally:
            await session.close()


class DatabaseManager:
    """Database manager for handling common database operations."""
    
    def __init__(self):
        self.engine = engine
        self.session_factory = AsyncSessionLocal
    
    async def execute_query(self, query: str, params: dict = None):
        """Execute a raw SQL query."""
        async with self.session_factory() as session:
            try:
                result = await session.execute(query, params or {})
                await session.commit()
                return result
            except Exception as e:
                await session.rollback()
                logger.error(f"Query execution failed: {e}")
                raise
    
    async def fetch_one(self, query: str, params: dict = None):
        """Fetch a single row from a query."""
        async with self.session_factory() as session:
            try:
                result = await session.execute(query, params or {})
                return result.fetchone()
            except Exception as e:
                logger.error(f"Fetch one failed: {e}")
                raise
    
    async def fetch_all(self, query: str, params: dict = None):
        """Fetch all rows from a query."""
        async with self.session_factory() as session:
            try:
                result = await session.execute(query, params or {})
                return result.fetchall()
            except Exception as e:
                logger.error(f"Fetch all failed: {e}")
                raise
    
    async def health_check(self) -> bool:
        """Check if database is healthy."""
        try:
            async with self.session_factory() as session:
                await session.execute("SELECT 1")
                return True
        except Exception as e:
            logger.error(f"Database health check failed: {e}")
            return False


# Global database manager instance
db_manager = DatabaseManager()