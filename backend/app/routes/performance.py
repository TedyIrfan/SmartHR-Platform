from fastapi import APIRouter, HTTPException, Depends, Form, Query
from typing import Optional
from app.database import prisma
from app.middleware.auth import get_current_user, require_role
from app.routes.notification import create_notification

router = APIRouter(prefix="/api/performance", tags=["performance"])


@router.post("")
async def create(
    employee_id: str = Form(...),
    rating: int = Form(3),
    notes: str = Form(""),
    recommendation: str = Form("maintain"),
    current_user: dict = Depends(require_role("HRD", "Admin")),
):
    if rating < 1 or rating > 5:
        raise HTTPException(status_code=400, detail="Rating 1-5")
    if recommendation not in ("promote", "maintain", "demote"):
        raise HTTPException(status_code=400, detail="Rekomendasi: promote/maintain/demote")

    r = await prisma.performancereview.create(data={
        "employee_id": employee_id, "rating": rating, "notes": notes,
        "recommendation": recommendation, "reviewed_by": current_user["id"],
    })

    # Auto-create promotion/demotion request for promote or demote
    if recommendation in ("promote", "demote"):
        employee = await prisma.employee.find_unique(where={"id": employee_id}, include={"salary": True})
        if employee and employee.salary:
            current_salary = employee.salary.base_salary
            proposed = current_salary * 1.2 if recommendation == "promote" else current_salary * 0.85
            label = "Promosi" if recommendation == "promote" else "Penurunan"

            existing = await prisma.promotionrequest.find_first(
                where={"employee_id": employee_id, "performance_review_id": r.id}
            )
            if not existing:
                await prisma.promotionrequest.create(data={
                    "employee_id": employee_id,
                    "performance_review_id": r.id,
                    "current_salary": current_salary,
                    "proposed_salary": proposed,
                    "reason": notes or f"Rekomendasi: {label}",
                    "hrd_notes": notes,
                    "status": "pending_admin",
                })
                admins = await prisma.user.find_many(where={"role": "Admin", "is_active": True})
                for a in admins:
                    await create_notification(
                        user_id=a.id,
                        title=f"Pengajuan {label}",
                        message=f"HRD mengajukan {label.lower()} untuk {employee.full_name}",
                        notif_type="info",
                        link="/admin/pengaturan",
                    )

    return {"id": r.id, "rating": r.rating, "recommendation": r.recommendation, "created_at": str(r.created_at)}


@router.get("")
async def list_all(current_user: dict = Depends(require_role("HRD", "Admin")), limit: int = 20):
    items = await prisma.performancereview.find_many(
        order={"created_at": "desc"}, take=limit, include={"employee": True}
    )
    return {"data": [
        {"id": i.id, "employee_id": i.employee_id, "employee_name": i.employee.full_name if i.employee else "-",
         "rating": i.rating, "notes": i.notes, "recommendation": i.recommendation, "created_at": str(i.created_at)}
        for i in items
    ]}


@router.delete("/{id}")
async def delete(id: str, current_user: dict = Depends(require_role("HRD", "Admin"))):
    await prisma.performancereview.delete(where={"id": id})
    return {"message": "Dihapus"}