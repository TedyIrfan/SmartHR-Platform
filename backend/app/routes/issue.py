from fastapi import APIRouter, HTTPException, Depends, Form
from app.database import prisma
from app.middleware.auth import get_current_user, require_role

router = APIRouter(prefix="/api/issues", tags=["issues"])


@router.post("")
async def create(
    title: str = Form(...),
    description: str = Form(""),
    employee_id: str = Form(""),
    current_user: dict = Depends(require_role("HRD", "Admin")),
):
    data = {"title": title, "description": description, "reported_by": current_user["id"]}
    if employee_id:
        data["employee_id"] = employee_id
    i = await prisma.issue.create(data=data)
    return {"id": i.id, "title": i.title, "status": i.status, "created_at": str(i.created_at)}


@router.get("")
async def list_all():
    items = await prisma.issue.find_many(order={"created_at": "desc"}, include={"employee": True})
    return {"data": [
        {
            "id": i.id, "title": i.title, "description": i.description, "status": i.status,
            "employee_id": getattr(i, "employee_id", ""),
            "employee_name": i.employee.full_name if i.employee else None,
            "created_at": str(i.created_at),
        }
        for i in items
    ]}


@router.put("/{id}")
async def update_status(id: str, status: str = Form(...), current_user: dict = Depends(require_role("HRD", "Admin"))):
    await prisma.issue.update(where={"id": id}, data={"status": status})
    return {"message": f"Status: {status}"}


@router.delete("/{id}")
async def delete(id: str, current_user: dict = Depends(require_role("HRD", "Admin"))):
    await prisma.issue.delete(where={"id": id})
    return {"message": "Dihapus"}