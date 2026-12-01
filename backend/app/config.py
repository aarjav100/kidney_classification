from pydantic_settings import BaseSettings
from pydantic import Field
from typing import List
import os
from pathlib import Path

# Base paths
BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent
ENV_FILE = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    # Application Info
    APP_NAME: str = "RenalScan CT Analysis API"
    APP_VERSION: str = "2.0.0"
    DEBUG: bool = False
    PORT: int = 8000

    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "https://kidneyclassification-gamma.vercel.app",
    ]

    # File Upload Limits
    MAX_UPLOAD_SIZE_BYTES: int = 10 * 1024 * 1024  # 10 MB

    # Rate Limiting
    RATE_LIMIT_PER_MINUTE: int = 30

    # Client API Key Authentication (Optional for frontend; protects against unauthorized scraping)
    REQUIRE_CLIENT_API_KEY: bool = False
    MODEL_API_KEY: str = Field(default="", description="Secret key expected from frontend in x-api-key header")
    MODEL_PATH: str = Field(default="", description="Path to active Keras classifier model file")

    # LLM Provider Configuration
    # Supported: "openai" (OpenAI, OpenRouter, vLLM, Ollama), "anthropic", "custom", "mock"
    LLM_PROVIDER: str = "openai"
    LLM_API_KEY: str = ""
    LLM_API_URL: str = "https://api.openai.com/v1/chat/completions"
    LLM_MODEL_NAME: str = "gpt-4o"
    LLM_AUTH_HEADER_TYPE: str = "Bearer"  # "Bearer" or "x-api-key"
    LLM_TIMEOUT_SECONDS: float = 60.0
    LLM_MAX_RETRIES: int = 3

    # Medical Disclaimer included in every response
    MEDICAL_DISCLAIMER: str = (
        "This AI analysis is provided for educational and clinical research support only. "
        "It does not constitute a diagnostic radiologist review or clinical medical advice. "
        "All findings must be independently correlated by a qualified healthcare professional "
        "against the complete DICOM series and patient clinical history."
    )

    class Config:
        env_file = str(ENV_FILE) if ENV_FILE.exists() else ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


# Singleton instance
settings = Settings()

