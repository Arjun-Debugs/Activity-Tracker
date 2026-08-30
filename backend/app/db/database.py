from urllib.parse import urlsplit, urlunsplit, parse_qs, urlencode
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase
from app.core.config import settings


def _build_engine(database_url: str, **engine_kwargs):
    """Normalize libpq-style query params (sslmode, channel_binding) that managed
    Postgres providers (Neon, Supabase, RDS, ...) hand out but asyncpg doesn't
    accept directly - translate them into asyncpg connect_args instead."""
    parts = urlsplit(database_url)
    query = parse_qs(parts.query)
    sslmode = query.pop("sslmode", [None])[0]
    query.pop("channel_binding", None)
    clean_url = urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query, doseq=True), parts.fragment))

    connect_args = {}
    if sslmode and "asyncpg" in parts.scheme:
        connect_args["ssl"] = sslmode

    engine_kwargs.setdefault("echo", False)
    engine_kwargs.setdefault("pool_pre_ping", True)
    return create_async_engine(clean_url, connect_args=connect_args, **engine_kwargs)


engine = _build_engine(settings.DATABASE_URL)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
