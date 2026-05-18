from fastapi import APIRouter, HTTPException, Depends, Query
from typing import Optional
from pydantic import BaseModel
from datetime import datetime
from app.database import prisma
from app.middleware.auth import require_role

router = APIRouter(prefix="/api/finance", tags=["vendor"])


class VendorCreate(BaseModel):
    name: str
    category: str = ""
    contact: str = ""
    phone: str = ""
    email: str = ""


class InvoiceCreate(BaseModel):
    vendor_id: str
    invoice_number: str = ""
    amount: float
    due_date: str
    description: str = ""


@router.get("/vendors")
async def list_vendors(current_user: dict = Depends(require_role("Admin", "Finance"))):
    vendors = await prisma.vendor.find_many(order={"created_at": "desc"}, include={"invoices": True})
    return {
        "data": [
            {
                "id": v.id, "name": v.name, "category": v.category,
                "contact": v.contact, "phone": v.phone, "email": v.email,
                "pending_invoices": sum(1 for inv in v.invoices if inv.status == "pending"),
                "created_at": str(v.created_at),
            }
            for v in vendors
        ]
    }


@router.post("/vendors")
async def create_vendor(body: VendorCreate, current_user: dict = Depends(require_role("Admin", "Finance"))):
    v = await prisma.vendor.create(data={
        "name": body.name, "category": body.category,
        "contact": body.contact, "phone": body.phone, "email": body.email,
    })
    return {"id": v.id, "name": v.name, "message": "Vendor berhasil ditambahkan"}


@router.delete("/vendors/{vendor_id}")
async def delete_vendor(vendor_id: str, current_user: dict = Depends(require_role("Admin", "Finance"))):
    inv_count = await prisma.vendorinvoice.count(where={"vendor_id": vendor_id})
    if inv_count > 0:
        raise HTTPException(status_code=400, detail="Tidak bisa menghapus vendor yang masih memiliki invoice")
    await prisma.vendor.delete(where={"id": vendor_id})
    return {"message": "Vendor dihapus"}


@router.get("/invoices")
async def list_invoices(
    vendor_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    where = {}
    if vendor_id: where["vendor_id"] = vendor_id
    if status: where["status"] = status

    skip = (page - 1) * limit
    items = await prisma.vendorinvoice.find_many(
        where=where, skip=skip, take=limit, order={"due_date": "asc"}, include={"vendor": True},
    )
    total = await prisma.vendorinvoice.count(where=where)

    return {
        "data": [
            {
                "id": i.id, "vendor_id": i.vendor_id, "vendor_name": i.vendor.name,
                "invoice_number": i.invoice_number, "amount": i.amount,
                "due_date": i.due_date, "description": i.description,
                "status": i.status, "paid_at": str(i.paid_at) if i.paid_at else None,
                "created_at": str(i.created_at),
            }
            for i in items
        ],
        "page": page, "limit": limit, "total": total,
    }


@router.post("/invoices")
async def create_invoice(body: InvoiceCreate, current_user: dict = Depends(require_role("Admin", "Finance"))):
    vendor = await prisma.vendor.find_unique(where={"id": body.vendor_id})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor tidak ditemukan")
    i = await prisma.vendorinvoice.create(data={
        "vendor_id": body.vendor_id, "invoice_number": body.invoice_number,
        "amount": body.amount, "due_date": body.due_date, "description": body.description,
    })
    return {"id": i.id, "message": "Invoice berhasil ditambahkan"}


@router.post("/invoices/{invoice_id}/pay")
async def pay_invoice(invoice_id: str, current_user: dict = Depends(require_role("Admin", "Finance"))):
    inv = await prisma.vendorinvoice.find_unique(where={"id": invoice_id}, include={"vendor": True})
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice tidak ditemukan")
    if inv.status != "pending":
        raise HTTPException(status_code=400, detail=f"Invoice sudah {inv.status}")

    paid_at = datetime.now()
    await prisma.vendorinvoice.update(
        where={"id": invoice_id},
        data={"status": "paid", "paid_at": paid_at},
    )

    await prisma.financetransaction.create(data={
        "type": "expense", "category": "Vendor",
        "amount": inv.amount,
        "description": f"Pembayaran invoice {inv.invoice_number} — {inv.vendor.name}",
        "transaction_date": paid_at.strftime("%Y-%m-%d"),
    })

    from app.services.invoice_generator import invoice_html_base64, invoice_pdf_base64
    inv_dict = {
        "invoice_number": inv.invoice_number,
        "amount": inv.amount,
        "due_date": str(inv.due_date),
        "paid_at": str(paid_at),
        "description": inv.description,
    }
    vendor_dict = {
        "name": inv.vendor.name,
        "contact": inv.vendor.contact,
        "email": inv.vendor.email,
        "phone": inv.vendor.phone,
    }
    html_b64 = invoice_html_base64(inv_dict, vendor_dict)
    pdf_b64 = invoice_pdf_base64(inv_dict, vendor_dict)

    result = {
        "message": f"Invoice {inv.invoice_number} telah dibayar",
        "status": "paid",
        "invoice_number": inv.invoice_number,
    }
    return result


@router.get("/invoices/{invoice_id}/download")
async def download_invoice(invoice_id: str, current_user: dict = Depends(require_role("Admin", "Finance"))):
    inv = await prisma.vendorinvoice.find_unique(where={"id": invoice_id}, include={"vendor": True})
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice tidak ditemukan")

    from app.services.invoice_generator import invoice_html_base64, invoice_pdf_base64
    inv_dict = {
        "invoice_number": inv.invoice_number,
        "amount": inv.amount,
        "due_date": str(inv.due_date),
        "paid_at": str(inv.paid_at) if inv.paid_at else "",
        "description": inv.description,
    }
    vendor_dict = {
        "name": inv.vendor.name,
        "contact": inv.vendor.contact,
        "email": inv.vendor.email,
        "phone": inv.vendor.phone,
    }
    html_b64 = invoice_html_base64(inv_dict, vendor_dict)
    pdf_b64 = invoice_pdf_base64(inv_dict, vendor_dict)

    result: dict = {"invoice_number": inv.invoice_number, "invoice_html_base64": html_b64}
    if pdf_b64:
        result["invoice_pdf_base64"] = pdf_b64
    return result


@router.delete("/invoices/{invoice_id}")
async def delete_invoice(invoice_id: str, current_user: dict = Depends(require_role("Admin", "Finance"))):
    inv = await prisma.vendorinvoice.find_unique(where={"id": invoice_id})
    if not inv:
        raise HTTPException(status_code=404, detail="Tidak ditemukan")
    if inv.status == "paid":
        raise HTTPException(status_code=400, detail="Invoice yang sudah dibayar tidak bisa dihapus")
    await prisma.vendorinvoice.delete(where={"id": invoice_id})
    return {"message": "Invoice dihapus"}
