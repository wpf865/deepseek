import os


class Settings:
    APP_NAME = "AI Chat Assistant"
    DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./dev.db")
    JWT_SECRET = os.getenv("JWT_SECRET", "dev-secret-key-change-in-production")
    JWT_ALGORITHM = "HS256"
    JWT_EXPIRE_DAYS = 7
    DEEPSEEK_BASE_URL = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
    CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",")]


settings = Settings()