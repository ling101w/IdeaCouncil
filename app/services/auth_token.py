import os
from datetime import datetime, timezone, timedelta

import jwt
from dotenv import load_dotenv

load_dotenv()

_SECRET = os.getenv("JWT_SECRET", "idea-council-default-secret-change-me")
_ALGO = "HS256"
_EXPIRE_DAYS = 30


def create_token(username: str) -> str:
    payload = {
        "sub": username,
        "exp": datetime.now(timezone.utc) + timedelta(days=_EXPIRE_DAYS),
    }
    return jwt.encode(payload, _SECRET, algorithm=_ALGO)


def verify_token(token: str) -> str | None:
    """Returns username if token valid, None otherwise."""
    try:
        payload = jwt.decode(token, _SECRET, algorithms=[_ALGO])
        return payload.get("sub")
    except Exception:
        return None
