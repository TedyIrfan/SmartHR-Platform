from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


class EmployeeCreate(BaseModel):
    email: str
    password: str
    full_name: str
    nip: str
    role: str = "Employee"
    department: str = ""
    position: str = ""
    join_date: str
    phone: str = ""
    address: str = ""


class EmployeeUpdate(BaseModel):
    full_name: Optional[str] = None
    department: Optional[str] = None
    position: Optional[str] = None
    status: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    photo_url: Optional[str] = None
    contract_url: Optional[str] = None


class EmployeeResponse(BaseModel):
    id: str
    user_id: str
    email: str
    nip: str
    full_name: str
    role: str
    department: str
    position: str
    join_date: str
    status: str
    phone: str
    address: str
    emergency_contact: str
    emergency_phone: str
    photo_url: str
    contract_url: str
    contract_type: str = "tetap"
    contract_end: str = ""
    base_salary: float = 0
    fixed_allowance: float = 0
    salary_status: str = ""
    salary_id: str = ""
    is_active: bool
    created_at: str

    @staticmethod
    def from_employee(emp, user, salary=None) -> dict:
        return {
            "id": emp.id,
            "user_id": emp.user_id,
            "email": user.email,
            "nip": emp.nip,
            "full_name": emp.full_name,
            "role": user.role,
            "department": getattr(emp, "department", "") or "",
            "position": getattr(emp, "position", "") or "",
            "join_date": str(emp.join_date),
            "status": emp.status,
            "phone": getattr(emp, "phone", "") or "",
            "address": getattr(emp, "address", "") or "",
            "emergency_contact": getattr(emp, "emergency_contact", "") or "",
            "emergency_phone": getattr(emp, "emergency_phone", "") or "",
            "photo_url": getattr(emp, "photo_url", "") or "",
            "contract_url": getattr(emp, "contract_url", "") or "",
            "contract_type": getattr(emp, "contract_type", "") or "tetap",
            "contract_end": str(emp.contract_end) if getattr(emp, "contract_end", None) else "",
            "base_salary": salary.base_salary if salary else 0,
            "fixed_allowance": salary.fixed_allowance if salary else 0,
            "salary_status": salary.status if salary else "",
            "salary_id": salary.id if salary else "",
            "is_active": user.is_active,
            "created_at": str(emp.created_at),
        }


class EmployeeFilter(BaseModel):
    department: Optional[str] = None
    status: Optional[str] = None
    search: Optional[str] = None
    page: int = 1
    limit: int = 20
