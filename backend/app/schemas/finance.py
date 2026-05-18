from pydantic import BaseModel
from typing import Optional


class TransactionCreate(BaseModel):
    type: str  # "income" atau "expense"
    category: str
    amount: float
    description: str = ""
    transaction_date: str  # "YYYY-MM-DD"


class TransactionUpdate(BaseModel):
    type: Optional[str] = None
    category: Optional[str] = None
    amount: Optional[float] = None
    description: Optional[str] = None
    transaction_date: Optional[str] = None


class TransactionResponse(BaseModel):
    id: str
    type: str
    category: str
    amount: float
    description: str
    transaction_date: str
    created_at: str
    updated_at: str

    @staticmethod
    def from_transaction(tx) -> dict:
        return {
            "id": tx.id,
            "type": tx.type,
            "category": tx.category,
            "amount": tx.amount,
            "description": getattr(tx, "description", "") or "",
            "transaction_date": tx.transaction_date,
            "created_at": str(tx.created_at),
            "updated_at": str(tx.updated_at),
        }


class FinanceSummaryResponse(BaseModel):
    period: str
    total_income: float
    total_expense: float
    total_payroll: float
    balance: float
    transaction_count: int
    payroll_count: int
