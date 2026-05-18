from fastapi import APIRouter, HTTPException, Depends, Query
from datetime import datetime, timedelta
from typing import Optional
from pydantic import BaseModel
from app.database import prisma
from app.schemas.payroll import (
    SalaryCreate,
    SalaryUpdate,
    SalaryResponse,
    PayrollCalculateRequest,
    PayrollCalculateBulkRequest,
    PayrollUpdate,
    PayrollResponse,
)
from app.middleware.auth import get_current_user, require_role
from app.services.tax_calculator import calculate_pph21
from app.services.sop_extraction_service import get_active_payroll_rule

router = APIRouter(prefix="/api", tags=["payroll"])

# Default constants (fallback if no SOP rules in DB)
DEFAULT_NORMAL_HOURS_PER_DAY = 8
DEFAULT_OVERTIME_RATE_1 = 1.5
DEFAULT_OVERTIME_RATE_2 = 2.0
BPJS_JHT_RATE = 0.02
BPJS_JP_RATE = 0.01
BPJS_KESEHATAN_RATE = 0.01
BPJS_KESEHATAN_CAP = 12_000_000
DEFAULT_HOURS_PER_MONTH = 173


def _parse_time(time_str: str) -> tuple[int, int]:
    h, m = map(int, time_str.split(":"))
    return h, m


async def _calculate_overtime(
    employee_id: str,
    period: str,
    base_salary: float,
    rules: dict = None,
) -> dict:
    """Calculate overtime using SOP-driven rules (or defaults)."""
    # Use rules from DB or fall back to defaults
    hours_per_month = rules.get("hourly_rate_divisor", DEFAULT_HOURS_PER_MONTH) if rules else DEFAULT_HOURS_PER_MONTH
    normal_hours = rules.get("normal_hours_per_day", DEFAULT_NORMAL_HOURS_PER_DAY) if rules else DEFAULT_NORMAL_HOURS_PER_DAY
    ot_rate_1 = rules.get("overtime_rate_1", DEFAULT_OVERTIME_RATE_1) if rules else DEFAULT_OVERTIME_RATE_1
    ot_rate_2 = rules.get("overtime_rate_2", DEFAULT_OVERTIME_RATE_2) if rules else DEFAULT_OVERTIME_RATE_2
    
    hourly_rate = base_salary / hours_per_month

    year, month = period.split("-")

    month_start = f"{period}-01"
    if month == "12":
        month_end = f"{int(year) + 1}-01-01"
    else:
        month_end = f"{year}-{int(month) + 1:02d}-01"

    records = await prisma.attendancerecord.find_many(
        where={
            "employee_id": employee_id,
            "date": {"gte": month_start, "lt": month_end},
        }
    )

    total_hours = 0.0
    total_pay = 0.0

    for r in records:
        if not r.clock_out:
            continue
        delta = r.clock_out - r.clock_in
        duration_hours = delta.total_seconds() / 3600
        overtime = max(0, duration_hours - normal_hours)
        if overtime <= 0:
            continue

        first_hour = min(1.0, overtime) * ot_rate_1
        remaining = max(0.0, overtime - 1.0) * ot_rate_2
        daily_pay = (first_hour + remaining) * hourly_rate
        total_hours += overtime
        total_pay += daily_pay

    return {
        "overtime_hours": round(total_hours, 2),
        "overtime_pay": round(total_pay, 2),
    }


async def _calculate_attendance_penalties(
    employee_id: str,
    period: str,
    rules: dict = None,
) -> dict:
    """Calculate automatic deductions from late & absent attendance records."""
    # Default: no penalties
    potongan_telat = 0
    potongan_alpha = 0
    late_days = 0
    absent_days = 0
    
    if not rules:
        return {
            "late_days": 0,
            "absent_days": 0,
            "potongan_telat": 0,
            "potongan_alpha": 0,
            "total_auto_deductions": 0,
        }
    
    # Get penalty settings from rules
    telat_rate = rules.get("potongan_telat_per_hari", 0) or 0
    alpha_rate = rules.get("potongan_alpha_per_hari", 0) or 0
    max_toleransi = rules.get("max_toleransi_telat_bln", 3) or 3
    
    if telat_rate == 0 and alpha_rate == 0:
        return {
            "late_days": 0,
            "absent_days": 0,
            "potongan_telat": 0,
            "potongan_alpha": 0,
            "total_auto_deductions": 0,
        }
    
    # Query attendance records for this period
    year, month = period.split("-")
    month_start = f"{period}-01"
    if month == "12":
        month_end = f"{int(year) + 1}-01-01"
    else:
        month_end = f"{year}-{int(month) + 1:02d}-01"
    
    records = await prisma.attendancerecord.find_many(
        where={
            "employee_id": employee_id,
            "date": {"gte": month_start, "lt": month_end},
        }
    )
    
    # Count late and absent days
    for r in records:
        if r.status == "late":
            late_days += 1
        elif r.status == "absent":
            absent_days += 1
    
    # Calculate penalties
    # Late: first N times are tolerated, after that charged
    chargeable_late = max(0, late_days - max_toleransi)
    potongan_telat = chargeable_late * telat_rate
    
    # Absent: always charged
    potongan_alpha = absent_days * alpha_rate
    
    return {
        "late_days": late_days,
        "absent_days": absent_days,
        "chargeable_late_days": chargeable_late,
        "potongan_telat": round(potongan_telat, 2),
        "potongan_alpha": round(potongan_alpha, 2),
        "total_auto_deductions": round(potongan_telat + potongan_alpha, 2),
    }


# ── Salary Master ────────────────────────────────────────────

@router.post("/salary", response_model=dict)
async def create_salary(
    body: SalaryCreate,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    existing = await prisma.salary.find_unique(where={"employee_id": body.employee_id})
    if existing:
        raise HTTPException(status_code=400, detail="Data gaji untuk karyawan ini sudah ada")

    employee = await prisma.employee.find_unique(where={"id": body.employee_id})
    if not employee:
        raise HTTPException(status_code=404, detail="Karyawan tidak ditemukan")

    salary = await prisma.salary.create(
        data={
            "employee_id": body.employee_id,
            "base_salary": body.base_salary,
            "fixed_allowance": body.fixed_allowance,
            "ptkp_status": body.ptkp_status,
        }
    )
    return SalaryResponse.from_salary(salary, employee)


@router.get("/salary", response_model=dict)
async def list_salaries(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(require_role("Admin", "Finance", "HRD")),
):
    skip = (page - 1) * limit
    salaries = await prisma.salary.find_many(
        skip=skip,
        take=limit,
        order={"created_at": "desc"},
        include={"employee": True},
    )
    total = await prisma.salary.count()

    items = [SalaryResponse.from_salary(s, s.employee) for s in salaries]

    return {
        "data": items,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": (total + limit - 1) // limit if total > 0 else 0,
    }


@router.get("/salary/pending", response_model=dict)
async def list_pending_salaries(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    skip = (page - 1) * limit
    salaries = await prisma.salary.find_many(
        where={"status": "pending"},
        skip=skip,
        take=limit,
        order={"created_at": "desc"},
        include={"employee": True},
    )
    total = await prisma.salary.count(where={"status": "pending"})

    items = [SalaryResponse.from_salary(s, s.employee) for s in salaries]
    return {
        "data": items,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": (total + limit - 1) // limit if total > 0 else 0,
    }


@router.get("/salary/{employee_id}", response_model=dict)
async def get_salary(
    employee_id: str,
    current_user: dict = Depends(get_current_user),
):
    salary = await prisma.salary.find_unique(
        where={"employee_id": employee_id},
        include={"employee": True},
    )
    if not salary:
        raise HTTPException(status_code=404, detail="Data gaji tidak ditemukan")

    if current_user["role"] == "Employee":
        emp = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
        if not emp or emp.id != employee_id:
            raise HTTPException(status_code=403, detail="Anda hanya bisa melihat gaji sendiri")

    return SalaryResponse.from_salary(salary, salary.employee)


@router.put("/salary/{salary_id}/approve", response_model=dict)
async def approve_salary(
    salary_id: str,
    action: str = Query(..., description="approve or reject"),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    if action not in ("approve", "reject"):
        raise HTTPException(status_code=400, detail="action harus 'approve' atau 'reject'")

    existing = await prisma.salary.find_unique(
        where={"id": salary_id},
        include={"employee": True},
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Data gaji tidak ditemukan")

    if existing.status != "pending":
        raise HTTPException(status_code=400, detail=f"Gaji sudah diproses (status: {existing.status})")

    if current_user["role"] == "Finance" and existing.employee and existing.employee.user_id == current_user["id"]:
        raise HTTPException(status_code=403, detail="Finance tidak bisa menyetujui gaji sendiri. Harus disetujui oleh Admin.")

    new_status = "active" if action == "approve" else "rejected"
    salary = await prisma.salary.update(
        where={"id": salary_id},
        data={"status": new_status},
    )

    from app.routes.notification import create_notification
    from app.services.audit import write_log, get_user_name

    emp = existing.employee
    if emp:
        label = "Disetujui" if action == "approve" else "Ditolak"
        await create_notification(
            user_id=emp.user_id,
            title=f"Gaji: {label}",
            message=f"Data gaji Anda telah {label.lower()} oleh Finance.",
            notif_type="success" if action == "approve" else "warning",
            link="/pegawai/gaji",
        )

    user_name = current_user.get("email", "")
    await write_log(
        action=f"salary_{'approved' if action == 'approve' else 'rejected'}",
        entity_type="salary",
        entity_id=salary_id,
        details={
            "employee": emp.full_name if emp else "-",
            "base_salary": existing.base_salary,
            "fixed_allowance": existing.fixed_allowance,
            "status_before": "pending",
            "status_after": new_status,
            "approved_by": user_name,
        },
        user_id=current_user["id"],
        user_name=user_name,
    )

    return SalaryResponse.from_salary(salary, existing.employee)


@router.put("/salary/{salary_id}", response_model=dict)
async def update_salary(
    salary_id: str,
    body: SalaryUpdate,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    existing = await prisma.salary.find_unique(
        where={"id": salary_id},
        include={"employee": True},
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Data gaji tidak ditemukan")

    update_data = {}
    if body.base_salary is not None:
        update_data["base_salary"] = body.base_salary
    if body.fixed_allowance is not None:
        update_data["fixed_allowance"] = body.fixed_allowance
    if body.ptkp_status is not None:
        update_data["ptkp_status"] = body.ptkp_status

    if not update_data:
        raise HTTPException(status_code=400, detail="Tidak ada data yang diubah")

    salary = await prisma.salary.update(
        where={"id": salary_id},
        data=update_data,
    )
    return SalaryResponse.from_salary(salary, existing.employee)


# ── Payroll Calculation ──────────────────────────────────────

@router.post("/payroll/calculate", response_model=dict)
async def calculate_payroll(
    employee_id: str = Query(...),
    period: str = Query(..., description="YYYY-MM"),
    variable_allowance: float = Query(0.0),
    deductions: float = Query(0.0),
    notes: Optional[str] = Query(None),
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    employee = await prisma.employee.find_unique(where={"id": employee_id})
    if not employee:
        raise HTTPException(status_code=404, detail="Karyawan tidak ditemukan")

    salary = await prisma.salary.find_unique(where={"employee_id": employee_id})
    if not salary:
        raise HTTPException(status_code=400, detail="Data gaji karyawan belum diatur. Buat dulu di /api/salary")
    if salary.status != "active":
        raise HTTPException(status_code=400, detail=f"Gaji karyawan belum disetujui Finance (status: {salary.status})")

    gross_monthly = salary.base_salary + salary.fixed_allowance + variable_allowance

    # Get SOP-driven rules for this employee's department
    rules = await get_active_payroll_rule(employee.department)

    overtime = await _calculate_overtime(employee_id, period, salary.base_salary, rules)
    
    # Calculate automatic deductions from attendance (late & absent)
    attendance_penalties = await _calculate_attendance_penalties(employee_id, period, rules)
    auto_deductions = attendance_penalties["total_auto_deductions"]
    total_deductions = round(deductions + auto_deductions, 2)

    bpjs_base = min(salary.base_salary, BPJS_KESEHATAN_CAP)
    bpjs_jht = round(salary.base_salary * BPJS_JHT_RATE, 2)
    bpjs_jp = round(salary.base_salary * BPJS_JP_RATE, 2)
    bpjs_kesehatan = round(bpjs_base * BPJS_KESEHATAN_RATE, 2)

    # Use TER method (Jan-Nov) or yearly reconciliation (Dec)
    month = int(period.split("-")[1])
    tax_scheme = rules.get("tax_scheme", "gross") if rules else "gross"
    
    if month < 12:
        pph21_result = calculate_pph21(
            bruto_monthly=gross_monthly,
            ptkp_status=salary.ptkp_status,
            month=month,
            tax_scheme=tax_scheme,
        )
        pph21 = pph21_result["monthly_pph21"]
    else:
        # For December, we need yearly data - for now fallback to monthly TER
        # In production, this should query cumulative data from Payroll table
        pph21_result = calculate_pph21(
            bruto_monthly=gross_monthly,
            ptkp_status=salary.ptkp_status,
            month=month,
            tax_scheme=tax_scheme,
        )
        pph21 = pph21_result.get("december_tax", pph21_result.get("monthly_pph21", 0))

    nett = (
        salary.base_salary
        + salary.fixed_allowance
        + variable_allowance
        + overtime["overtime_pay"]
        - bpjs_jht
        - bpjs_jp
        - bpjs_kesehatan
        - pph21
        - total_deductions
    )
    nett = round(nett, 2)

    existing = await prisma.payroll.find_first(
        where={"employee_id": employee_id, "period": period}
    )

    # Build notes with auto-deduction info
    notes_parts = []
    if notes:
        notes_parts.append(notes)
    if attendance_penalties["late_days"] > 0:
        notes_parts.append(
            f"Telat: {attendance_penalties['late_days']} hari "
            f"(potong: {attendance_penalties['chargeable_late_days']} hari × Rp {attendance_penalties['potongan_telat']:,.0f})"
        )
    if attendance_penalties["absent_days"] > 0:
        notes_parts.append(
            f"Alpha: {attendance_penalties['absent_days']} hari "
            f"(potong: Rp {attendance_penalties['potongan_alpha']:,.0f})"
        )
    combined_notes = " | ".join(notes_parts) if notes_parts else None

    payroll_data = {
        "employee_id": employee_id,
        "period": period,
        "base_salary": salary.base_salary,
        "fixed_allowance": salary.fixed_allowance,
        "variable_allowance": variable_allowance,
        "overtime_hours": overtime["overtime_hours"],
        "overtime_pay": overtime["overtime_pay"],
        "bpjs_jht": bpjs_jht,
        "bpjs_jp": bpjs_jp,
        "bpjs_kesehatan": bpjs_kesehatan,
        "pph21": pph21,
        "deductions": total_deductions,
        "nett_salary": nett,
        "status": "draft",
    }
    if combined_notes:
        payroll_data["notes"] = combined_notes

    if existing:
        payroll = await prisma.payroll.update(
            where={"id": existing.id},
            data=payroll_data,
        )
    else:
        payroll = await prisma.payroll.create(data=payroll_data)

    return PayrollResponse.from_payroll(payroll, employee)


@router.post("/payroll/calculate-bulk", response_model=dict)
async def calculate_payroll_bulk(
    body: PayrollCalculateBulkRequest,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    where_emp = {"status": "active"}
    if body.department:
        where_emp["department"] = body.department
    if body.employee_ids:
        where_emp["id"] = {"in": body.employee_ids}

    employees = await prisma.employee.find_many(
        where=where_emp,
        include={"salary": True},
    )

    if not employees:
        raise HTTPException(status_code=404, detail="Tidak ada karyawan yang sesuai filter")

    results = []
    errors = []

    for emp in employees:
        if not emp.salary:
            errors.append({"employee_id": emp.id, "name": emp.full_name, "error": "Data gaji belum diatur"})
            continue
        if emp.salary.status != "active":
            errors.append({"employee_id": emp.id, "name": emp.full_name, "error": f"Gaji belum disetujui Finance (status: {emp.salary.status})"})
            continue

        try:
            gross_monthly = emp.salary.base_salary + emp.salary.fixed_allowance
            
            # Get SOP-driven rules for this employee's department
            emp_rules = await get_active_payroll_rule(emp.department)
            
            overtime = await _calculate_overtime(emp.id, body.period, emp.salary.base_salary, emp_rules)
            
            # Calculate automatic deductions from attendance
            attendance_penalties = await _calculate_attendance_penalties(emp.id, body.period, emp_rules)
            auto_deductions = attendance_penalties["total_auto_deductions"]

            bpjs_base = min(emp.salary.base_salary, BPJS_KESEHATAN_CAP)
            bpjs_jht = round(emp.salary.base_salary * BPJS_JHT_RATE, 2)
            bpjs_jp = round(emp.salary.base_salary * BPJS_JP_RATE, 2)
            bpjs_kesehatan = round(bpjs_base * BPJS_KESEHATAN_RATE, 2)

            # Use TER method
            month = int(body.period.split("-")[1])
            tax_scheme = emp_rules.get("tax_scheme", "gross") if emp_rules else "gross"
            
            pph21_result = calculate_pph21(
                bruto_monthly=gross_monthly,
                ptkp_status=emp.salary.ptkp_status,
                month=month,
                tax_scheme=tax_scheme,
            )
            pph21 = pph21_result.get("monthly_pph21", 0)
            if month == 12:
                pph21 = pph21_result.get("december_tax", pph21)

            nett = (
                emp.salary.base_salary
                + emp.salary.fixed_allowance
                + overtime["overtime_pay"]
                - bpjs_jht
                - bpjs_jp
                - bpjs_kesehatan
                - pph21
                - auto_deductions
            )
            nett = round(nett, 2)

            # Build notes with auto-deduction info
            notes_parts = []
            if attendance_penalties["late_days"] > 0:
                notes_parts.append(
                    f"Telat: {attendance_penalties['late_days']} hari "
                    f"(potong: {attendance_penalties['chargeable_late_days']} hari × Rp {attendance_penalties['potongan_telat']:,.0f})"
                )
            if attendance_penalties["absent_days"] > 0:
                notes_parts.append(
                    f"Alpha: {attendance_penalties['absent_days']} hari "
                    f"(potong: Rp {attendance_penalties['potongan_alpha']:,.0f})"
                )
            combined_notes = " | ".join(notes_parts) if notes_parts else None

            existing = await prisma.payroll.find_first(
                where={"employee_id": emp.id, "period": body.period}
            )

            payroll_data = {
                "employee_id": emp.id,
                "period": body.period,
                "base_salary": emp.salary.base_salary,
                "fixed_allowance": emp.salary.fixed_allowance,
                "variable_allowance": 0.0,
                "overtime_hours": overtime["overtime_hours"],
                "overtime_pay": overtime["overtime_pay"],
                "bpjs_jht": bpjs_jht,
                "bpjs_jp": bpjs_jp,
                "bpjs_kesehatan": bpjs_kesehatan,
                "pph21": pph21,
                "deductions": auto_deductions,
                "nett_salary": nett,
                "status": "draft",
            }
            if combined_notes:
                payroll_data["notes"] = combined_notes

            if existing:
                if existing.status in ("paid", "final"):
                    results.append(PayrollResponse.from_payroll(existing, emp))
                    continue
                payroll = await prisma.payroll.update(
                    where={"id": existing.id},
                    data=payroll_data,
                )
            else:
                payroll = await prisma.payroll.create(data=payroll_data)

            results.append(PayrollResponse.from_payroll(payroll, emp))

        except Exception as e:
            errors.append({"employee_id": emp.id, "name": emp.full_name, "error": str(e)})

    return {
        "period": body.period,
        "total_processed": len(results),
        "total_errors": len(errors),
        "data": results,
        "errors": errors,
    }


# ── Payroll Read ─────────────────────────────────────────────

@router.get("/payroll", response_model=dict)
async def list_payrolls(
    employee_id: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    period: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(require_role("Admin", "Finance", "HRD")),
):
    where = {}
    if employee_id:
        where["employee_id"] = employee_id
    if status:
        where["status"] = status
    if period:
        where["period"] = period

    if department:
        dept_employees = await prisma.employee.find_many(where={"department": department})
        dept_ids = [e.id for e in dept_employees]
        if dept_ids:
            where["employee_id"] = {"in": dept_ids}
        else:
            where["employee_id"] = "none"

    skip = (page - 1) * limit
    payrolls = await prisma.payroll.find_many(
        where=where,
        skip=skip,
        take=limit,
        order={"period": "desc"},
        include={"employee": True},
    )
    total = await prisma.payroll.count(where=where)

    items = [PayrollResponse.from_payroll(p, p.employee) for p in payrolls]

    all_payrolls = await prisma.payroll.find_many(
        where=where,
    )
    total_nett = round(sum((p.nett_salary or 0) for p in all_payrolls), 2)

    return {
        "data": items,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": (total + limit - 1) // limit if total > 0 else 0,
        "total_nett": total_nett,
    }


@router.get("/payroll/mine", response_model=dict)
async def my_payrolls(
    period: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(12, ge=1, le=60),
    current_user: dict = Depends(get_current_user),
):
    employee = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not employee:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    where = {"employee_id": employee.id}
    if period:
        where["period"] = period

    skip = (page - 1) * limit
    payrolls = await prisma.payroll.find_many(
        where=where,
        skip=skip,
        take=limit,
        order={"period": "desc"},
    )
    total = await prisma.payroll.count(where=where)

    items = [PayrollResponse.from_payroll(p, employee) for p in payrolls]

    return {
        "data": items,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": (total + limit - 1) // limit if total > 0 else 0,
    }


@router.get("/payroll/{payroll_id}", response_model=dict)
async def get_payroll_detail(
    payroll_id: str,
    current_user: dict = Depends(get_current_user),
):
    payroll = await prisma.payroll.find_unique(
        where={"id": payroll_id},
        include={"employee": True},
    )
    if not payroll:
        raise HTTPException(status_code=404, detail="Data penggajian tidak ditemukan")

    if current_user["role"] == "Employee":
        emp = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
        if not emp or emp.id != payroll.employee_id:
            raise HTTPException(status_code=403, detail="Anda hanya bisa melihat slip gaji sendiri")

    return PayrollResponse.from_payroll(payroll, payroll.employee)


@router.delete("/payroll/{payroll_id}")
async def delete_payroll(
    payroll_id: str,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    existing = await prisma.payroll.find_unique(where={"id": payroll_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Data penggajian tidak ditemukan")

    if existing.status != "draft":
        raise HTTPException(
            status_code=400,
            detail=f"Hanya payroll dengan status 'draft' yang bisa dihapus. Status saat ini: {existing.status}"
        )

    await prisma.payroll.delete(where={"id": payroll_id})
    return {"message": "Payroll berhasil dihapus"}


@router.put("/payroll/{payroll_id}", response_model=dict)
async def update_payroll(
    payroll_id: str,
    body: PayrollUpdate,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    existing = await prisma.payroll.find_unique(
        where={"id": payroll_id},
        include={"employee": True},
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Data penggajian tidak ditemukan")

    # Finance cannot change their own payroll status to paid
    if body.status == "paid" and current_user["role"] == "Finance":
        self_emp = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
        if self_emp and self_emp.id == existing.employee_id:
            raise HTTPException(status_code=403, detail="Finance tidak bisa membayar gaji sendiri. Hubungi Admin.")

    update_data = {}
    if body.variable_allowance is not None:
        update_data["variable_allowance"] = body.variable_allowance
    if body.deductions is not None:
        update_data["deductions"] = body.deductions
    if body.status is not None:
        update_data["status"] = body.status
    if body.notes is not None:
        update_data["notes"] = body.notes

    if body.variable_allowance is not None or body.deductions is not None:
        base = existing.base_salary + existing.fixed_allowance
        va = update_data.get("variable_allowance", existing.variable_allowance)
        ded = update_data.get("deductions", existing.deductions)
        nett = (
            base
            + va
            + existing.overtime_pay
            - existing.bpjs_jht
            - existing.bpjs_jp
            - existing.bpjs_kesehatan
            - existing.pph21
            - ded
        )
        update_data["nett_salary"] = round(nett, 2)

    if not update_data:
        raise HTTPException(status_code=400, detail="Tidak ada data yang diubah")

    payroll = await prisma.payroll.update(
        where={"id": payroll_id},
        data=update_data,
    )

    # When status changes to paid, record a FinanceTransaction expense
    if body.status == "paid" and existing.status != "paid":
        await prisma.financetransaction.create(
            data={
                "type": "expense",
                "category": existing.employee.department if existing.employee else "Penggajian",
                "amount": payroll.nett_salary,
                "description": f"Pembayaran Gaji {existing.employee.full_name if existing.employee else 'Karyawan'} — {payroll.period}",
                "transaction_date": datetime.now().strftime("%Y-%m-%d"),
            }
        )

    return PayrollResponse.from_payroll(payroll, existing.employee)


@router.post("/payroll/{payroll_id}/generate-slip", response_model=dict)
async def generate_slip(
    payroll_id: str,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    payroll = await prisma.payroll.find_unique(
        where={"id": payroll_id},
        include={"employee": True},
    )
    if not payroll:
        raise HTTPException(status_code=404, detail="Data penggajian tidak ditemukan")

    employee = payroll.employee

    from app.services.slip_generator import slip_html, slip_pdf_base64

    payroll_dict = PayrollResponse.from_payroll(payroll, employee)
    payroll_dict["ptkp_status"] = "TK/0"

    salary_data = await prisma.salary.find_unique(where={"employee_id": employee.id})
    if salary_data:
        payroll_dict["ptkp_status"] = salary_data.ptkp_status

    employee_dict = {
        "full_name": employee.full_name,
        "nip": employee.nip,
        "department": employee.department,
        "position": employee.position,
    }

    html_content = slip_html(payroll_dict, employee_dict)

    import base64
    html_b64 = base64.b64encode(html_content.encode("utf-8")).decode("utf-8")

    pdf_b64 = slip_pdf_base64(payroll_dict, employee_dict)

    payslip_url = f"/api/payroll/{payroll_id}/slip"
    await prisma.payroll.update(
        where={"id": payroll_id},
        data={"payslip_url": payslip_url},
    )

    result = {
        "message": "Slip gaji berhasil digenerate",
        "payslip_url": payslip_url,
        "slip_html_base64": html_b64,
    }
    if pdf_b64:
        result["slip_pdf_base64"] = pdf_b64
        result["pdf_note"] = "Decode base64 ini untuk mendapatkan file .pdf"
    else:
        result["pdf_note"] = "WeasyPrint tidak tersedia, PDF tidak digenerate"

    return result


@router.get("/payroll/{payroll_id}/slip", response_model=dict)
async def view_slip(
    payroll_id: str,
    current_user: dict = Depends(get_current_user),
    format: str = Query("html"),
):
    payroll = await prisma.payroll.find_unique(
        where={"id": payroll_id},
        include={"employee": True},
    )
    if not payroll:
        raise HTTPException(status_code=404, detail="Data penggajian tidak ditemukan")

    if current_user["role"] == "Employee":
        emp = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
        if not emp or emp.id != payroll.employee_id:
            raise HTTPException(status_code=403, detail="Anda hanya bisa melihat slip gaji sendiri")

    from app.services.slip_generator import slip_html, slip_pdf_base64

    payroll_dict = PayrollResponse.from_payroll(payroll, payroll.employee)
    payroll_dict["ptkp_status"] = "TK/0"

    salary_data = await prisma.salary.find_unique(where={"employee_id": payroll.employee_id})
    if salary_data:
        payroll_dict["ptkp_status"] = salary_data.ptkp_status

    employee_dict = {
        "full_name": payroll.employee.full_name,
        "nip": payroll.employee.nip,
        "department": payroll.employee.department,
        "position": payroll.employee.position,
    }

    if format == "pdf":
        pdf_b64 = slip_pdf_base64(payroll_dict, employee_dict)
        return {"content_type": "application/pdf", "pdf_base64": pdf_b64}

    html_content = slip_html(payroll_dict, employee_dict)
    return {
        "content_type": "text/html",
        "html": html_content,
    }


@router.post("/payroll/reset-paid")
async def reset_paid_payrolls(
    period: str = Query(..., description="YYYY-MM"),
    current_user: dict = Depends(require_role("Admin")),
):
    """Dev utility: rollback paid payrolls to 'final' and delete their FinanceTransaction records."""
    paid = await prisma.payroll.find_many(
        where={"period": period, "status": "paid"},
    )
    if not paid:
        return {"message": f"Tidak ada payroll paid di periode {period}", "reset_count": 0}

    reset_count = 0
    deleted_txn_count = 0
    for p in paid:
        await prisma.payroll.update(
            where={"id": p.id},
            data={"status": "final", "payslip_url": None},
        )
        reset_count += 1

    # Delete FinanceTransaction expense records for this period's payroll
    txns = await prisma.financetransaction.find_many(
        where={
            "type": "expense",
            "transaction_date": {"startsWith": period},
        }
    )
    for t in txns:
        desc = (t.description or "").lower()
        if desc.startswith("pembayaran gaji"):
            await prisma.financetransaction.delete(where={"id": t.id})
            deleted_txn_count += 1

    return {
        "period": period,
        "reset_count": reset_count,
        "deleted_transactions": deleted_txn_count,
        "message": f"Berhasil reset {reset_count} payroll ke 'final', hapus {deleted_txn_count} transaksi gaji",
    }


class BulkPayRequest(BaseModel):
    period: str  # "YYYY-MM"
    notes: str = ""


class BulkPayResponse(BaseModel):
    period: str
    total_employees: int
    total_amount: float
    balance_before: float
    balance_after: float
    paid_count: int
    errors: list[dict] = []
    message: str


@router.post("/payroll/bulk-pay")
async def bulk_pay(
    body: BulkPayRequest,
    current_user: dict = Depends(require_role("Admin", "Finance")),
):
    from datetime import datetime as dt

    # Finance cannot pay their own salary — find their employee_id
    self_employee_id = None
    if current_user["role"] == "Finance":
        self_emp = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
        if self_emp:
            self_employee_id = self_emp.id

    # Fetch payrolls WITH employee data upfront (avoid find_unique inside tx)
    final_payrolls = await prisma.payroll.find_many(
        where={"period": body.period, "status": "final"},
        include={"employee": True},
    )

    if not final_payrolls:
        raise HTTPException(status_code=400, detail="Tidak ada payroll status 'final' untuk periode ini")

    total_amount = round(sum(p.nett_salary for p in final_payrolls), 2)

    # Calculate true company cash balance (cumulative, not monthly)
    all_income_txns = await prisma.financetransaction.find_many(where={"type": "income"})
    all_expense_txns = await prisma.financetransaction.find_many(where={"type": "expense"})
    total_historical_income = sum(t.amount for t in all_income_txns)
    total_historical_expense = sum(t.amount for t in all_expense_txns)
    balance_before = round(total_historical_income - total_historical_expense, 2)

    if balance_before < total_amount:
        raise HTTPException(
            status_code=400,
            detail=f"Saldo tidak mencukupi. Dibutuhkan: Rp {total_amount:,.0f}, Saldo tersedia: Rp {balance_before:,.0f}",
        )

    # Pay each employee individually (reliable without tx wrapper)
    paid_count = 0
    paid_total = 0.0
    errors = []
    from app.services.slip_generator import slip_html, slip_pdf_base64
    import base64

    for p in final_payrolls:
        if p.status != "final":
            continue
        # Finance cannot pay their own salary
        if self_employee_id and p.employee_id == self_employee_id:
            continue
        emp_name = p.employee.full_name if p.employee else "Karyawan"
        try:
            # Generate slip
            salary_data = await prisma.salary.find_unique(where={"employee_id": p.employee_id})
            ptkp_status = salary_data.ptkp_status if salary_data else "TK/0"
            payroll_dict = PayrollResponse.from_payroll(p, p.employee)
            payroll_dict["ptkp_status"] = ptkp_status
            employee_dict = {
                "full_name": p.employee.full_name,
                "nip": p.employee.nip,
                "department": p.employee.department,
                "position": p.employee.position,
            }
            payslip_url = f"/api/payroll/{p.id}/slip"
            await prisma.payroll.update(
                where={"id": p.id},
                data={"status": "paid", "payslip_url": payslip_url},
            )
            dept = p.employee.department if p.employee else "Penggajian"
            await prisma.financetransaction.create(
                data={
                    "type": "expense",
                    "category": dept,
                    "amount": p.nett_salary,
                    "description": f"Pembayaran Gaji {emp_name} — {body.period}",
                    "transaction_date": dt.now().strftime("%Y-%m-%d"),
                }
            )
            paid_count += 1
            paid_total += p.nett_salary
        except Exception as e:
            errors.append({"employee": emp_name, "error": str(e)})

    if paid_count == 0 and errors:
        raise HTTPException(
            status_code=500,
            detail=f"Gagal memproses semua pembayaran. Errors: {errors}",
        )

    balance_after = balance_before - paid_total

    return {
        "period": body.period,
        "total_employees": paid_count,
        "total_amount": round(paid_total, 2),
        "balance_before": balance_before,
        "balance_after": balance_after,
        "paid_count": paid_count,
        "message": f"Berhasil membayar {paid_count} karyawan. Total: Rp {paid_total:,.0f}",
    }
