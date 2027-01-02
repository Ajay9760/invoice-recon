import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./recon.db")
VALID_CURRENCIES = {"INR", "USD", "EUR", "GBP"}
TOLERANCE = 0.02  # max allowed difference (in currency units) for amount comparisons


def cors_origins() -> list[str]:
    """Browser origins allowed to call the API (comma-separated CORS_ORIGINS)."""
    raw = os.getenv("CORS_ORIGINS", "http://localhost:4200")
    return [o.strip() for o in raw.split(",") if o.strip()]


def max_generate() -> int:
    """Upper bound for POST /data/generate, so a public demo cannot be asked for huge datasets."""
    return int(os.getenv("MAX_GENERATE", "200000"))


def max_upload_bytes() -> int:
    """Upper bound for each uploaded CSV (MAX_UPLOAD_MB, default 50)."""
    return int(float(os.getenv("MAX_UPLOAD_MB", "50")) * 1024 * 1024)

