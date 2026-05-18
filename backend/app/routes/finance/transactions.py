from fastapi import APIRouter, HTTPException, Depends, Query
from typing import Optional
from pydantic import BaseModel
from app.database import prisma
from app.schemas.finance import (
    TransactionCreate,
    TransactionUpdate,
    TransactionResponse,
)
from app.middleware.auth import require_role
import io
import base64

router = APIRouter()


@router.get("/transactions", response_model=dict)
async def list_transactions(
    type: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    where = {}
    if type:
        where["type"] = type
    if category:
        where["category"] = category
    if date_from or date_to:
        date_filter = {}
        if date_from:
            date_filter["gte"] = date_from
        if date_to:
            date_filter["lte"] = date_to
        if date_filter:
            where["transaction_date"] = date_filter

    skip = (page - 1) * limit
    transactions = await prisma.financetransaction.find_many(
        where=where,
        skip=skip,
        take=limit,
        order={"transaction_date": "desc"},
    )
    total = await prisma.financetransaction.count(where=where)

    items = [TransactionResponse.from_transaction(t) for t in transactions]

    return {
        "data": items,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": (total + limit - 1) // limit if total > 0 else 0,
    }


@router.post("/transactions", response_model=dict)
async def create_transaction(
    body: TransactionCreate,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    if body.type not in ("income", "expense"):
        raise HTTPException(status_code=400, detail="Type harus 'income' atau 'expense'")

    tx = await prisma.financetransaction.create(
        data={
            "type": body.type,
            "category": body.category,
            "amount": body.amount,
            "description": body.description,
            "transaction_date": body.transaction_date,
        }
    )
    return TransactionResponse.from_transaction(tx)


@router.get("/transactions/{transaction_id}", response_model=dict)
async def get_transaction(
    transaction_id: str,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    tx = await prisma.financetransaction.find_unique(where={"id": transaction_id})
    if not tx:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")
    return TransactionResponse.from_transaction(tx)


@router.put("/transactions/{transaction_id}", response_model=dict)
async def update_transaction(
    transaction_id: str,
    body: TransactionUpdate,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    existing = await prisma.financetransaction.find_unique(where={"id": transaction_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")

    update_data = {}
    if body.type is not None:
        if body.type not in ("income", "expense"):
            raise HTTPException(status_code=400, detail="Type harus 'income' atau 'expense'")
        update_data["type"] = body.type
    if body.category is not None:
        update_data["category"] = body.category
    if body.amount is not None:
        update_data["amount"] = body.amount
    if body.description is not None:
        update_data["description"] = body.description
    if body.transaction_date is not None:
        update_data["transaction_date"] = body.transaction_date

    if not update_data:
        raise HTTPException(status_code=400, detail="Tidak ada data yang diubah")

    tx = await prisma.financetransaction.update(
        where={"id": transaction_id},
        data=update_data,
    )
    return TransactionResponse.from_transaction(tx)


@router.delete("/transactions/{transaction_id}")
async def delete_transaction(
    transaction_id: str,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    existing = await prisma.financetransaction.find_unique(where={"id": transaction_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")

    await prisma.financetransaction.delete(where={"id": transaction_id})
    return {"message": "Transaksi berhasil dihapus"}


@router.get("/summary", response_model=dict)
async def finance_summary(
    month: Optional[str] = Query(None, description="YYYY-MM, default bulan ini"),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    from datetime import datetime

    if not month:
        month = datetime.now().strftime("%Y-%m")

    # Monthly transactions
    transactions = await prisma.financetransaction.find_many(
        where={"transaction_date": {"startsWith": month}},
    )
    total_income = sum(t.amount for t in transactions if t.type == "income")
    total_expense = sum(t.amount for t in transactions if t.type == "expense")

    # Cumulative company cash (true balance)
    all_income = await prisma.financetransaction.find_many(where={"type": "income"})
    all_expense = await prisma.financetransaction.find_many(where={"type": "expense"})
    cumulative_income = sum(t.amount for t in all_income)
    cumulative_expense = sum(t.amount for t in all_expense)
    cash_balance = round(cumulative_income - cumulative_expense, 2)

    payrolls = await prisma.payroll.find_many(
        where={"period": month, "status": {"in": ["final", "paid"]}},
    )
    total_payroll = round(sum(p.nett_salary for p in payrolls), 2)

    return {
        "period": month,
        "total_income": total_income,
        "total_expense": total_expense,
        "total_payroll": total_payroll,
        "balance": cash_balance,
        "transaction_count": len(transactions),
        "payroll_count": len(payrolls),
    }


@router.get("/export", response_model=dict)
async def export_excel(
    month: Optional[str] = Query(None, description="YYYY-MM, default bulan ini"),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    from datetime import datetime
    from openpyxl import Workbook
    from openpyxl.styles import Font, Alignment, PatternFill, Border, Side

    if not month:
        month = datetime.now().strftime("%Y-%m")

    transactions = await prisma.financetransaction.find_many(
        where={"transaction_date": {"startsWith": month}},
        order={"transaction_date": "desc"},
    )

    payrolls = await prisma.payroll.find_many(
        where={"period": month},
        include={"employee": True},
        order={"nett_salary": "desc"},
    )

    wb = Workbook()

    # ── Sheet 1: Transactions ──
    ws1 = wb.active
    ws1.title = "Transaksi"

    header_font = Font(bold=True, color="FFFFFF", size=11)
    header_fill = PatternFill(start_color="1a1a1a", end_color="1a1a1a", fill_type="solid")
    header_align = Alignment(horizontal="center", vertical="center")
    thin_border = Border(
        left=Side(style="thin"),
        right=Side(style="thin"),
        top=Side(style="thin"),
        bottom=Side(style="thin"),
    )

    headers1 = ["ID", "Tipe", "Kategori", "Jumlah", "Deskripsi", "Tanggal"]
    for col, h in enumerate(headers1, 1):
        cell = ws1.cell(row=1, column=col, value=h)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = header_align
        cell.border = thin_border

    total_income = 0
    total_expense = 0
    row = 2
    for tx in transactions:
        ws1.cell(row=row, column=1, value=tx.id).border = thin_border
        ws1.cell(row=row, column=2, value=tx.type).border = thin_border
        ws1.cell(row=row, column=3, value=tx.category).border = thin_border
        ws1.cell(row=row, column=4, value=tx.amount).border = thin_border
        ws1.cell(row=row, column=5, value=getattr(tx, "description", "")).border = thin_border
        ws1.cell(row=row, column=6, value=tx.transaction_date).border = thin_border

        if tx.type == "income":
            total_income += tx.amount
        else:
            total_expense += tx.amount
        row += 1

    # Summary rows
    row += 1
    ws1.cell(row=row, column=1, value="Total Pemasukan").font = Font(bold=True)
    ws1.cell(row=row, column=4, value=total_income).font = Font(bold=True)
    ws1.cell(row=row, column=4).number_format = '#,##0'

    row += 1
    ws1.cell(row=row, column=1, value="Total Pengeluaran").font = Font(bold=True)
    ws1.cell(row=row, column=4, value=total_expense).font = Font(bold=True)
    ws1.cell(row=row, column=4).number_format = '#,##0'

    ws1.column_dimensions["A"].width = 38
    ws1.column_dimensions["B"].width = 12
    ws1.column_dimensions["C"].width = 22
    ws1.column_dimensions["D"].width = 16
    ws1.column_dimensions["E"].width = 36
    ws1.column_dimensions["F"].width = 14

    # ── Sheet 2: Payroll ──
    ws2 = wb.create_sheet("Penggajian")

    headers2 = ["Nama", "NIP", "Departemen", "Gaji Pokok", "Tunj. Tetap", "Tunj. Tidak Tetap",
                "Lembur (jam)", "Uang Lembur", "BPJS JHT", "BPJS JP", "BPJS Kes",
                "PPh21", "Potongan", "Gaji Bersih", "Status"]
    for col, h in enumerate(headers2, 1):
        cell = ws2.cell(row=1, column=col, value=h)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = header_align
        cell.border = thin_border

    total_payroll = 0
    row = 2
    for p in payrolls:
        emp = p.employee
        values = [
            emp.full_name, emp.nip, emp.department,
            p.base_salary, p.fixed_allowance, p.variable_allowance,
            p.overtime_hours, p.overtime_pay,
            p.bpjs_jht, p.bpjs_jp, p.bpjs_kesehatan,
            p.pph21, p.deductions, p.nett_salary, p.status,
        ]
        for col, v in enumerate(values, 1):
            cell = ws2.cell(row=row, column=col, value=v)
            cell.border = thin_border
            if col in (4, 5, 6, 8, 9, 10, 11, 12, 13, 14):
                cell.number_format = '#,##0'
        total_payroll += p.nett_salary
        row += 1

    row += 1
    ws2.cell(row=row, column=1, value="TOTAL GAJI").font = Font(bold=True, size=12)
    ws2.cell(row=row, column=14, value=total_payroll).font = Font(bold=True, size=12)
    ws2.cell(row=row, column=14).number_format = '#,##0'

    for col_idx in range(1, 16):
        ws2.column_dimensions[ws2.cell(row=1, column=col_idx).column_letter].width = 16

    # ── Save to bytes ──
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)

    excel_b64 = base64.b64encode(output.read()).decode("utf-8")
    output.close()

    filename = f"Laporan_Keuangan_{month}.xlsx"

    return {
        "message": f"Export Excel untuk periode {month} berhasil",
        "filename": filename,
        "file_base64": excel_b64,
        "sheets": {
            "Transaksi": f"{len(transactions)} transaksi",
            "Penggajian": f"{len(payrolls)} karyawan",
        },
        "summary": {
            "total_income": total_income,
            "total_expense": total_expense,
            "total_payroll": round(total_payroll, 2),
            "balance": total_income - total_expense - round(total_payroll, 2),
        },
    }


LARGE_TRANSACTION_THRESHOLD = 50_000_000  # Rp 50M need Director approval

class TransactionApproval(BaseModel):
    status: str  # approved or rejected
    notes: str = ""


@router.get("/transactions/pending-approval")
async def pending_approval_transactions(
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    """List transactions above threshold that need Director approval"""
    txns = await prisma.financetransaction.find_many(
        where={
            "type": "expense",
            "amount": {"gte": LARGE_TRANSACTION_THRESHOLD},
        },
        order={"created_at": "desc"},
    )
    items = []
    for t in txns:
        items.append({
            "id": t.id,
            "type": t.type,
            "category": t.category,
            "amount": t.amount,
            "description": t.description,
            "transaction_date": t.transaction_date,
            "needs_approval": t.amount >= LARGE_TRANSACTION_THRESHOLD,
        })
    return {"data": items, "threshold": LARGE_TRANSACTION_THRESHOLD, "total": len(items)}
