from pydantic import BaseModel
from typing import Optional


class PromotionCreate(BaseModel):
    employee_id: str
    performance_review_id: str
    proposed_salary: float
    reason: str = ""
    hrd_notes: str = ""


class PromotionUpdate(BaseModel):
    status: str  # approved, adjusted, deferred, rejected
    adjusted_salary: Optional[float] = None
    finance_notes: str = ""


class PromotionResponse(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    nip: str
    department: str
    position: str
    performance_review_id: str
    current_salary: float
    proposed_salary: float
    adjusted_salary: Optional[float] = None
    reason: str
    hrd_notes: str
    status: str
    finance_notes: str
    defer_until: Optional[str] = None
    reviewed_at: Optional[str] = None
    created_at: str
    updated_at: str

    @staticmethod
    def from_request(pr, employee) -> dict:
        return {
            "id": pr.id,
            "employee_id": pr.employee_id,
            "employee_name": employee.full_name,
            "nip": employee.nip,
            "department": employee.department,
            "position": employee.position,
            "performance_review_id": pr.performance_review_id,
            "current_salary": pr.current_salary,
            "proposed_salary": pr.proposed_salary,
            "adjusted_salary": getattr(pr, "adjusted_salary", None),
            "reason": pr.reason or "",
            "hrd_notes": getattr(pr, "hrd_notes", "") or "",
            "status": pr.status,
            "finance_notes": getattr(pr, "finance_notes", "") or "",
            "defer_until": str(pr.defer_until) if getattr(pr, "defer_until", None) else None,
            "reviewed_at": str(pr.reviewed_at) if pr.reviewed_at else None,
            "created_at": str(pr.created_at),
            "updated_at": str(pr.updated_at),
        }
