from fastapi import APIRouter, HTTPException, Depends, Query, Form
from typing import Optional
from app.database import prisma
from app.schemas.promotion import PromotionCreate, PromotionUpdate, PromotionResponse
from app.middleware.auth import get_current_user, require_role
from app.routes.notification import create_notification
from datetime import datetime, timedelta

router = APIRouter(prefix="/api", tags=["promotion"])


@router.post("/promotion-requests")
async def create_promotion_request(
    body: PromotionCreate,
    current_user: dict = Depends(require_role("HRD", "Admin")),
):
    employee = await prisma.employee.find_unique(
        where={"id": body.employee_id},
        include={"salary": True},
    )
    if not employee:
        raise HTTPException(status_code=404, detail="Karyawan tidak ditemukan")

    if not employee.salary:
        raise HTTPException(status_code=400, detail="Data gaji karyawan belum diatur")

    current_salary = employee.salary.base_salary

    existing = await prisma.promotionrequest.find_first(
        where={
            "employee_id": body.employee_id,
            "performance_review_id": body.performance_review_id,
        }
    )
    if existing:
        raise HTTPException(status_code=400, detail="Promosi untuk penilaian ini sudah diajukan")

    pr = await prisma.promotionrequest.create(
        data={
            "employee_id": body.employee_id,
            "performance_review_id": body.performance_review_id,
            "current_salary": current_salary,
            "proposed_salary": body.proposed_salary,
            "reason": body.reason,
            "hrd_notes": body.hrd_notes,
            "status": "pending_admin",
        }
    )

    # Notify all Admin users
    admins = await prisma.user.find_many(where={"role": "Admin", "is_active": True})
    for a in admins:
        await create_notification(
            user_id=a.id,
            title="Pengajuan Promosi Baru",
            message=f"{employee.full_name} ({employee.department}) diajukan promosi oleh HRD",
            notif_type="info",
            link="/admin/pengaturan",
        )

    return PromotionResponse.from_request(pr, employee)


@router.get("/promotion-requests")
async def list_promotion_requests(
    status: Optional[str] = Query(None),
    employee_id: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(require_role("Admin", "Finance", "HRD")),
):
    where = {}
    if status:
        where["status"] = status
    if employee_id:
        where["employee_id"] = employee_id

    skip = (page - 1) * limit
    items = await prisma.promotionrequest.find_many(
        where=where,
        skip=skip,
        take=limit,
        order={"created_at": "desc"},
        include={"employee": True},
    )
    total = await prisma.promotionrequest.count(where=where)

    return {
        "data": [PromotionResponse.from_request(i, i.employee) for i in items],
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": (total + limit - 1) // limit if total > 0 else 0,
    }


@router.get("/promotion-requests/{request_id}")
async def get_promotion_request(
    request_id: str,
    current_user: dict = Depends(require_role("Admin", "Finance", "HRD")),
):
    pr = await prisma.promotionrequest.find_unique(
        where={"id": request_id},
        include={"employee": True},
    )
    if not pr:
        raise HTTPException(status_code=404, detail="Pengajuan promosi tidak ditemukan")
    return PromotionResponse.from_request(pr, pr.employee)


# --- Admin Review: pending_admin → pending_finance or rejected ---

@router.put("/promotion-requests/{request_id}/admin-review")
async def admin_review_promotion(
    request_id: str,
    status: str = Form(...),
    notes: str = Form(""),
    current_user: dict = Depends(require_role("Admin")),
):
    if status not in ("approved", "rejected"):
        raise HTTPException(status_code=400, detail="Admin: status harus approved atau rejected")

    pr = await prisma.promotionrequest.find_unique(
        where={"id": request_id},
        include={"employee": True},
    )
    if not pr:
        raise HTTPException(status_code=404, detail="Pengajuan tidak ditemukan")
    if pr.status != "pending_admin":
        raise HTTPException(status_code=400, detail=f"Status harus pending_admin, saat ini: {pr.status}")

    new_status = "pending_finance" if status == "approved" else "rejected"
    updated = await prisma.promotionrequest.update(
        where={"id": request_id},
        data={"status": new_status, "admin_notes": notes, "admin_reviewed_by": current_user["id"]},
    )

    if new_status == "pending_finance":
        finance_users = await prisma.user.find_many(where={"role": "Finance", "is_active": True})
        for f in finance_users:
            await create_notification(
                user_id=f.id,
                title="Promosi Siap Diproses",
                message=f"Admin menyetujui promosi {pr.employee.full_name}. Silakan review gaji.",
                notif_type="info",
                link="/finance/promosi",
            )

    return {"message": f"Promosi {'diteruskan ke Finance' if status == 'approved' else 'ditolak'}", "status": new_status}

# --- Finance Update ---
@router.patch("/promotion-requests/{request_id}/set-salary")
async def set_adjusted_salary(
    request_id: str,
    adjusted_salary: float = Form(...),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    pr = await prisma.promotionrequest.find_unique(where={"id": request_id})
    if not pr:
        raise HTTPException(status_code=404, detail="Pengajuan tidak ditemukan")
    if pr.status != "pending_finance":
        raise HTTPException(status_code=400, detail=f"Pengajuan sudah diproses (status: {pr.status})")

    updated = await prisma.promotionrequest.update(
        where={"id": request_id},
        data={"adjusted_salary": adjusted_salary},
    )
    return {"message": "Nominal disesuaikan", "adjusted_salary": updated.adjusted_salary}


# --- Finance Finalize ---
@router.put("/promotion-requests/{request_id}")
async def update_promotion_request(
    request_id: str,
    body: PromotionUpdate,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    if body.status not in ("approved", "adjusted", "deferred", "rejected"):
        raise HTTPException(
            status_code=400,
            detail="Status harus: approved, adjusted, deferred, atau rejected",
        )

    pr = await prisma.promotionrequest.find_unique(
        where={"id": request_id},
        include={"employee": {"include": {"salary": True}}},
    )
    if not pr:
        raise HTTPException(status_code=404, detail="Pengajuan promosi tidak ditemukan")

    if pr.status != "pending_finance":
        raise HTTPException(status_code=400, detail=f"Pengajuan sudah diproses (status: {pr.status})")

    if body.status == "deferred" and not body.finance_notes.strip():
        raise HTTPException(
            status_code=400,
            detail="Catatan wajib diisi saat menunda promosi. Jelaskan alasan dan kapan akan ditinjau ulang.",
        )

    update_data = {
        "status": body.status,
        "finance_notes": body.finance_notes,
        "finance_reviewed_by": current_user["id"],
        "reviewed_at": datetime.now(),
    }

    if body.status == "deferred":
        update_data["defer_until"] = datetime.now() + timedelta(days=30)

    if body.status == "adjusted" and body.adjusted_salary is not None:
        update_data["adjusted_salary"] = body.adjusted_salary

    updated = await prisma.promotionrequest.update(
        where={"id": request_id},
        data=update_data,
    )

    new_salary = None
    if body.status == "approved":
        new_salary = pr.proposed_salary
    elif body.status == "adjusted" and body.adjusted_salary is not None:
        new_salary = body.adjusted_salary

    if new_salary is not None and pr.employee.salary:
        await prisma.salary.update(
            where={"id": pr.employee.salary.id},
            data={"base_salary": new_salary},
        )

    # Notify employee
    emp = pr.employee
    if emp:
        status_label = {"approved": "Disetujui", "adjusted": "Disesuaikan", "deferred": "Ditunda", "rejected": "Ditolak"}.get(body.status, body.status)
        await create_notification(
            user_id=emp.user_id,
            title=f"Kenaikan Gaji: {status_label}",
            message=f"Pengajuan kenaikan gaji Anda telah {status_label.lower()} oleh Finance. {body.finance_notes}".strip(),
            notif_type="success" if body.status in ("approved", "adjusted") else "warning",
            link="/pegawai/gaji",
        )

    return PromotionResponse.from_request(updated, pr.employee)


@router.delete("/promotion-requests/{request_id}")
async def delete_promotion_request(
    request_id: str,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    existing = await prisma.promotionrequest.find_unique(where={"id": request_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Pengajuan promosi tidak ditemukan")

    if existing.status != "pending_finance":
        raise HTTPException(
            status_code=400,
            detail="Hanya pengajuan dengan status 'pending_finance' yang bisa dihapus",
        )

    await prisma.promotionrequest.delete(where={"id": request_id})
    return {"message": "Pengajuan promosi berhasil dihapus"}
