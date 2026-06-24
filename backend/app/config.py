from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    PROJECT_NAME: str = "AU Smart GPA & OGPA Calculator"
    SECRET_KEY: str = "supersecretkeyforannamalaiuniversitygpacalculator"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 1 day
    
    # DB URL default to SQLite for easy local setup, overwrite with Postgres in Docker
    DATABASE_URL: str = "sqlite:///./au_gpa_calculator.db"
    
    CORS_ORIGINS: List[str] = ["*"]
    
    class Config:
        env_file = ".env"

settings = Settings()
