"""Service-to-service authentication.

The intelligence service is internal: only the Node API calls it, presenting the
shared key in the `X-Service-Key` header. Comparison is constant-time.
"""

import hmac

from fastapi import Header, HTTPException, status

from .config import get_settings


async def require_service_key(x_service_key: str | None = Header(default=None)) -> None:
    expected = get_settings().service_key
    if not x_service_key or not hmac.compare_digest(x_service_key.encode(), expected.encode()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or missing service key")
