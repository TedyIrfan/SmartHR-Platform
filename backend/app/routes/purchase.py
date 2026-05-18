from fastapi import APIRouter, HTTPException, Depends, Query, Form, UploadFile, File
from typing import Optional
from datetime import datetime
from pathlib import Path
from app.database import prisma
from app.schemas.purchase import PurchaseCreate, PurchaseUpdate, PurchaseResponse
from app.middleware.auth import get_current_user, require_role
from app.routes.notification import create_notification

router = APIRouter(prefix="/api", tags=["purchase"])

UPLOAD_DIR = Path("uploads/purchases")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

CATEGORIES = {
    "software": "Software/Tools",
    "hardware": "Hardware/Server",
    "event": "Event/Gathering",
    "office": "Peralatan Kantor",
    "other": "Lainnya",
}


@router.post("/purchases")
async def create_purchase(
    title: str = Form(...),
    amount: float = Form(...),
    description: str = Form(...),
    urgency: str = Form("medium"),
    category: str = Form("other"),
    file: Optional[UploadFile] = File(None),
    current_user: dict = Depends(get_current_user),
):
    employee = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not employee:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    if urgency not in ("low", "medium", "high"):
        raise HTTPException(status_code=400, detail="Urgensi: low/medium/high")
    if category not in CATEGORIES:
        raise HTTPException(status_code=400, detail=f"Kategori: {', '.join(CATEGORIES.keys())}")

    attachment_url = ""
    if file and file.filename:
        ext = Path(file.filename).suffix.lower()
        if ext not in (".jpg", ".jpeg", ".png", ".pdf"):
            raise HTTPException(status_code=400, detail="Format file tidak didukung (JPG/PNG/PDF)")
        filename = f"{employee.id}_{datetime.now().strftime('%Y%m%d%H%M%S')}{ext}"
        filepath = UPLOAD_DIR / filename
        content = await file.read()
        filepath.write_bytes(content)
        attachment_url = f"/api/purchases/files/{filename}"

    pr = await prisma.purchaserequest.create(
        data={
            "employee_id": employee.id,
            "department": employee.department,
            "title": title,
            "amount": amount,
            "description": description,
            "urgency": urgency,
            "category": category,
            "attachment": attachment_url,
        }
    )

    # Notify all Finance users
    finance_users = await prisma.user.find_many(where={"role": "Finance", "is_active": True})
    for f in finance_users:
        await create_notification(
            user_id=f.id,
            title=f"Pengajuan Dana Baru: {title}",
            message=f"{employee.full_name} ({employee.department}) mengajukan dana Rp {amount:,.0f} — {urgency}",
            notif_type="info",
            link="/finance/dana",
        )

    return {
        "id": pr.id,
        "title": pr.title,
        "amount": pr.amount,
        "status": pr.status,
        "created_at": str(pr.created_at),
        "message": "Pengajuan dana berhasil dikirim ke Finance",
    }


@router.get("/purchases/files/{filename}")
async def get_attachment(filename: str):
    filepath = UPLOAD_DIR / filename
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="File tidak ditemukan")
    from fastapi.responses import FileResponse
    return FileResponse(filepath)


@router.get("/purchases")
async def list_purchases(
    status: Optional[str] = Query(None),
    employee_id: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
):
    where = {}
    if status:
        where["status"] = status

    if current_user["role"] == "Employee":
        emp = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
        if emp:
            where["employee_id"] = emp.id
    else:
        if employee_id:
            where["employee_id"] = employee_id
        if department:
            where["department"] = department

    skip = (page - 1) * limit
    items = await prisma.purchaserequest.find_many(
        where=where,
        skip=skip,
        take=limit,
        order={"created_at": "desc"},
        include={"employee": True},
    )
    total = await prisma.purchaserequest.count(where=where)

    def cat_label(c: str): return CATEGORIES.get(c, c)

    return {
        "data": [
            {
                **PurchaseResponse.from_request(i, i.employee),
                "category_label": cat_label(i.category),
            }
            for i in items
        ],
        "page": page, "limit": limit, "total": total,
        "total_pages": (total + limit - 1) // limit if total > 0 else 0,
    }


@router.put("/purchases/{purchase_id}")
async def update_purchase(
    purchase_id: str,
    body: PurchaseUpdate,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    if body.status not in ("approved", "rejected", "revised"):
        raise HTTPException(status_code=400, detail="Status harus: approved/rejected/revised")

    pr = await prisma.purchaserequest.find_unique(where={"id": purchase_id})
    if not pr:
        raise HTTPException(status_code=404, detail="Pengajuan tidak ditemukan")
    if pr.status != "pending":
        raise HTTPException(status_code=400, detail=f"Pengajuan sudah diproses (status: {pr.status})")

    updated = await prisma.purchaserequest.update(
        where={"id": purchase_id},
        data={
            "status": body.status,
            "finance_notes": body.finance_notes,
            "reviewed_by": current_user["id"],
            "reviewed_at": datetime.now(),
        },
    )

    emp = await prisma.employee.find_unique(where={"id": pr.employee_id})
    if emp:
        status_label = {"approved": "Disetujui", "rejected": "Ditolak", "revised": "Perlu Revisi"}.get(body.status, body.status)
        await create_notification(
            user_id=emp.user_id,
            title=f"Pengajuan Dana: {status_label}",
            message=f"Pengajuan dana '{pr.title}' telah {status_label.lower()} oleh Finance. {body.finance_notes}",
            notif_type="success" if body.status == "approved" else "warning",
            link="/pegawai/pengajuan",
        )

    return {"message": f"Pengajuan {body.status}", "status": updated.status}


@router.post("/purchases/{purchase_id}/pay")
async def pay_purchase(
    purchase_id: str,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    pr = await prisma.purchaserequest.find_unique(where={"id": purchase_id})
    if not pr:
        raise HTTPException(status_code=404, detail="Pengajuan tidak ditemukan")
    if pr.status != "approved":
        raise HTTPException(status_code=400, detail=f"Hanya status 'approved' yang bisa dibayar. Status saat ini: {pr.status}")

    updated = await prisma.purchaserequest.update(
        where={"id": purchase_id},
        data={"status": "paid", "paid_at": datetime.now()},
    )

    await prisma.financetransaction.create(
        data={
            "type": "expense",
            "category": pr.department,
            "amount": pr.amount,
            "description": f"Pembayaran: {pr.title} — {pr.description[:80]}",
            "transaction_date": datetime.now().strftime("%Y-%m-%d"),
        }
    )

    return {"message": f"Pengajuan '{pr.title}' telah dibayar", "status": "paid"}


@router.delete("/purchases/{purchase_id}")
async def delete_purchase(
    purchase_id: str,
    current_user: dict = Depends(get_current_user),
):
    pr = await prisma.purchaserequest.find_unique(where={"id": purchase_id})
    if not pr:
        raise HTTPException(status_code=404, detail="Pengajuan tidak ditemukan")

    if current_user["role"] == "Employee":
        emp = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
        if not emp or emp.id != pr.employee_id:
            raise HTTPException(status_code=403, detail="Hanya bisa menghapus pengajuan sendiri")

    if pr.status != "pending":
        raise HTTPException(status_code=400, detail="Hanya pengajuan pending yang bisa dihapus")

    await prisma.purchaserequest.delete(where={"id": purchase_id})
    return {"message": "Pengajuan dihapus"}
