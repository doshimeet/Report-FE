"""The only module that reads the environment."""
import os
from typing import Literal

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # No defaults: a setting that is missing or misspelled stops the app at start.
    auth_mode: Literal["dev", "entra"]
    cors_origins: list[str]
    database_url: str
    # A Service Bus connection string, "local", "vercel", or "memory" for tests.
    queue_connection: str
    # Where exports go: "database", a Blob Storage connection string or folder:<path>.
    files_connection: str
    # The three below may be empty. Without an address no model is called and the template writes.
    model_url: str
    # May be empty too. Without it Data360 answers from saved replies only.
    data360_url: str
    model_name: str
    model_key: str


def load() -> Settings:
    # APP_ENV picks the file: .env.local on a laptop, .env.azure in Azure. An environment variable wins over the file.
    env_file = f".env.{os.getenv('APP_ENV', 'local')}"
    files = (".env.example", env_file) if os.getenv("ATLAS_LOCAL_STACK") == "1" else env_file
    config = Settings(_env_file=files)
    if os.getenv("VERCEL") == "1" and config.auth_mode == "dev":
        raise RuntimeError("The local development identity is unavailable on Vercel.")
    return config


settings = load()
