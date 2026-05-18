from fastapi import APIRouter, HTTPException, Depends, Query
from typing import Optional
from pydantic import BaseModel
from app.database import prisma
from app.middleware.auth import require_role
from datetime import datetime as dt

router = APIRouter()


@router.get("/reimbursements")
async def list_reimbursements(
    status: Optional[str] = Query("approved"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    where = {"type": "reimbursement"}
    if status:
        where["status"] = status

    skip = (page - 1) * limit
    items = await prisma.leaverequest.find_many(
        where=where,
        skip=skip,
        take=limit,
        order={"created_at": "desc"},
        include={"employee": True},
    )
    total = await prisma.leaverequest.count(where=where)

    return {
        "data": [
            {
                "id": i.id,
                "employee_name": i.employee.full_name if i.employee else "-",
                "department": i.employee.department if i.employee else "-",
                "reason": i.reason,
                "amount": i.amount,
                "attachment": i.attachment,
                "status": i.status,
                "notes": i.notes,
                "created_at": str(i.created_at),
            }
            for i in items
        ],
        "page": page,
        "limit": limit,
        "total": total,
    }


@router.post("/reimbursement/{leave_id}/pay")
async def pay_reimbursement(
    leave_id: str,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    leave = await prisma.leaverequest.find_unique(where={"id": leave_id})
    if not leave:
        raise HTTPException(status_code=404, detail="Pengajuan tidak ditemukan")
    if leave.type != "reimbursement":
        raise HTTPException(status_code=400, detail="Bukan pengajuan reimbursement")
    if leave.status != "approved":
        raise HTTPException(status_code=400, detail=f"Hanya status 'approved' yang bisa dibayar. Status saat ini: {leave.status}")

    await prisma.leaverequest.update(
        where={"id": leave_id},
        data={
            "status": "paid",
            "paid_by": current_user["id"],
            "paid_at": dt.now(),
        },
    )

    await prisma.financetransaction.create(
        data={
            "type": "expense",
            "category": "Reimbursement",
            "amount": leave.amount,
            "description": f"Reimbursement: {leave.reason}",
            "transaction_date": dt.now().strftime("%Y-%m-%d"),
        }
    )

    return {"message": f"Reimbursement Rp {leave.amount:,.0f} telah dibayar", "status": "paid"}


@router.get("/budgets")
async def list_budgets(
    period: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    where = {}
    if period:
        where["period"] = period
    if department:
        where["department"] = department

    budgets = await prisma.departmentbudget.find_many(where=where, order={"period": "desc"})

    return {
        "data": [
            {
                "id": b.id,
                "department": b.department,
                "period": b.period,
                "budget": b.budget,
                "notes": b.notes,
                "created_at": str(b.created_at),
            }
            for b in budgets
        ]
    }


class BudgetCreate(BaseModel):
    department: str
    period: str
    budget: float
    notes: str = ""


@router.post("/budgets")
async def create_or_update_budget(
    body: BudgetCreate,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    existing = await prisma.departmentbudget.find_first(
        where={"department": body.department, "period": body.period}
    )

    if existing:
        b = await prisma.departmentbudget.update(
            where={"id": existing.id},
            data={"budget": body.budget, "notes": body.notes},
        )
        return {"message": "Budget diperbarui", "id": b.id, "department": b.department, "period": b.period, "budget": b.budget}

    b = await prisma.departmentbudget.create(
        data={
            "department": body.department,
            "period": body.period,
            "budget": body.budget,
            "notes": body.notes,
            "created_by": current_user["id"],
        }
    )
    return {"message": "Budget dibuat", "id": b.id, "department": b.department, "period": b.period, "budget": b.budget}


@router.delete("/budgets/{budget_id}")
async def delete_budget(
    budget_id: str,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    existing = await prisma.departmentbudget.find_unique(where={"id": budget_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Budget tidak ditemukan")
    await prisma.departmentbudget.delete(where={"id": budget_id})
    return {"message": "Budget dihapus"}


@router.get("/budgets/summary")
async def budget_summary(
    period: Optional[str] = Query(None),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    if not period:
        period = dt.now().strftime("%Y-%m")

    budgets = await prisma.departmentbudget.find_many(where={"period": period})

    # Get spending from payroll
    payrolls = await prisma.payroll.find_many(
        where={"period": period, "status": {"in": ["final", "paid"]}},
        include={"employee": True},
    )

    dept_spending: dict[str, float] = {}
    for p in payrolls:
        dept = p.employee.department if p.employee else "-"
        dept_spending[dept] = dept_spending.get(dept, 0) + p.nett_salary

    # Get spending from transactions (non-payroll expenses)
    transactions = await prisma.financetransaction.find_many(
        where={"transaction_date": {"startsWith": period}, "type": "expense"},
    )

    # Map transaction categories to departments (simple heuristic)
    for t in transactions:
        if t.category == "Penggajian":
            continue
        dept = t.category if t.category in [b.department for b in budgets] else "Lainnya"
        dept_spending[dept] = dept_spending.get(dept, 0) + t.amount

    result = []
    for b in budgets:
        spent = round(dept_spending.get(b.department, 0), 2)
        remaining = round(b.budget - spent, 2)
        result.append({
            "id": b.id,
            "department": b.department,
            "period": b.period,
            "budget": b.budget,
            "spent": spent,
            "remaining": remaining,
            "percentage": round((spent / b.budget * 100) if b.budget > 0 else 0, 1),
            "status": "over" if remaining < 0 else "ok",
            "notes": b.notes,
        })

    return {"period": period, "data": result}


@router.get("/budgets/check")
async def check_budget_limits(
    period: str = Query(..., description="YYYY-MM"),
    threshold_pct: int = Query(80, ge=1, le=100),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    """Check budgets near or over limit. Send notifications if > threshold%"""
    budgets = await prisma.departmentbudget.find_many(where={"period": period})
    expenses = await prisma.financetransaction.find_many(
        where={"transaction_date": {"startsWith": period}, "type": "expense"},
    )

    dept_spending: dict = {}
    for t in expenses:
        dept_spending[t.category] = dept_spending.get(t.category, 0) + t.amount

    warnings = []
    from app.routes.notification import create_notification

    for b in budgets:
        spent = dept_spending.get(b.department, 0)
        pct = round((spent / b.budget * 100) if b.budget > 0 else 0, 1)

        if pct >= threshold_pct:
            warnings.append({
                "department": b.department,
                "budget": b.budget,
                "spent": spent,
                "percentage": pct,
                "remaining": round(b.budget - spent, 2),
            })

            # Notify HRD users
            hrd_users = await prisma.user.find_many(where={"role": "HRD", "is_active": True})
            for h in hrd_users:
                await create_notification(
                    user_id=h.id,
                    title=f"Anggaran Hampir Habis: {b.department}",
                    message=f"Budget {b.department} sudah terpakai {pct}% (Rp{spent:,.0f} dari Rp{b.budget:,.0f}). Sisa Rp{b.budget - spent:,.0f}.",
                    notif_type="warning",
                    link="/finance/anggaran",
                )

    return {"period": period, "threshold_pct": threshold_pct, "warnings": warnings, "total": len(warnings)}
