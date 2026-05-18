from fastapi import Request, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import Optional
from app.database import prisma
from app.utils.security import decode_token
from app.config import settings

security = HTTPBearer(auto_error=False)


async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> dict:
    api_key = request.headers.get("X-API-Key")
    if api_key and settings.N8N_API_KEY and api_key == settings.N8N_API_KEY:
        return {"id": "service", "email": "n8n@smarthr.internal", "role": "Admin", "is_active": True}

    if not credentials:
        raise HTTPException(status_code=401, detail="Token tidak ditemukan")

    token = credentials.credentials
    payload = decode_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Token tidak valid atau kadaluarsa")

    if payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Token bukan access token")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Token tidak memiliki sub")

    user = await prisma.user.find_unique(where={"id": user_id})
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Akun tidak ditemukan atau dinonaktifkan")

    return {"id": user.id, "email": user.email, "role": user.role, "is_active": user.is_active}


def require_role(*allowed_roles: str):
    async def role_checker(current_user: dict = Depends(get_current_user)):
        if current_user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail=f"Akses ditolak. Role yang diizinkan: {', '.join(allowed_roles)}"
            )
        return current_user

    return role_checker
