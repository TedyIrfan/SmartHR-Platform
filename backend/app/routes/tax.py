from fastapi import APIRouter, HTTPException, Depends, Query
from typing import Optional
from pydantic import BaseModel
from datetime import datetime
from app.database import prisma
from app.middleware.auth import require_role

router = APIRouter(prefix="/api/finance", tags=["tax"])


class TaxCreate(BaseModel):
    type: str
    period: str
    amount: float
    dpp: float = 0
    due_date: str
    notes: str = ""
    billing_id: str = ""


class TaxCalculateRequest(BaseModel):
    type: str
    period: str
    dpp: float = 0
    pph_final_category: str = "sewa"


class TaxPayRequest(BaseModel):
    ntpn: str


class TaxBillingRequest(BaseModel):
    billing_id: str


TAX_TYPES = {
    "pph21": "PPh 21 (Karyawan)",
    "ppn": "PPN (Pajak Pertambahan Nilai)",
    "pph_badan": "PPh Badan",
    "pph_final": "PPh Final",
}

PPH_FINAL_CATEGORIES = {
    "sewa": {"label": "Sewa Tanah/Bangunan", "rate": 0.10},
    "konstruksi_kecil": {"label": "Jasa Konstruksi (Kualifikasi Kecil)", "rate": 0.02},
    "konstruksi_menengah": {"label": "Jasa Konstruksi (Menengah/Besar)", "rate": 0.03},
    "umkm": {"label": "UMKM (Omzet < 4,8M/tahun)", "rate": 0.005},
}


@router.post("/taxes/calculate")
async def calculate_tax(
    body: TaxCalculateRequest,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    result = {"type": body.type, "type_label": TAX_TYPES.get(body.type, body.type), "period": body.period}

    if body.type == "pph21":
        # Tarik total PPh21 dari payroll bulan itu
        payrolls = await prisma.payroll.find_many(
            where={"period": body.period, "status": {"in": ["final", "paid"]}},
        )
        total_pph21 = round(sum(p.pph21 for p in payrolls), 2)
        employee_count = len(payrolls)
        result.update({
            "amount": total_pph21,
            "dpp": round(sum(p.base_salary for p in payrolls), 2),
            "detail": f"{employee_count} karyawan, total PPh21 dari payroll periode {body.period}",
            "employee_count": employee_count,
        })

    elif body.type == "ppn":
        if body.dpp <= 0:
            raise HTTPException(status_code=400, detail="DPP harus diisi untuk PPN")
        rate = 0.11
        amount = round(body.dpp * rate, 2)
        result.update({
            "amount": amount,
            "dpp": body.dpp,
            "rate": rate,
            "detail": f"DPP × 11% = {amount:,.0f}",
        })

    elif body.type == "pph_badan":
        if body.dpp <= 0:
            raise HTTPException(status_code=400, detail="Laba bersih harus diisi untuk PPh Badan")
        rate = 0.22
        amount = round(body.dpp * rate, 2)
        result.update({
            "amount": amount,
            "dpp": body.dpp,
            "rate": rate,
            "detail": f"Laba Bersih × 22% = {amount:,.0f}",
        })

    elif body.type == "pph_final":
        if body.dpp <= 0:
            raise HTTPException(status_code=400, detail="Nilai bruto harus diisi untuk PPh Final")
        cat = PPH_FINAL_CATEGORIES.get(body.pph_final_category)
        if not cat:
            raise HTTPException(status_code=400, detail=f"Kategori PPh Final tidak valid: {', '.join(PPH_FINAL_CATEGORIES.keys())}")
        amount = round(body.dpp * cat["rate"], 2)
        result.update({
            "amount": amount,
            "dpp": body.dpp,
            "rate": cat["rate"],
            "pph_final_category": body.pph_final_category,
            "pph_final_category_label": cat["label"],
            "detail": f"{cat['label']} × {cat['rate']*100}% = {amount:,.0f}",
        })

    else:
        raise HTTPException(status_code=400, detail=f"Tipe pajak tidak valid: {', '.join(TAX_TYPES.keys())}")

    return result


@router.get("/taxes")
async def list_taxes(
    status: Optional[str] = Query(None),
    period: Optional[str] = Query(None),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    where = {}
    if status: where["status"] = status
    if period: where["period"] = period

    items = await prisma.taxrecord.find_many(where=where, order={"due_date": "asc"})

    return {
        "data": [
            {
                "id": t.id, "type": t.type, "type_label": TAX_TYPES.get(t.type, t.type),
                "period": t.period, "amount": t.amount, "dpp": t.dpp,
                "due_date": t.due_date, "status": t.status, "notes": t.notes,
                "billing_id": t.billing_id, "ntpn": t.ntpn,
                "paid_at": str(t.paid_at) if t.paid_at else None,
                "created_at": str(t.created_at),
            }
            for t in items
        ]
    }


@router.post("/taxes")
async def create_tax(body: TaxCreate, current_user: dict = Depends(require_role("Admin", "Finance"))):
    if body.type not in TAX_TYPES:
        raise HTTPException(status_code=400, detail=f"Tipe pajak: {', '.join(TAX_TYPES.keys())}")

    t = await prisma.taxrecord.create(data={
        "type": body.type, "period": body.period, "amount": body.amount,
        "dpp": body.dpp, "due_date": body.due_date, "notes": body.notes,
        "billing_id": body.billing_id, "created_by": current_user["id"],
    })
    return {"id": t.id, "type": TAX_TYPES.get(t.type, t.type), "amount": t.amount, "message": "Pajak dicatat"}


@router.patch("/taxes/{tax_id}/billing")
async def set_billing_id(
    tax_id: str,
    body: TaxBillingRequest,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    t = await prisma.taxrecord.find_unique(where={"id": tax_id})
    if not t:
        raise HTTPException(status_code=404, detail="Data pajak tidak ditemukan")
    if t.status == "paid":
        raise HTTPException(status_code=400, detail="Pajak sudah dibayar")
    await prisma.taxrecord.update(where={"id": tax_id}, data={"billing_id": body.billing_id})
    return {"message": "ID Billing disimpan", "billing_id": body.billing_id}


@router.post("/taxes/{tax_id}/pay")
async def pay_tax(
    tax_id: str,
    body: TaxPayRequest,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    t = await prisma.taxrecord.find_unique(where={"id": tax_id})
    if not t:
        raise HTTPException(status_code=404, detail="Data pajak tidak ditemukan")
    if t.status == "paid":
        raise HTTPException(status_code=400, detail="Pajak sudah dibayar")
    if not body.ntpn.strip():
        raise HTTPException(status_code=400, detail="NTPN wajib diisi sebagai bukti pembayaran")

    await prisma.taxrecord.update(
        where={"id": tax_id},
        data={"status": "paid", "paid_at": datetime.now(), "ntpn": body.ntpn.strip()},
    )

    await prisma.financetransaction.create(data={
        "type": "expense", "category": "Pajak",
        "amount": t.amount,
        "description": f"Pembayaran {TAX_TYPES.get(t.type, t.type)} — Periode {t.period} — NTPN: {body.ntpn.strip()}",
        "transaction_date": datetime.now().strftime("%Y-%m-%d"),
    })

    return {"message": f"{TAX_TYPES.get(t.type, t.type)} telah dibayar", "status": "paid", "ntpn": body.ntpn}


@router.delete("/taxes/{tax_id}")
async def delete_tax(tax_id: str, current_user: dict = Depends(require_role("Admin", "Finance"))):
    t = await prisma.taxrecord.find_unique(where={"id": tax_id})
    if not t:
        raise HTTPException(status_code=404, detail="Tidak ditemukan")
    if t.status == "paid":
        raise HTTPException(status_code=400, detail="Pajak yang sudah dibayar tidak bisa dihapus")
    await prisma.taxrecord.delete(where={"id": tax_id})
    return {"message": "Data pajak dihapus"}
