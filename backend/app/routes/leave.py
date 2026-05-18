from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form, Query
from fastapi.responses import FileResponse
from typing import Optional
from datetime import datetime, date as dt_date
from pathlib import Path
from app.database import prisma
from app.middleware.auth import get_current_user, require_role
from app.config import settings
from app.routes.notification import create_notification

router = APIRouter(prefix="/api/leaves", tags=["leaves"])

UPLOAD_DIR = Path("uploads/leaves")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

LEAVE_TYPES = {
    "cuti_tahunan": "Cuti Tahunan",
    "cuti_menikah": "Cuti Menikah",
    "cuti_melahirkan": "Cuti Melahirkan",
    "izin": "Izin",
    "sakit": "Sakit",
    "lembur": "Lembur (Overtime)",
    "reimbursement": "Reimbursement",
}


@router.post("")
async def submit_leave(
    type: str = Form(...),
    start_date: str = Form(...),
    end_date: Optional[str] = Form(None),
    reason: str = Form(...),
    amount: float = Form(0),
    file: Optional[UploadFile] = File(None),
    current_user: dict = Depends(get_current_user),
):
    employee = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not employee:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    if type not in LEAVE_TYPES:
        raise HTTPException(status_code=400, detail=f"Tipe tidak valid. Pilih: {', '.join(LEAVE_TYPES.keys())}")

    attachment_url = ""
    if file and file.filename:
        ext = Path(file.filename).suffix.lower()
        if ext not in (".jpg", ".jpeg", ".png", ".pdf"):
            raise HTTPException(status_code=400, detail="Format file tidak didukung (JPG/PNG/PDF)")
        filename = f"{employee.id}_{datetime.now().strftime('%Y%m%d%H%M%S')}{ext}"
        filepath = UPLOAD_DIR / filename
        content = await file.read()
        filepath.write_bytes(content)
        attachment_url = f"/api/leaves/files/{filename}"

    leave = await prisma.leaverequest.create(
        data={
            "employee_id": employee.id,
            "type": type,
            "start_date": start_date,
            "end_date": end_date,
            "reason": reason,
            "amount": amount,
            "attachment": attachment_url,
        }
    )

    # Notify all HRD users
    hrd_users = await prisma.user.find_many(where={"role": "HRD", "is_active": True})
    type_label = LEAVE_TYPES.get(type, type)
    for h in hrd_users:
        await create_notification(
            user_id=h.id,
            title=f"Pengajuan Baru: {type_label}",
            message=f"{employee.full_name} mengajukan {type_label} — '{reason[:60]}'",
            notif_type="info",
            link="/hrd/pengajuan",
        )

    return {
        "id": leave.id,
        "type": leave.type,
        "type_label": LEAVE_TYPES.get(leave.type, leave.type),
        "start_date": leave.start_date,
        "end_date": leave.end_date,
        "reason": leave.reason,
        "amount": leave.amount,
        "attachment": leave.attachment,
        "status": leave.status,
        "notes": leave.notes,
        "created_at": str(leave.created_at),
        "employee_name": employee.full_name,
    }


@router.get("/quota")
async def leave_quota(
    employee_id: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user),
):
    """Cuti tahunan: 12 hari per tahun. Hitung sisa berdasarkan approved."""
    emp_id = employee_id
    if not emp_id:
        if current_user["role"] in ("HRD", "Admin") and not employee_id:
            return {"message": "Gunakan ?employee_id= untuk cek kuota karyawan"}
        emp = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
        if not emp:
            raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")
        emp_id = emp.id

    year = str(datetime.now().year)
    used = await prisma.leaverequest.find_many(
        where={
            "employee_id": emp_id,
            "status": "approved",
            "type": "cuti_tahunan",
            "start_date": {"startsWith": year},
        }
    )

    total_days = 0
    for leave in used:
        from datetime import date as dt_date, timedelta
        s = dt_date.fromisoformat(leave.start_date)
        e = dt_date.fromisoformat(leave.end_date or leave.start_date)
        total_days += (e - s).days + 1

    quota = 12
    remaining = max(0, quota - total_days)

    return {
        "quota_total": quota,
        "used": total_days,
        "remaining": remaining,
        "year": year,
    }


@router.get("/files/{filename}")
async def get_attachment(filename: str):
    filepath = UPLOAD_DIR / filename
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="File tidak ditemukan")
    return FileResponse(filepath)


@router.get("")
async def list_leaves(
    current_user: dict = Depends(get_current_user),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=50),
):
    employee = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not employee:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    total = await prisma.leaverequest.count(where={"employee_id": employee.id})
    items = await prisma.leaverequest.find_many(
        where={"employee_id": employee.id},
        order={"created_at": "desc"},
        skip=(page - 1) * limit,
        take=limit,
    )

    return {
        "data": [
            {
                "id": i.id,
                "type": i.type,
                "type_label": LEAVE_TYPES.get(i.type, i.type),
                "start_date": i.start_date,
                "end_date": i.end_date,
                "reason": i.reason,
                "amount": i.amount,
                "attachment": i.attachment,
                "status": i.status,
                "notes": i.notes,
                "created_at": str(i.created_at),
                "employee_name": employee.full_name,
            }
            for i in items
        ],
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": max(1, (total + limit - 1) // limit),
    }


@router.get("/all")
async def list_all_leaves(
    current_user: dict = Depends(require_role("HRD", "Admin")),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    where = {}
    if status:
        where["status"] = status

    total = await prisma.leaverequest.count(where=where)
    items = await prisma.leaverequest.find_many(
        where=where,
        order={"created_at": "desc"},
        skip=(page - 1) * limit,
        take=limit,
        include={"employee": True},
    )

    return {
        "data": [
            {
                "id": i.id,
                "employee_id": i.employee_id,
                "employee_name": i.employee.full_name if i.employee else "-",
                "nip": i.employee.nip if i.employee else "-",
                "department": i.employee.department if i.employee else "-",
            "type": i.type,
            "type_label": LEAVE_TYPES.get(i.type, i.type),
            "start_date": i.start_date,
            "end_date": i.end_date,
            "reason": i.reason,
            "amount": i.amount,
            "attachment": i.attachment,
            "status": i.status,
            "notes": i.notes,
            "created_at": str(i.created_at),
        }
        for i in items
    ],
    "page": page,
    "limit": limit,
    "total": total,
    "total_pages": max(1, (total + limit - 1) // limit),
}


@router.get("/quota")
async def get_leave_quota(current_user: dict = Depends(get_current_user)):
    employee = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not employee:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    total_cuti = 12

    year = str(datetime.now().year)
    used_leaves = await prisma.leaverequest.find_many(
        where={
            "employee_id": employee.id,
            "type": "cuti_tahunan",
            "status": "approved",
            "start_date": {"startsWith": year},
        }
    )

    used_days = 0
    for leave in used_leaves:
        s = dt_date.fromisoformat(leave.start_date)
        e = dt_date.fromisoformat(leave.end_date or leave.start_date)
        used_days += (e - s).days + 1

    pending = await prisma.leaverequest.count(
        where={"employee_id": employee.id, "status": "pending"}
    )

    leaves = await prisma.leaverequest.find_many(
        where={"employee_id": employee.id},
        order={"created_at": "desc"},
        take=5,
    )

    return {
        "total_cuti": total_cuti,
        "used_cuti": used_days,
        "remaining_cuti": max(0, total_cuti - used_days),
        "pending_count": pending,
        "recent": [
            {
                "id": l.id,
                "type": LEAVE_TYPES.get(l.type, l.type),
                "start_date": l.start_date,
                "end_date": l.end_date,
                "status": l.status,
                "created_at": str(l.created_at),
            }
            for l in leaves
        ],
    }


@router.put("/{leave_id}")
async def update_leave_status(
    leave_id: str,
    status: str = Form(...),
    notes: Optional[str] = Form(None),
    current_user: dict = Depends(require_role("HRD", "Admin")),
):
    if status not in ("approved", "rejected"):
        raise HTTPException(status_code=400, detail="Status harus approved atau rejected")

    leave = await prisma.leaverequest.find_unique(where={"id": leave_id})
    if not leave:
        raise HTTPException(status_code=404, detail="Pengajuan tidak ditemukan")

    # HRD cannot approve their own or other HRD's leave — only Admin can
    requester_emp = await prisma.employee.find_unique(where={"id": leave.employee_id})
    if requester_emp:
        requester_user = await prisma.user.find_unique(where={"id": requester_emp.user_id})
        if requester_user and requester_user.role == "HRD" and current_user["role"] == "HRD":
            raise HTTPException(status_code=403, detail="Cuti HRD hanya dapat di-approve oleh Admin")

    updated = await prisma.leaverequest.update(
        where={"id": leave_id},
        data={
            "status": status,
            "approved_by": current_user["id"],
            "notes": notes,
        },
    )

    # Notify employee
    emp = await prisma.employee.find_unique(where={"id": leave.employee_id})
    if emp:
        type_label = LEAVE_TYPES.get(leave.type, leave.type)
        await create_notification(
            user_id=emp.user_id,
            title=f"Pengajuan {type_label} {'Disetujui' if status == 'approved' else 'Ditolak'}",
            message=f"Pengajuan {type_label} Anda telah {'disetujui' if status == 'approved' else 'ditolak'} oleh HRD.",
            notif_type="success" if status == "approved" else "warning",
            link="/pegawai/pengajuan",
        )

    return {
        "id": updated.id,
        "status": updated.status,
        "notes": updated.notes,
        "message": f"Pengajuan telah {'disetujui' if status == 'approved' else 'ditolak'}",
    }


@router.get("/team-calendar")
async def team_calendar(
    month: str = Query(..., description="YYYY-MM"),
    current_user: dict = Depends(get_current_user),
):
    """Returns approved leaves grouped by date for team calendar view"""
    year, m = month.split("-")
    month_start = f"{month}-01"
    if m == "12":
        month_end = f"{int(year) + 1}-01-01"
    else:
        month_end = f"{year}-{int(m) + 1:02d}-01"

    leaves = await prisma.leaverequest.find_many(
        where={
            "status": "approved",
            "type": {"in": ["cuti_tahunan", "cuti_menikah", "cuti_melahirkan", "izin", "sakit"]},
            "OR": [
                {"start_date": {"gte": month_start, "lt": month_end}},
                {"end_date": {"gte": month_start, "lt": month_end}},
            ],
        },
        include={"employee": True},
        order={"start_date": "asc"},
    )

    calendar: dict = {}
    for leave in leaves:
        emp = leave.employee
        name = emp.full_name if emp else "-"
        dept = emp.department if emp else "-"
        start = leave.start_date
        end = leave.end_date or leave.start_date

        from datetime import date as dt_date, timedelta
        s = dt_date.fromisoformat(start)
        e = dt_date.fromisoformat(end)
        d = s
        while d <= e:
            key = d.isoformat()
            if d.month == int(m):
                if key not in calendar:
                    calendar[key] = []
                calendar[key].append({
                    "leave_id": leave.id,
                    "employee_name": name,
                    "department": dept,
                    "type": leave.type,
                    "reason": leave.reason[:80],
                })
            d += timedelta(days=1)

    return {
        "month": month,
        "days": calendar,
        "total_leaves": len(leaves),
    }