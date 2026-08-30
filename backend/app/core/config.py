from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve the root .env regardless of where uvicorn is launched from
_ROOT_ENV = Path(__file__).parent.parent.parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=str(_ROOT_ENV), extra="ignore")

    DATABASE_URL: str = "sqlite+aiosqlite:///./activitytracker.db"
    SECRET_KEY: str = "changeme-set-a-real-secret-in-your-env-file"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    FRONTEND_URL: str = "http://localhost:5173"
    COOKIE_SECURE: bool = False


settings = Settings()
