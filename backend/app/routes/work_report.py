from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form, Query
from typing import Optional
from fastapi.responses import FileResponse
from datetime import datetime
from pathlib import Path
from app.database import prisma
from app.middleware.auth import get_current_user, require_role

router = APIRouter(prefix="/api/work-reports", tags=["work_reports"])

UPLOAD_DIR = Path("uploads/reports")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


@router.post("")
async def submit_report(
    content: str = Form(...),
    file: Optional[UploadFile] = File(None),
    current_user: dict = Depends(get_current_user),
):
    employee = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not employee:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    attachment_url = ""
    if file and file.filename:
        ext = Path(file.filename).suffix.lower()
        if ext not in (".jpg", ".jpeg", ".png", ".pdf"):
            raise HTTPException(status_code=400, detail="Format tidak didukung")
        filename = f"{employee.id}_{datetime.now().strftime('%Y%m%d%H%M%S')}{ext}"
        filepath = UPLOAD_DIR / filename
        content_bytes = await file.read()
        filepath.write_bytes(content_bytes)
        attachment_url = f"/api/work-reports/files/{filename}"

    report = await prisma.workreport.create(
        data={
            "employee_id": employee.id,
            "content": content,
            "attachment": attachment_url,
        }
    )

    return {
        "id": report.id,
        "content": report.content,
        "attachment": report.attachment,
        "created_at": str(report.created_at),
        "employee_name": employee.full_name,
    }


@router.get("")
async def list_reports(
    current_user: dict = Depends(get_current_user),
    page: int = 1,
    limit: int = 10,
):
    employee = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not employee:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    total = await prisma.workreport.count(where={"employee_id": employee.id})
    items = await prisma.workreport.find_many(
        where={"employee_id": employee.id},
        order={"created_at": "desc"},
        skip=(page - 1) * limit,
        take=limit,
    )

    return {
        "data": [
            {
                "id": i.id,
                "content": i.content,
                "attachment": i.attachment,
                "feedback": getattr(i, "feedback", "") or "",
                "created_at": str(i.created_at),
                "employee_name": employee.full_name,
            }
            for i in items
        ],
        "page": page,
        "limit": limit,
        "total": total,
    }


@router.get("/all")
async def list_all_reports(
    employee_id: Optional[str] = Query(None),
    page: int = 1,
    limit: int = 20,
    current_user: dict = Depends(require_role("HRD", "Admin")),
):
    where = {}
    if employee_id:
        where["employee_id"] = employee_id

    total = await prisma.workreport.count(where=where)
    items = await prisma.workreport.find_many(
        where=where,
        order={"created_at": "desc"},
        skip=(page - 1) * limit,
        take=limit,
        include={"employee": True},
    )

    return {
        "data": [
            {"id": i.id, "content": i.content, "attachment": i.attachment, "feedback": getattr(i, "feedback", "") or "",
             "created_at": str(i.created_at),
             "employee_name": i.employee.full_name if i.employee else "-", "employee_id": i.employee_id}
            for i in items
        ],
        "page": page, "limit": limit, "total": total,
    }


@router.put("/{report_id}/feedback")
async def add_feedback(
    report_id: str,
    feedback: str = Form(...),
    current_user: dict = Depends(require_role("HRD", "Admin")),
):
    report = await prisma.workreport.find_unique(where={"id": report_id})
    if not report:
        raise HTTPException(status_code=404, detail="Laporan tidak ditemukan")

    updated = await prisma.workreport.update(
        where={"id": report_id},
        data={"feedback": feedback, "reviewed_by": current_user["id"]},
    )

    from app.routes.notification import create_notification
    emp = await prisma.employee.find_unique(where={"id": updated.employee_id})
    if emp:
        await create_notification(
            user_id=emp.user_id,
            title="Feedback Laporan Kinerja",
            message=f"Atasan memberikan feedback pada laporan Anda.",
            notif_type="info",
            link="/pegawai/kinerja",
        )

    return {"message": "Feedback berhasil disimpan", "id": updated.id, "feedback": updated.feedback}


@router.get("/files/{filename}")
async def get_file(filename: str):
    from fastapi.responses import FileResponse
    filepath = UPLOAD_DIR / filename
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="File tidak ditemukan")
    return FileResponse(filepath)