from pydantic import BaseModel
from typing import Optional


class PurchaseCreate(BaseModel):
    title: str
    amount: float
    description: str
    urgency: str = "medium"
    category: str = "other"


class PurchaseUpdate(BaseModel):
    status: str  # approved, rejected, revised, paid
    finance_notes: str = ""


class PurchaseResponse(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    department: str
    title: str
    amount: float
    description: str
    urgency: str
    category: str
    attachment: str
    status: str
    finance_notes: str
    reviewed_at: Optional[str] = None
    paid_at: Optional[str] = None
    created_at: str
    updated_at: str

    @staticmethod
    def from_request(pr, employee) -> dict:
        return {
            "id": pr.id,
            "employee_id": pr.employee_id,
            "employee_name": employee.full_name,
            "department": employee.department,
            "title": pr.title,
            "amount": pr.amount,
            "description": pr.description,
            "urgency": pr.urgency,
            "category": pr.category,
            "attachment": getattr(pr, "attachment", "") or "",
            "status": pr.status,
            "finance_notes": getattr(pr, "finance_notes", "") or "",
            "reviewed_at": str(pr.reviewed_at) if pr.reviewed_at else None,
            "paid_at": str(pr.paid_at) if pr.paid_at else None,
            "created_at": str(pr.created_at),
            "updated_at": str(pr.updated_at),
        }
