from fastapi import APIRouter, HTTPException, Depends, Query
from datetime import datetime, timedelta
from typing import Optional
from pydantic import BaseModel
from app.database import prisma
from app.schemas.attendance import (
    ClockOutRequest,
    AttendanceResponse,
    AttendanceFilter,
    WorkScheduleCreate,
    WorkScheduleUpdate,
    WorkScheduleResponse,
)
from app.middleware.auth import get_current_user, require_role

router = APIRouter(prefix="/api/attendance", tags=["attendance"])


async def _get_active_schedule(department: Optional[str] = None):
    """Get active schedule for a department (or company-wide fallback)."""
    # Try department-specific first
    if department:
        schedule = await prisma.workschedule.find_first(
            where={"department": department, "is_active": True}
        )
        if schedule:
            return {
                "start_time": schedule.start_time,
                "end_time": schedule.end_time,
                "tolerance_minutes": schedule.tolerance_minutes,
            }
    
    # Fallback to company-wide
    schedule = await prisma.workschedule.find_first(
        where={"department": "", "is_active": True}
    )
    if not schedule:
        schedule = await prisma.workschedule.find_first()
    if not schedule:
        return {"start_time": "08:00", "end_time": "17:00", "tolerance_minutes": 15}
    return {
        "start_time": schedule.start_time,
        "end_time": schedule.end_time,
        "tolerance_minutes": schedule.tolerance_minutes,
    }


def _get_today_str() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def _is_late(schedule_start: str, tolerance: int) -> bool:
    now = datetime.now()
    h, m = map(int, schedule_start.split(":"))
    deadline = now.replace(hour=h, minute=m, second=0, microsecond=0) + timedelta(minutes=tolerance)
    return now > deadline


def _is_past_end_time(schedule_end: str) -> bool:
    now = datetime.now()
    h, m = map(int, schedule_end.split(":"))
    end = now.replace(hour=h, minute=m, second=0, microsecond=0)
    return now > end


@router.post("/clock-in", response_model=dict)
async def clock_in(current_user: dict = Depends(get_current_user)):
    employee = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not employee:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    today = _get_today_str()

    existing = await prisma.attendancerecord.find_first(
        where={
            "employee_id": employee.id,
            "date": today,
        }
    )
    if existing:
        raise HTTPException(status_code=400, detail="Anda sudah absen masuk hari ini")

    schedule = await _get_active_schedule(employee.department)

    if _is_past_end_time(schedule["end_time"]):
        raise HTTPException(
            status_code=400,
            detail=f"Jam kerja sudah berakhir ({schedule['end_time']}). Silakan absen besok."
        )

    status = "late" if _is_late(schedule["start_time"], schedule["tolerance_minutes"]) else "present"

    record = await prisma.attendancerecord.create(
        data={
            "employee_id": employee.id,
            "clock_in": datetime.now(),
            "status": status,
            "date": today,
        }
    )

    return AttendanceResponse.from_record(record, employee)


@router.post("/clock-out", response_model=dict)
async def clock_out(
    body: ClockOutRequest,
    current_user: dict = Depends(get_current_user),
):
    employee = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not employee:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    today = _get_today_str()

    record = await prisma.attendancerecord.find_first(
        where={
            "employee_id": employee.id,
            "date": today,
        }
    )
    if not record:
        raise HTTPException(status_code=400, detail="Anda belum absen masuk hari ini")

    if record.clock_out:
        raise HTTPException(status_code=400, detail="Anda sudah absen keluar hari ini")

    update_data = {"clock_out": datetime.now()}
    if body.notes:
        update_data["notes"] = body.notes

    updated = await prisma.attendancerecord.update(
        where={"id": record.id},
        data=update_data,
    )

    return AttendanceResponse.from_record(updated, employee)


@router.get("/my-report", response_model=dict)
async def my_report(
    month: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(31, ge=1, le=365),
    current_user: dict = Depends(get_current_user),
):
    employee = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not employee:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    where = {"employee_id": employee.id}

    if month:
        where["date"] = {"startsWith": month}

    skip = (page - 1) * limit

    records = await prisma.attendancerecord.find_many(
        where=where,
        skip=skip,
        take=limit,
        order={"date": "desc"},
    )

    total = await prisma.attendancerecord.count(where=where)

    items = [AttendanceResponse.from_record(r, employee) for r in records]

    return {
        "data": items,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": (total + limit - 1) // limit if total > 0 else 0,
    }


@router.get("/report", response_model=dict)
async def attendance_report(
    employee_id: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    month: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    where = {}

    if employee_id:
        where["employee_id"] = employee_id
    if status:
        where["status"] = status
    if month:
        where["date"] = {"startsWith": month}

    if date_from or date_to:
        date_filter = {}
        if date_from:
            date_filter["gte"] = date_from
        if date_to:
            date_filter["lte"] = date_to
        if date_filter:
            where["date"] = date_filter

    # Filter by department via employee relation
    if department:
        dept_employees = await prisma.employee.find_many(
            where={"department": department},
        )
        dept_ids = [e.id for e in dept_employees]
        if dept_ids:
            where["employee_id"] = {"in": dept_ids}
        else:
            where["employee_id"] = "none"

    skip = (page - 1) * limit

    records = await prisma.attendancerecord.find_many(
        where=where,
        skip=skip,
        take=limit,
        order={"date": "desc"},
        include={"employee": True},
    )

    total = await prisma.attendancerecord.count(where=where)

    items = [AttendanceResponse.from_record(r, r.employee) for r in records]

    return {
        "data": items,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": (total + limit - 1) // limit if total > 0 else 0,
    }


@router.get("/absent-today", response_model=dict)
async def absent_today(current_user: dict = Depends(require_role("Admin", "HRD"))):
    today = _get_today_str()

    active_employees = await prisma.employee.find_many(
        where={"status": "active"},
    )

    today_records = await prisma.attendancerecord.find_many(
        where={"date": today},
    )
    present_ids = {r.employee_id for r in today_records}

    absent = [
        {
            "employee_id": emp.id,
            "full_name": emp.full_name,
            "nip": emp.nip,
            "department": emp.department,
        }
        for emp in active_employees
        if emp.id not in present_ids
    ]

    return {
        "date": today,
        "total_absent": len(absent),
        "absent_employees": absent,
    }


@router.post("/mark-absent", response_model=dict)
async def mark_absent_today(current_user: dict = Depends(require_role("Admin", "HRD"))):
    today = _get_today_str()
    schedule = await _get_active_schedule()
    h, m = map(int, schedule["start_time"].split(":"))
    now = datetime.now()
    schedule_dt = now.replace(hour=h, minute=m, second=0, microsecond=0)

    active_employees = await prisma.employee.find_many(where={"status": "active"})
    today_records = await prisma.attendancerecord.find_many(where={"date": today})
    present_ids = {r.employee_id for r in today_records}

    created = 0
    for emp in active_employees:
        if emp.id not in present_ids:
            await prisma.attendancerecord.create(
                data={
                    "employee_id": emp.id,
                    "clock_in": schedule_dt,
                    "status": "absent",
                    "date": today,
                    "notes": "Auto-generated: tidak hadir",
                }
            )
            created += 1

    return {
        "date": today,
        "message": f"{created} karyawan ditandai absent",
        "total_marked": created,
    }


@router.get("/schedule", response_model=list)
async def get_schedules(current_user: dict = Depends(get_current_user)):
    schedules = await prisma.workschedule.find_many(order={"created_at": "desc"})
    return [WorkScheduleResponse.from_schedule(s) for s in schedules]


@router.post("/schedule", response_model=dict)
async def create_schedule(
    body: WorkScheduleCreate,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    schedule = await prisma.workschedule.create(
        data={
            "name": body.name,
            "start_time": body.start_time,
            "end_time": body.end_time,
            "tolerance_minutes": body.tolerance_minutes,
        }
    )
    return WorkScheduleResponse.from_schedule(schedule)


@router.put("/schedule/{schedule_id}", response_model=dict)
async def update_schedule(
    schedule_id: str,
    body: WorkScheduleUpdate,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    existing = await prisma.workschedule.find_unique(where={"id": schedule_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Jadwal tidak ditemukan")

    update_data = {}
    if body.name is not None:
        update_data["name"] = body.name
    if body.start_time is not None:
        update_data["start_time"] = body.start_time
    if body.end_time is not None:
        update_data["end_time"] = body.end_time
    if body.tolerance_minutes is not None:
        update_data["tolerance_minutes"] = body.tolerance_minutes
    if body.is_active is not None:
        update_data["is_active"] = body.is_active

    updated = await prisma.workschedule.update(
        where={"id": schedule_id},
        data=update_data,
    )
    return WorkScheduleResponse.from_schedule(updated)


@router.delete("/schedule/{schedule_id}")
async def delete_schedule(
    schedule_id: str,
    current_user: dict = Depends(require_role("Admin")),
):
    existing = await prisma.workschedule.find_unique(where={"id": schedule_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Jadwal tidak ditemukan")

    await prisma.workschedule.delete(where={"id": schedule_id})
    return {"message": "Jadwal berhasil dihapus"}


class AttendanceEditRequest(BaseModel):
    clock_in: Optional[str] = None
    clock_out: Optional[str] = None
    status: Optional[str] = None


@router.put("/record/{record_id}")
async def edit_attendance(
    record_id: str,
    body: AttendanceEditRequest,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    record = await prisma.attendancerecord.find_unique(where={"id": record_id})
    if not record:
        raise HTTPException(status_code=404, detail="Data absensi tidak ditemukan")

    update_data = {}
    if body.clock_in is not None:
        update_data["clock_in"] = datetime.fromisoformat(body.clock_in)
    if body.clock_out is not None:
        update_data["clock_out"] = datetime.fromisoformat(body.clock_out) if body.clock_out else None
    if body.status is not None:
        if body.status not in ("present", "late", "absent"):
            raise HTTPException(status_code=400, detail="Status: present/late/absent")
        update_data["status"] = body.status

    if not update_data:
        raise HTTPException(status_code=400, detail="Tidak ada data yang diubah")

    updated = await prisma.attendancerecord.update(where={"id": record_id}, data=update_data)
    return {"id": updated.id, "status": updated.status, "message": "Data absensi diperbarui"}


@router.delete("/today")
async def delete_today_attendance(current_user: dict = Depends(get_current_user)):
    employee = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not employee:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    today = _get_today_str()
    record = await prisma.attendancerecord.find_first(
        where={"employee_id": employee.id, "date": today}
    )
    if record:
        await prisma.attendancerecord.delete(where={"id": record.id})
        return {"message": "Absensi hari ini dihapus"}
    return {"message": "Tidak ada absensi hari ini"}
