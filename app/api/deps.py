from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.services.auth_token import verify_token

_security = HTTPBearer(auto_error=False)


def get_optional_user(
    creds: HTTPAuthorizationCredentials = Depends(_security),
) -> str | None:
    if not creds:
        return None
    return verify_token(creds.credentials)


def require_user(
    creds: HTTPAuthorizationCredentials = Depends(_security),
) -> str:
    if not creds:
        raise HTTPException(status_code=401, detail="请先登录")
    user = verify_token(creds.credentials)
    if not user:
        raise HTTPException(status_code=401, detail="登录已过期，请重新登录")
    return user
