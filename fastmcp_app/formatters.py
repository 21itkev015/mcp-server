from datetime import datetime


def safe_number(value, fallback=0):
    return fallback if value is None else value


def as_date_text(value) -> str:
    if not value:
        return "n/a"
    if isinstance(value, datetime):
        return value.isoformat()
    try:
        return datetime.fromisoformat(str(value)).isoformat()
    except ValueError:
        return str(value)


def join_brand(value) -> str:
    if isinstance(value, list):
        return ", ".join(str(v) for v in value)
    return str(value or "n/a")
