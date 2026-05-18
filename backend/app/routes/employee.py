from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Query, Form
from typing import Optional
from pathlib import Path
from app.database import prisma
from app.schemas.employee import EmployeeCreate, EmployeeUpdate, EmployeeResponse, EmployeeFilter
from app.schemas.auth import UserResponse
from app.utils.security import hash_password
from app.middleware.auth import get_current_user, require_role
from app.services.supabase import upload_file

router = APIRouter(prefix="/api/employees", tags=["employees"])


@router.get("", response_model=dict)
async def list_employees(
    department: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(require_role("Admin", "HRD", "Finance")),
):
    where = {}

    if department:
        where["department"] = department
    if status:
        where["status"] = status
    if search:
        where["OR"] = [
            {"full_name": {"contains": search, "mode": "insensitive"}},
            {"nip": {"contains": search, "mode": "insensitive"}},
            {"department": {"contains": search, "mode": "insensitive"}},
            {"position": {"contains": search, "mode": "insensitive"}},
        ]

    skip = (page - 1) * limit

    employees = await prisma.employee.find_many(
        where=where,
        skip=skip,
        take=limit,
        order={"created_at": "desc"},
        include={"user": True, "salary": True},
    )

    total = await prisma.employee.count(where=where)

    items = []
    for emp in employees:
        items.append(EmployeeResponse.from_employee(emp, emp.user, getattr(emp, "salary", None)))

    return {
        "data": items,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": (total + limit - 1) // limit if total > 0 else 0,
    }


@router.get("/me", response_model=EmployeeResponse)
async def get_my_employee(current_user: dict = Depends(get_current_user)):
    emp = await prisma.employee.find_unique(
        where={"user_id": current_user["id"]},
        include={"user": True},
    )
    if not emp:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    return EmployeeResponse.from_employee(emp, emp.user)


@router.put("/me", response_model=EmployeeResponse)
async def update_my_employee(
    phone: Optional[str] = Form(None),
    address: Optional[str] = Form(None),
    emergency_contact: Optional[str] = Form(None),
    emergency_phone: Optional[str] = Form(None),
    photo: Optional[UploadFile] = File(None),
    current_user: dict = Depends(get_current_user),
):
    emp = await prisma.employee.find_unique(where={"user_id": current_user["id"]})
    if not emp:
        raise HTTPException(status_code=404, detail="Data karyawan tidak ditemukan")

    update_data = {}
    if phone is not None:
        update_data["phone"] = phone
    if address is not None:
        update_data["address"] = address
    if emergency_contact is not None:
        update_data["emergency_contact"] = emergency_contact
    if emergency_phone is not None:
        update_data["emergency_phone"] = emergency_phone
    if photo:
        photo_url = await upload_file(photo, f"employees/{current_user['id']}/photo", photo.content_type)
        update_data["photo_url"] = photo_url

    updated = await prisma.employee.update(
        where={"id": emp.id},
        data=update_data,
        include={"user": True},
    )
    return EmployeeResponse.from_employee(updated, updated.user)


@router.get("/{employee_id}", response_model=EmployeeResponse)
async def get_employee(
    employee_id: str,
    current_user: dict = Depends(require_role("Admin", "HRD", "Finance")),
):
    emp = await prisma.employee.find_unique(
        where={"id": employee_id},
        include={"user": True},
    )
    if not emp:
        raise HTTPException(status_code=404, detail="Karyawan tidak ditemukan")

    return EmployeeResponse.from_employee(emp, emp.user)


@router.post("", response_model=EmployeeResponse)
async def create_employee(
    email: str = Form(...),
    password: str = Form(...),
    full_name: str = Form(...),
    nip: str = Form(""),
    role: str = Form("Employee"),
    department: str = Form(""),
    position: str = Form(""),
    join_date: str = Form(...),
    phone: str = Form(""),
    address: str = Form(""),
    base_salary: float = Form(0),
    fixed_allowance: float = Form(0),
    photo: Optional[UploadFile] = File(None),
    contract: Optional[UploadFile] = File(None),
    contract_type: str = Form("tetap"),
    contract_end: str = Form(""),
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    existing = await prisma.user.find_unique(where={"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email sudah terdaftar")

    if nip:
        existing_nip = await prisma.employee.find_unique(where={"nip": nip})
        if existing_nip:
            raise HTTPException(status_code=400, detail="NIP sudah terdaftar")
    else:
        nip = f"EMP-{email.split('@')[0][:6].upper()}-{full_name[:3].upper()}"

    if len(join_date) == 10 and "T" not in join_date:
        join_date = f"{join_date}T00:00:00Z"

    contract_end_dt = None
    if contract_end and contract_type == "kontrak":
        if len(contract_end) == 10 and "T" not in contract_end:
            contract_end = f"{contract_end}T23:59:59Z"
        contract_end_dt = contract_end

    user = await prisma.user.create(
        data={
            "email": email,
            "password_hash": hash_password(password),
            "role": role,
        }
    )

    photo_url = ""
    contract_url = ""

    if photo:
        photo_url = await upload_file(photo, f"employees/{user.id}/photo", photo.content_type)

    if contract:
        contract_url = await upload_file(contract, f"employees/{user.id}/contract", contract.content_type)

    emp = await prisma.employee.create(
        data={
            "user_id": user.id,
            "nip": nip,
            "full_name": full_name,
            "department": department,
            "position": position,
            "join_date": join_date,
            "phone": phone,
            "address": address,
            "photo_url": photo_url,
            "contract_url": contract_url,
            "contract_type": contract_type,
            "contract_end": contract_end_dt,
        },
        include={"user": True},
    )

    salary_data = None
    if base_salary > 0:
        salary_data = await prisma.salary.create(
            data={
                "employee_id": emp.id,
                "base_salary": base_salary,
                "fixed_allowance": fixed_allowance,
                "ptkp_status": "TK/0",
                "status": "pending",
            }
        )

    # Auto-generate contract slip PDF
    try:
        from app.services.contract_generator import contract_pdf_base64, contract_html
        import base64

        employee_data = EmployeeResponse.from_employee(emp, user, salary_data)
        pdf_b64 = contract_pdf_base64(employee_data)
        if pdf_b64:
            contract_dir = Path("uploads/employees") / user.id / "contract"
            contract_dir.mkdir(parents=True, exist_ok=True)
            (contract_dir / "kontrak_kerja.pdf").write_bytes(base64.b64decode(pdf_b64))
            contract_url = f"/api/files/employees/{user.id}/contract/kontrak_kerja.pdf"
            await prisma.employee.update(
                where={"id": emp.id},
                data={"contract_url": contract_url},
            )
    except Exception:
        pass

    return EmployeeResponse.from_employee(emp, emp.user, salary_data)


@router.put("/{employee_id}", response_model=EmployeeResponse)
async def update_employee(
    employee_id: str,
    full_name: Optional[str] = Form(None),
    department: Optional[str] = Form(None),
    position: Optional[str] = Form(None),
    status: Optional[str] = Form(None),
    phone: Optional[str] = Form(None),
    address: Optional[str] = Form(None),
    photo: Optional[UploadFile] = File(None),
    contract: Optional[UploadFile] = File(None),
    contract_type: Optional[str] = Form(None),
    contract_end: Optional[str] = Form(None),
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    emp = await prisma.employee.find_unique(where={"id": employee_id})
    if not emp:
        raise HTTPException(status_code=404, detail="Karyawan tidak ditemukan")

    update_data = {}
    if full_name is not None:
        update_data["full_name"] = full_name
    if department is not None:
        update_data["department"] = department
    if position is not None:
        update_data["position"] = position
    if status is not None:
        update_data["status"] = status
    if phone is not None:
        update_data["phone"] = phone
    if address is not None:
        update_data["address"] = address
    if contract_type is not None:
        update_data["contract_type"] = contract_type
    if contract_end is not None:
        if contract_end == "":
            update_data["contract_end"] = None
        else:
            if len(contract_end) == 10 and "T" not in contract_end:
                contract_end = f"{contract_end}T23:59:59Z"
            update_data["contract_end"] = contract_end

    if photo:
        photo_url = await upload_file(photo, f"employees/{emp.user_id}/photo", photo.content_type)
        update_data["photo_url"] = photo_url
    if contract:
        contract_url = await upload_file(contract, f"employees/{emp.user_id}/contract", contract.content_type)
        update_data["contract_url"] = contract_url

    updated = await prisma.employee.update(
        where={"id": employee_id},
        data=update_data,
        include={"user": True},
    )

    # Auto-regenerate contract slip if contract fields changed
    if contract_type is not None or contract_end is not None:
        try:
            from app.services.contract_generator import contract_pdf_base64
            import base64

            salary_data = await prisma.salary.find_unique(where={"employee_id": employee_id})
            employee_data = EmployeeResponse.from_employee(updated, updated.user, salary_data)
            pdf_b64 = contract_pdf_base64(employee_data)
            if pdf_b64:
                contract_dir = Path("uploads/employees") / updated.user_id / "contract"
                contract_dir.mkdir(parents=True, exist_ok=True)
                (contract_dir / "kontrak_kerja.pdf").write_bytes(base64.b64decode(pdf_b64))
                contract_url = f"/api/files/employees/{updated.user_id}/contract/kontrak_kerja.pdf"
                await prisma.employee.update(
                    where={"id": employee_id},
                    data={"contract_url": contract_url},
                )
        except Exception:
            pass

    return EmployeeResponse.from_employee(updated, updated.user)


@router.post("/{employee_id}/resign")
async def resign_employee(
    employee_id: str,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    emp = await prisma.employee.find_unique(where={"id": employee_id})
    if not emp:
        raise HTTPException(status_code=404, detail="Karyawan tidak ditemukan")

    await prisma.user.update(
        where={"id": emp.user_id},
        data={"is_active": False},
    )

    await prisma.employee.update(
        where={"id": employee_id},
        data={"status": "resigned"},
    )

    return {"message": "Karyawan berhasil diresign, akun dinonaktifkan"}


@router.post("/{employee_id}/hard-delete")
async def hard_delete_employee(
    employee_id: str,
    current_user: dict = Depends(require_role("Admin")),
):
    """Permanently delete employee and user (Admin only)"""
    emp = await prisma.employee.find_unique(where={"id": employee_id})
    if not emp:
        raise HTTPException(status_code=404, detail="Karyawan tidak ditemukan")

    # Delete related records first
    await prisma.salary.delete_many(where={"employee_id": employee_id})
    await prisma.attendancerecord.delete_many(where={"employee_id": employee_id})
    await prisma.leaverequest.delete_many(where={"employee_id": employee_id})
    await prisma.workreport.delete_many(where={"employee_id": employee_id})
    await prisma.performancereview.delete_many(where={"employee_id": employee_id})

    user_id = emp.user_id
    await prisma.employee.delete(where={"id": employee_id})
    await prisma.user.delete(where={"id": user_id})

    return {"message": "Karyawan dan akun dihapus permanen"}


@router.get("/contracts/expiring", response_model=dict)
async def expiring_contracts(
    days: int = Query(30, ge=1, le=365),
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    """List contracts expiring within N days"""
    from datetime import datetime, timedelta, timezone
    now = datetime.now(timezone.utc)
    cutoff = now + timedelta(days=days)

    employees = await prisma.employee.find_many(
        where={
            "status": "active",
            "contract_end": {"gte": now, "lte": cutoff},
        },
        include={"user": True, "salary": True},
        order={"contract_end": "asc"},
    )

    items = []
    for emp in employees:
        end_date = emp.contract_end
        remaining = (end_date - now).days if end_date else 0
        items.append({
            **EmployeeResponse.from_employee(emp, emp.user, getattr(emp, "salary", None)),
            "days_remaining": remaining,
        })

    return {"data": items, "total": len(items), "days": days}


@router.post("/{employee_id}/generate-contract")
async def generate_contract_pdf(
    employee_id: str,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    """Generate contract slip PDF for an employee"""
    emp = await prisma.employee.find_unique(
        where={"id": employee_id},
        include={"user": True, "salary": True},
    )
    if not emp:
        raise HTTPException(status_code=404, detail="Karyawan tidak ditemukan")

    employee_data = EmployeeResponse.from_employee(emp, emp.user, getattr(emp, "salary", None))

    from app.services.contract_generator import contract_html, contract_pdf_base64

    html_content = contract_html(employee_data)
    pdf_b64 = contract_pdf_base64(employee_data)

    import base64
    html_b64 = base64.b64encode(html_content.encode("utf-8")).decode("utf-8")

    if pdf_b64:
        import os
        contract_dir = Path("uploads/employees") / emp.user_id / "contract"
        contract_dir.mkdir(parents=True, exist_ok=True)
        pdf_path = contract_dir / "kontrak_kerja.pdf"
        pdf_path.write_bytes(base64.b64decode(pdf_b64))

        contract_url = f"/api/files/employees/{emp.user_id}/contract/kontrak_kerja.pdf"
        await prisma.employee.update(
            where={"id": employee_id},
            data={"contract_url": contract_url},
        )

        return {
            "message": "Slip kontrak berhasil digenerate",
            "contract_url": contract_url,
            "slip_html_base64": html_b64,
            "slip_pdf_base64": pdf_b64,
        }
    else:
        return {
            "message": "HTML kontrak digenerate (PDF tidak tersedia — WeasyPrint tidak terinstall)",
            "slip_html_base64": html_b64,
        }
