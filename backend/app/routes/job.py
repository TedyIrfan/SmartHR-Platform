from fastapi import APIRouter, HTTPException, Depends, Form
from typing import Optional
from app.database import prisma
from app.middleware.auth import get_current_user, require_role

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


@router.post("")
async def create_job(
    title: str = Form(...),
    department: str = Form(...),
    description: str = Form(...),
    requirements: str = Form(""),
    current_user: dict = Depends(require_role("HRD", "Admin")),
):
    job = await prisma.jobposting.create(
        data={
            "title": title,
            "department": department,
            "description": description,
            "requirements": requirements,
            "created_by": current_user["id"],
        }
    )
    return {"id": job.id, "title": job.title, "department": job.department, "description": job.description, "requirements": job.requirements, "status": job.status, "created_at": str(job.created_at)}


@router.get("")
async def list_jobs():
    jobs = await prisma.jobposting.find_many(order={"created_at": "desc"})
    return {
        "data": [
            {"id": j.id, "title": j.title, "department": j.department, "description": j.description, "requirements": j.requirements, "status": j.status, "created_at": str(j.created_at)}
            for j in jobs
        ]
    }


@router.put("/{job_id}")
async def update_job(job_id: str, status: str = Form(...), current_user: dict = Depends(require_role("HRD", "Admin"))):
    job = await prisma.jobposting.find_unique(where={"id": job_id})
    if not job: raise HTTPException(status_code=404, detail="Lowongan tidak ditemukan")
    updated = await prisma.jobposting.update(where={"id": job_id}, data={"status": status})
    return {"id": updated.id, "status": updated.status, "message": f"Status: {status}"}


@router.delete("/{job_id}")
async def delete_job(job_id: str, current_user: dict = Depends(require_role("HRD", "Admin"))):
    await prisma.jobposting.delete(where={"id": job_id})
    return {"message": "Lowongan dihapus"}