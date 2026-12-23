import os


class Settings:
    APP_NAME = "AI Chat Assistant"
    DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./dev.db")
    JWT_SECRET = os.getenv("JWT_SECRET", "dev-secret-key-change-in-production")
    JWT_ALGORITHM = "HS256"
    JWT_EXPIRE_DAYS = 7

    LLM_BASE_URL = os.getenv("LLM_BASE_URL", "https://open.bigmodel.cn/api/paas/v4").rstrip("/")
    LLM_API_KEY = os.getenv("LLM_API_KEY", "cd853d329810414d9f45acf34f5a2d35.3MdNWnFgB6I8Pxxn")
    LLM_MODELS = os.getenv(
        "LLM_AVAILABLE_MODELS",
        "glm-4.6,glm-4-plus,glm-4-flash,glm-4-air",
    ).split(",")
    REASONER_MODEL = os.getenv("REASONER_MODEL", "glm-4.6")

    CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",")]


settings = Settings()