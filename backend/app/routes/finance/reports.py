from fastapi import APIRouter, HTTPException, Depends, Query
from typing import Optional
from app.database import prisma
from app.middleware.auth import require_role
import json
from datetime import datetime, timedelta, timezone

router = APIRouter()


@router.get("/audit-logs")
async def audit_logs(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    action: Optional[str] = Query(None),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    where = {}
    if action:
        where["action"] = action
    skip = (page - 1) * limit
    logs = await prisma.auditlog.find_many(
        where=where,
        skip=skip,
        take=limit,
        order={"created_at": "desc"},
    )
    total = await prisma.auditlog.count(where=where)
    items = []
    for l in logs:
        items.append({
            "id": l.id,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": json.loads(l.details) if l.details else {},
            "user_name": l.user_name,
            "created_at": str(l.created_at),
        })
    return {"data": items, "page": page, "limit": limit, "total": total, "total_pages": (total + limit - 1) // limit if total > 0 else 0}


@router.get("/expense-audit")
async def expense_audit(
    period: Optional[str] = Query(None, description="YYYY-MM"),
    limit: int = Query(50, ge=1, le=200),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    """
    Unified expense audit log combining all outgoing money.
    Source of truth: FinanceTransaction (all payments create a record here).
    Also queries original tables as fallback for any records that may have
    been created without a FinanceTransaction entry.
    """
    if not period:
        period = datetime.now().strftime("%Y-%m")
    
    # Source of truth: FinanceTransaction.
    # All payments (reimbursement, purchase, payroll, tax, vendor) create a FinanceTransaction
    # via their respective pay endpoints, so querying this single table is sufficient and avoids duplicates.
    expenses = []
    finance_txns = await prisma.financetransaction.find_many(
        where={
            "type": "expense",
            "transaction_date": {"startsWith": period},
        },
        order={"transaction_date": "desc"},
    )
    for t in finance_txns:
        # Infer user/type from description for better display
        user_name = "Finance"
        display_type = t.category
        # Standardize type grouping
        if t.description and t.description.startswith("Reimbursement:"):
            user_name = "Reimbursement"
            display_type = "Reimbursement"
        elif t.description and (t.description.lower().startswith("pembayaran gaji") or t.description.lower().startswith("gaji ")):
            user_name = "Payroll"
            display_type = "Gaji"
        elif t.description and "invoice" in t.description.lower():
            user_name = "Vendor"
            display_type = "Vendor"
        elif t.category == "Pajak":
            user_name = "Tax"
            display_type = "Pajak"
        elif t.description and t.description.startswith("Pembayaran:"):
            display_type = "Pengajuan Dana"

        expenses.append({
            "id": t.id,
            "type": display_type,
            "category": t.category,
            "description": t.description or t.category,
            "amount": t.amount,
            "user_name": user_name,
            "date": t.transaction_date,
            "created_at": t.created_at.isoformat() if hasattr(t, 'created_at') and t.created_at else f"{t.transaction_date}T00:00:00Z",
        })

    # Sort by date descending
    expenses.sort(key=lambda x: x.get("date", ""), reverse=True)
    
    total_amount = round(sum(e["amount"] for e in expenses), 2)
    
    return {
        "data": expenses[:limit],
        "total": len(expenses),
        "total_amount": total_amount,
        "period": period,
    }


@router.get("/report")
async def finance_report(
    period: str = Query(..., description="YYYY-MM"),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    """
    Financial report with:
    - Monthly P&L for the given period
    - Cumulative Balance Sheet (Neraca) reflecting ALL historical company money
    """
    # ── Monthly P&L for the period ──
    txns = await prisma.financetransaction.find_many(
        where={"transaction_date": {"startsWith": period}},
    )
    total_income = sum(t.amount for t in txns if t.type == "income")
    total_expense = sum(t.amount for t in txns if t.type == "expense")

    payrolls = await prisma.payroll.find_many(
        where={"period": period, "status": "paid"},
    )
    payroll_cost = round(sum(p.nett_salary for p in payrolls), 2)
    payroll_count = len(payrolls)

    taxes = await prisma.taxrecord.find_many(
        where={"period": period},
    )
    tax_total = round(sum(t.amount for t in taxes), 2)
    tax_paid = round(sum(t.amount for t in taxes if t.status == "paid"), 2)

    gross_profit = round(total_income - total_expense, 2)
    net_profit = round(gross_profit - payroll_cost - tax_total, 2)

    # ── Cumulative Balance Sheet (Neraca) ──
    # Cash = ALL historical income - ALL historical expense
    # This is the true company cash position because every payment
    # (salary, reimbursement, vendor, tax, purchase) creates a FinanceTransaction expense record.
    all_income_txns = await prisma.financetransaction.find_many(
        where={"type": "income"},
    )
    all_expense_txns = await prisma.financetransaction.find_many(
        where={"type": "expense"},
    )
    total_historical_income = sum(t.amount for t in all_income_txns)
    total_historical_expense = sum(t.amount for t in all_expense_txns)
    cash = round(total_historical_income - total_historical_expense, 2)

    # Liabilities: unpaid obligations
    vendor_invoices = await prisma.vendorinvoice.find_many(
        where={"status": {"in": ["pending", "approved"]}},
    )
    vendor_payables = round(sum(inv.amount for inv in vendor_invoices), 2)

    tax_records = await prisma.taxrecord.find_many(
        where={"status": {"not": "paid"}},
    )
    tax_payables = round(sum(t.amount for t in tax_records), 2)

    total_liabilities = round(tax_payables + vendor_payables, 2)
    equity = round(cash - total_liabilities, 2)
    total_assets = cash

    # Monthly cash flow (for reference)
    prev_month = f"{int(period.split('-')[0]) - 1 if period.split('-')[1] == '01' else period.split('-')[0]}-{str(int(period.split('-')[1]) - 1).zfill(2) if period.split('-')[1] != '01' else '12'}"
    prev_txns = await prisma.financetransaction.find_many(
        where={"transaction_date": {"startsWith": prev_month}},
    )
    prev_income = sum(t.amount for t in prev_txns if t.type == "income")
    prev_expense = sum(t.amount for t in prev_txns if t.type == "expense")
    opening_balance = round(prev_income - prev_expense, 2)
    closing_balance = round(opening_balance + gross_profit - payroll_cost, 2)

    return {
        "period": period,
        "revenue": total_income,
        "expenses": total_expense,
        "gross_profit": gross_profit,
        "payroll": payroll_cost,
        "payroll_count": payroll_count,
        "tax_total": tax_total,
        "tax_paid": tax_paid,
        "net_profit": net_profit,
        "cash_flow": {
            "opening_balance": opening_balance,
            "closing_balance": closing_balance,
        },
        "balance_sheet": {
            "cash": cash,
            "tax_payables": tax_payables,
            "vendor_payables": vendor_payables,
            "total_liabilities": total_liabilities,
            "equity": equity,
            "total_assets": total_assets,
            "total_historical_income": total_historical_income,
            "total_historical_expense": total_historical_expense,
        },
    }


@router.get("/taxes/upcoming")
async def upcoming_taxes(
    days: int = Query(30, ge=1, le=365),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    now = datetime.now(timezone.utc)
    cutoff = now + timedelta(days=days)

    taxes = await prisma.taxrecord.find_many(
        where={
            "status": "pending",
            "due_date": {"lte": cutoff.strftime("%Y-%m-%d")},
        },
        order={"due_date": "asc"},
    )

    items = []
    for t in taxes:
        due = datetime.strptime(t.due_date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        remaining = (due - now).days
        items.append({
            "id": t.id,
            "type": t.type,
            "amount": t.amount,
            "due_date": t.due_date,
            "days_remaining": remaining,
            "status": t.status,
            "notes": t.notes,
        })

    return {"data": items, "total": len(items), "days": days}
