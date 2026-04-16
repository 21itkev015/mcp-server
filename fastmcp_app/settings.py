import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv


def _load_env() -> Path:
    base_dir = Path(__file__).resolve().parents[1]
    local_env_path = base_dir / ".env"
    backend_env_path = base_dir.parent / "ArihantShop-Website" / "backend" / ".env"

    selected = local_env_path if local_env_path.exists() else backend_env_path
    load_dotenv(selected)
    return selected


def _parse_bool(value: str | None, fallback: bool) -> bool:
    if value is None or value.strip() == "":
        return fallback
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_api_keys() -> list[str]:
    raw = os.getenv("MCP_API_KEYS") or os.getenv("MCP_API_KEY") or ""
    return [part.strip() for part in raw.split(",") if part.strip()]


@dataclass(frozen=True)
class Settings:
    env_path: Path
    mongo_uri: str
    mcp_port: int
    auth_required: bool
    api_keys: list[str]


def load_settings() -> Settings:
    env_path = _load_env()
    mongo_uri = os.getenv("MONGO_URI", "").strip()
    if not mongo_uri:
        raise RuntimeError(f"Missing MONGO_URI. Expected it in {env_path}")

    auth_required = _parse_bool(
        os.getenv("MCP_AUTH_REQUIRED"),
        os.getenv("NODE_ENV", "").strip().lower() == "production",
    )
    api_keys = _parse_api_keys()
    if auth_required and not api_keys:
        raise RuntimeError(
            "MCP auth is enabled, but no API key is configured. "
            "Set MCP_API_KEYS or MCP_API_KEY."
        )

    port_value = (os.getenv("MCP_PORT") or os.getenv("PORT") or "3000").strip()

    return Settings(
        env_path=env_path,
        mongo_uri=mongo_uri,
        mcp_port=int(port_value),
        auth_required=auth_required,
        api_keys=api_keys,
    )
