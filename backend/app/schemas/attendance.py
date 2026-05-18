from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class ClockOutRequest(BaseModel):
    notes: Optional[str] = None


class AttendanceResponse(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    nip: str
    department: str
    clock_in: str
    clock_out: Optional[str] = None
    status: str
    date: str
    duration_minutes: Optional[float] = None
    notes: Optional[str] = None
    created_at: str

    @staticmethod
    def from_record(record, employee) -> dict:
        duration = None
        if record.clock_out:
            delta = record.clock_out - record.clock_in
            duration = round(delta.total_seconds() / 60, 2)

        return {
            "id": record.id,
            "employee_id": record.employee_id,
            "employee_name": employee.full_name,
            "nip": employee.nip,
            "department": employee.department,
            "clock_in": str(record.clock_in),
            "clock_out": str(record.clock_out) if record.clock_out else None,
            "status": record.status,
            "date": record.date,
            "duration_minutes": duration,
            "notes": getattr(record, "notes", None),
            "created_at": str(record.created_at),
        }


class AttendanceFilter(BaseModel):
    employee_id: Optional[str] = None
    department: Optional[str] = None
    status: Optional[str] = None
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    month: Optional[str] = None  # YYYY-MM
    page: int = 1
    limit: int = 20


class WorkScheduleCreate(BaseModel):
    name: str
    start_time: str  # "08:00"
    end_time: str    # "17:00"
    tolerance_minutes: int = 15


class WorkScheduleUpdate(BaseModel):
    name: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    tolerance_minutes: Optional[int] = None
    is_active: Optional[bool] = None


class WorkScheduleResponse(BaseModel):
    id: str
    name: str
    start_time: str
    end_time: str
    tolerance_minutes: int
    is_active: bool
    created_at: str
    updated_at: str

    @staticmethod
    def from_schedule(schedule) -> dict:
        return {
            "id": schedule.id,
            "name": schedule.name,
            "start_time": schedule.start_time,
            "end_time": schedule.end_time,
            "tolerance_minutes": schedule.tolerance_minutes,
            "is_active": schedule.is_active,
            "created_at": str(schedule.created_at),
            "updated_at": str(schedule.updated_at),
        }
