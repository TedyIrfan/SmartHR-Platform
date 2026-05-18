from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://smarthr:smarthr_secret@localhost:5432/smarthr_db"
    JWT_SECRET: str = "super-secret-jwt-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    SUPABASE_URL: str = ""
    SUPABASE_KEY: str = ""
    SUPABASE_BUCKET: str = "smarthr-files"
    ENVIRONMENT: str = "development"
    N8N_API_KEY: str = "smarthr-n8n-dev-key-change-in-production"
    CHROMADB_HOST: str = "chromadb"
    CHROMADB_PORT: int = 8000
    LLM_API_KEY: str = ""
    LLM_API_BASE: str = "https://api.opencode.ai/v1"
    LLM_MODEL: str = "deepseek-v4-pro"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
