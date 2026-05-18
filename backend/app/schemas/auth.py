from typing import Optional
from pydantic import BaseModel, EmailStr
from app.database import prisma


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str = ""
    nip: str = ""
    role: str = "Employee"
    department: str = ""
    position: str = ""
    join_date: str = ""
    phone: str = ""
    address: str = ""
    contract_type: str = "tetap"
    base_salary: Optional[float] = None
    fixed_allowance: Optional[float] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: dict


class UserResponse(BaseModel):
    id: str
    email: str
    role: str
    is_active: bool
    created_at: str

    @staticmethod
    def from_user(user) -> dict:
        if isinstance(user, dict):
            return {
                "id": user["id"],
                "email": user["email"],
                "role": user["role"],
                "is_active": user["is_active"],
                "created_at": str(user.get("created_at", "")),
            }
        return {
            "id": user.id,
            "email": user.email,
            "role": user.role,
            "is_active": user.is_active,
            "created_at": str(user.created_at),
        }
