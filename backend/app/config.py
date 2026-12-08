from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    app_name: str = "Ordergo API"
    db_host: str = "localhost"
    db_port: int = 3306
    db_name: str = "ordergo_db"
    db_user: str = "ordergo_user"
    db_password: str = ""
    frontend_url: str = "http://localhost:5500"

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


settings = Settings()
