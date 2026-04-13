from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.services.user_store import create_user, verify_password
from app.services.auth_token import create_token

router = APIRouter()


class AuthRequest(BaseModel):
    username: str
    password: str


@router.post("/register")
async def register(req: AuthRequest):
    username = req.username.strip()
    if not username or not req.password:
        raise HTTPException(status_code=400, detail="用户名和密码不能为空")
    if len(username) > 32 or len(req.password) > 128:
        raise HTTPException(status_code=400, detail="用户名或密码过长")
    if not create_user(username, req.password):
        raise HTTPException(status_code=400, detail="用户名已存在")
    return {"token": create_token(username), "username": username}


@router.post("/login")
async def login(req: AuthRequest):
    username = req.username.strip()
    if not verify_password(username, req.password):
        raise HTTPException(status_code=401, detail="用户名或密码错误")
    return {"token": create_token(username), "username": username}
