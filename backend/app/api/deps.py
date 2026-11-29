"""
FastAPI Dependencies & Security Controls
- Client API key verification
- IP-based sliding window rate limiter (with slowapi integration or clean in-memory fallback)
"""

from __future__ import annotations

import hmac
import time
import logging
from collections import defaultdict
from typing import Optional, Dict, List
from fastapi import Request, HTTPException, Header, status

from app.config import settings

logger = logging.getLogger("renalscan.security")


# ---------------------------------------------------------------------------
# Rate Limiting
# ---------------------------------------------------------------------------
try:
    from slowapi import Limiter
    from slowapi.util import get_remote_address
    limiter = Limiter(key_func=get_remote_address, default_limits=[f"{settings.RATE_LIMIT_PER_MINUTE}/minute"])
    HAS_SLOWAPI = True
except ImportError:
    limiter = None
    HAS_SLOWAPI = False


class InMemoryRateLimiter:
    """Fallback rate limiter when slowapi is not installed."""
    def __init__(self, requests_per_minute: int = 30):
        self.rpm = requests_per_minute
        self.history: Dict[str, List[float]] = defaultdict(list)

    def check(self, client_ip: str) -> None:
        now = time.time()
        window_start = now - 60.0
        # Prune old timestamps
        timestamps = [t for t in self.history[client_ip] if t > window_start]
        if len(timestamps) >= self.rpm:
            logger.warning("Rate limit exceeded for client IP %s", client_ip)
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Rate limit exceeded. Maximum {self.rpm} requests per minute allowed."
            )
        timestamps.append(now)
        self.history[client_ip] = timestamps


in_memory_limiter = InMemoryRateLimiter(settings.RATE_LIMIT_PER_MINUTE)


async def check_rate_limit(request: Request) -> None:
    """Dependency checking rate limit for the requesting IP."""
    client_ip = request.client.host if request.client else "unknown"
    if not HAS_SLOWAPI:
        in_memory_limiter.check(client_ip)


# ---------------------------------------------------------------------------
# API Key Verification
# ---------------------------------------------------------------------------
def verify_api_key(
    x_api_key: Optional[str] = Header(None, alias="x-api-key")
) -> None:
    """
    Enforces x-api-key when REQUIRE_CLIENT_API_KEY is enabled.
    Uses hmac.compare_digest for constant-time comparison.
    """
    if not settings.REQUIRE_CLIENT_API_KEY:
        return

    if not x_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing x-api-key header.",
            headers={"WWW-Authenticate": "ApiKey"},
        )

    expected = settings.MODEL_API_KEY.encode("utf-8")
    provided = x_api_key.encode("utf-8")

    if not hmac.compare_digest(provided, expected):
        logger.warning("Unauthorized request: invalid API key provided.")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key.",
            headers={"WWW-Authenticate": "ApiKey"},
        )

