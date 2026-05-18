from fastapi import APIRouter, HTTPException, Depends, Form
from app.database import prisma
from app.middleware.auth import get_current_user, require_role

router = APIRouter(prefix="/api/training", tags=["training"])


@router.post("")
async def create(
    title: str = Form(...),
    description: str = Form(""),
    trainer: str = Form(""),
    date_start: str = Form(""),
    date_end: str = Form(""),
    current_user: dict = Depends(require_role("HRD", "Admin")),
):
    t = await prisma.trainingprogram.create(data={
        "title": title, "description": description, "trainer": trainer,
        "date_start": date_start, "date_end": date_end, "created_by": current_user["id"],
    })
    return {"id": t.id, "title": t.title, "status": t.status, "created_at": str(t.created_at)}


@router.get("")
async def list_all():
    items = await prisma.trainingprogram.find_many(order={"created_at": "desc"})
    return {"data": [{"id": i.id, "title": i.title, "description": i.description, "trainer": i.trainer, "date_start": i.date_start, "date_end": i.date_end, "status": i.status, "created_at": str(i.created_at)} for i in items]}


@router.put("/{id}")
async def update_status(id: str, status: str = Form(...), current_user: dict = Depends(require_role("HRD", "Admin"))):
    t = await prisma.trainingprogram.find_unique(where={"id": id})
    if not t: raise HTTPException(status_code=404, detail="Tidak ditemukan")
    await prisma.trainingprogram.update(where={"id": id}, data={"status": status})
    return {"message": f"Status: {status}"}


@router.delete("/{id}")
async def delete(id: str, current_user: dict = Depends(require_role("HRD", "Admin"))):
    await prisma.trainingprogram.delete(where={"id": id})
    return {"message": "Dihapus"}