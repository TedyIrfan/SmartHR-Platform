from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from datetime import datetime, timedelta
from app.database import prisma
from app.schemas.auth import RegisterRequest, LoginRequest, RefreshRequest, TokenResponse, UserResponse
from app.utils.security import hash_password, verify_password, create_access_token, create_refresh_token, decode_token
from app.middleware.auth import get_current_user, require_role
from app.schemas.employee import EmployeeCreate

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/seed")
async def seed():
    from app.utils.security import hash_password

    all_accounts = [
        {"email": "admin@tirta.id", "password": "admin123", "role": "Admin", "full_name": "Super Admin", "department": "Management", "position": "System Administrator", "join_date": "2025-01-01T00:00:00Z", "base_salary": 15_000_000, "fixed_allowance": 3_000_000, "ptkp": "K/1"},
        {"email": "hrd@tirta.id", "password": "hrd123", "role": "HRD", "full_name": "Rina Suryani", "department": "Human Resources", "position": "HR Manager", "join_date": "2025-03-15T00:00:00Z", "base_salary": 12_000_000, "fixed_allowance": 2_500_000, "ptkp": "K/1"},
        {"email": "finance@tirta.id", "password": "finance123", "role": "Finance", "full_name": "Budi Santoso", "department": "Finance", "position": "Finance Manager", "join_date": "2025-04-01T00:00:00Z", "base_salary": 14_000_000, "fixed_allowance": 3_000_000, "ptkp": "K/2"},
        {"email": "andi@tirta.id", "password": "andi123", "role": "Employee", "full_name": "Andi Pratama", "department": "IT", "position": "Software Engineer", "join_date": "2025-06-01T00:00:00Z", "base_salary": 8_000_000, "fixed_allowance": 1_500_000, "ptkp": "TK/0"},
        {"email": "dian@tirta.id", "password": "dian123", "role": "Employee", "full_name": "Dian Permata", "department": "Finance", "position": "Finance Staff", "join_date": "2025-07-15T00:00:00Z", "base_salary": 8_000_000, "fixed_allowance": 1_500_000, "ptkp": "TK/0"},
        {"email": "eko@tirta.id", "password": "eko123", "role": "Employee", "full_name": "Eko Nugroho", "department": "IT", "position": "IT Support", "join_date": "2025-08-01T00:00:00Z", "base_salary": 8_000_000, "fixed_allowance": 1_500_000, "ptkp": "TK/0"},
        {"email": "sari@tirta.id", "password": "sari123", "role": "Employee", "full_name": "Sari Wijaya", "department": "Human Resources", "position": "HR Staff", "join_date": "2025-09-01T00:00:00Z", "base_salary": 8_000_000, "fixed_allowance": 1_500_000, "ptkp": "TK/0"},
        {"email": "bambang@tirta.id", "password": "bambang123", "role": "Employee", "full_name": "Bambang Hermawan", "department": "Management", "position": "Office Manager", "join_date": "2025-10-01T00:00:00Z", "base_salary": 8_000_000, "fixed_allowance": 1_500_000, "ptkp": "TK/0"},
    ]

    created_users = []
    employees_map = {}
    for acc in all_accounts:
        user = await prisma.user.find_unique(where={"email": acc["email"]})
        if not user:
            user = await prisma.user.create(data={
                "email": acc["email"],
                "password_hash": hash_password(acc["password"]),
                "role": acc["role"],
            })
            created_users.append(acc["email"])

        emp = await prisma.employee.find_unique(where={"user_id": user.id})
        if not emp:
            nip = f"{acc['role'][:3].upper()}-{user.id[:6].upper()}"
            emp = await prisma.employee.create(data={
                "user_id": user.id,
                "nip": nip,
                "full_name": acc["full_name"],
                "department": acc["department"],
                "position": acc["position"],
                "join_date": acc["join_date"],
                "contract_type": "tetap",
            })
        else:
            await prisma.employee.update(where={"id": emp.id}, data={
                "full_name": acc["full_name"],
                "department": acc["department"],
                "position": acc["position"],
                "status": "active",
            })

        salary = await prisma.salary.find_unique(where={"employee_id": emp.id})
        if not salary:
            await prisma.salary.create(data={
                "employee_id": emp.id,
                "base_salary": acc["base_salary"],
                "fixed_allowance": acc["fixed_allowance"],
                "ptkp_status": acc["ptkp"],
                "status": "active",
            })
        employees_map[acc["email"]] = emp

    emp_ids = list(employees_map.values())
    today = datetime.utcnow()

    andi_emp = employees_map.get("andi@tirta.id")
    if andi_emp:
        existing_leave = await prisma.leaverequest.find_first(where={"employee_id": andi_emp.id, "status": "pending"})
        if not existing_leave:
            start = (today + timedelta(days=7)).strftime("%Y-%m-%d")
            end = (today + timedelta(days=9)).strftime("%Y-%m-%d")
            await prisma.leaverequest.create(data={"employee_id": andi_emp.id, "type": "cuti_tahunan", "start_date": start, "end_date": end, "reason": "Perlu istirahat dan quality time dengan keluarga", "status": "pending"})

        existing_purchase = await prisma.purchaserequest.find_first(where={"employee_id": andi_emp.id, "status": "pending"})
        if not existing_purchase:
            await prisma.purchaserequest.create(data={"employee_id": andi_emp.id, "department": "IT", "title": "Pembelian Monitor 27 inch", "amount": 3_500_000, "description": "Monitor untuk keperluan development tim IT", "urgency": "medium", "category": "hardware", "status": "pending"})

    # ═══ OPERATIONAL DATA ═══

    # Work Schedule
    try: await prisma.workschedule.create(data={"name": "Default", "start_time": "08:00", "end_time": "17:00", "tolerance_minutes": 15, "is_active": True})
    except Exception: pass

    # Attendance (last 7 days, all employees)
    for days_ago in range(7, 0, -1):
        d = (today - timedelta(days=days_ago)).strftime("%Y-%m-%d")
        for i, emp in enumerate(emp_ids):
            try:
                await prisma.attendancerecord.create(data={"employee_id": emp.id, "date": d, "clock_in": f"{d}T08:0{(i % 10) or 5}:00", "status": "present"})
            except Exception: pass

    # Finance Transactions
    txns = [
        {"type": "income", "category": "Pendapatan Jasa", "amount": 85_000_000, "description": "Pembayaran klien PT Maju Jaya", "transaction_date": (today - timedelta(days=3)).isoformat()},
        {"type": "income", "category": "Pendapatan Jasa", "amount": 72_500_000, "description": "Pembayaran klien PT Sejahtera", "transaction_date": (today - timedelta(days=30)).isoformat()},
        {"type": "expense", "category": "Gaji", "amount": 52_000_000, "description": "Pembayaran Gaji Bulan April 2026", "transaction_date": (today - timedelta(days=28)).isoformat()},
        {"type": "expense", "category": "Operasional", "amount": 8_500_000, "description": "Sewa kantor Mei 2026", "transaction_date": (today - timedelta(days=5)).isoformat()},
        {"type": "expense", "category": "Operasional", "amount": 3_200_000, "description": "Langganan internet & cloud", "transaction_date": (today - timedelta(days=2)).isoformat()},
        {"type": "expense", "category": "Pajak", "amount": 6_800_000, "description": "PPh21 bulan April 2026", "transaction_date": (today - timedelta(days=20)).isoformat()},
        {"type": "income", "category": "Pendapatan Jasa", "amount": 55_000_000, "description": "Proyek pengembangan sistem", "transaction_date": (today - timedelta(days=15)).isoformat()},
    ]
    for t in txns:
        try: await prisma.financetransaction.create(data=t)
        except Exception: pass

    # Department Budgets
    budgets = [
        {"department": "IT", "period": today.strftime("%Y-%m"), "budget": 45_000_000, "spent": 12_500_000},
        {"department": "Finance", "period": today.strftime("%Y-%m"), "budget": 35_000_000, "spent": 8_200_000},
        {"department": "Human Resources", "period": today.strftime("%Y-%m"), "budget": 30_000_000, "spent": 22_000_000},
        {"department": "Management", "period": today.strftime("%Y-%m"), "budget": 50_000_000, "spent": 15_000_000},
    ]
    for b in budgets:
        try: await prisma.departmentbudget.create(data=b)
        except Exception: pass

    # Leave Requests (multi status)
    leaves_data = [
        ("andi@tirta.id", "izin", (today - timedelta(days=2)), (today - timedelta(days=2)), "Ada keperluan keluarga", "approved"),
        ("eko@tirta.id", "sakit", (today - timedelta(days=5)), (today - timedelta(days=3)), "Demam berdarah", "approved"),
        ("sari@tirta.id", "cuti_tahunan", (today + timedelta(days=14)), (today + timedelta(days=18)), "Liburan akhir tahun", "pending"),
    ]
    for email, ltype, start, end, reason, status in leaves_data:
        emp = employees_map.get(email)
        if emp:
            try: await prisma.leaverequest.create(data={"employee_id": emp.id, "type": ltype, "start_date": start.strftime("%Y-%m-%d"), "end_date": end.strftime("%Y-%m-%d"), "reason": reason, "status": status})
            except Exception: pass

    # Purchase Requests
    purchases = [
        ("dian@tirta.id", "Pembelian Printer Laser", 2_800_000, "Printer untuk dokumen keuangan", "approved", "low", "hardware"),
        ("eko@tirta.id", "Lisensi Software JetBrains", 4_200_000, "Lisensi tahunan IDE tim developer", "pending", "high", "software"),
    ]
    for email, title, amount, desc, status, urgency, cat in purchases:
        emp = employees_map.get(email)
        if emp:
            try: await prisma.purchaserequest.create(data={"employee_id": emp.id, "department": emp.department, "title": title, "amount": amount, "description": desc, "status": status, "urgency": urgency, "category": cat})
            except Exception: pass

    # Performance Reviews
    reviews = [
        ("andi@tirta.id", 4, "Excellent performance. Siap naik jabatan.", "promote"),
        ("eko@tirta.id", 4, "Bagus, cepat belajar teknologi baru.", "promote"),
        ("dian@tirta.id", 3, "Cukup baik, perlu tingkatkan ketelitian.", "maintain"),
        ("sari@tirta.id", 4, "Proaktif dan teliti dalam pekerjaan.", "promote"),
    ]
    for email, rating, comment, rec in reviews:
        emp = employees_map.get(email)
        if emp:
            try: await prisma.performancereview.create(data={"employee_id": emp.id, "rating": rating, "comment": comment, "recommendation": rec, "review_date": (today - timedelta(days=14)).isoformat()})
            except Exception: pass

    # Training Programs
    trainings = [
        {"title": "Pelatihan Next.js Advanced", "trainer": "Andi Pratama", "department": "IT", "start_date": (today + timedelta(days=21)).strftime("%Y-%m-%d"), "end_date": (today + timedelta(days=22)).strftime("%Y-%m-%d"), "status": "planned"},
        {"title": "Workshop Manajemen Keuangan", "trainer": "Konsultan Eksternal", "department": "Finance", "start_date": (today + timedelta(days=14)).strftime("%Y-%m-%d"), "end_date": (today + timedelta(days=14)).strftime("%Y-%m-%d"), "status": "planned"},
        {"title": "Sertifikasi HR Professional", "trainer": "BNSP", "department": "Human Resources", "start_date": (today - timedelta(days=60)).strftime("%Y-%m-%d"), "end_date": (today - timedelta(days=55)).strftime("%Y-%m-%d"), "status": "completed"},
    ]
    for tr in trainings:
        try: await prisma.trainingprogram.create(data=tr)
        except Exception: pass

    # Job Postings
    jobs = [
        {"title": "Senior Frontend Developer", "department": "IT", "description": "React/Next.js, minimal 3 tahun pengalaman", "status": "open"},
        {"title": "Finance Analyst", "department": "Finance", "description": "Lulusan S1 Akuntansi, pengalaman 2 tahun", "status": "open"},
    ]
    for j in jobs:
        try: await prisma.jobposting.create(data=j)
        except Exception: pass

    # Vendors
    vendors = [
        {"name": "PT Teknologi Solusi", "category": "IT Hardware", "contact": "Bpk. Rudi - 081234567890", "address": "Jl. Teknologi No. 12, Jakarta"},
        {"name": "CV Maju Bersama", "category": "ATK", "contact": "Ibu Santi - 085678901234", "address": "Jl. Merdeka No. 45, Bandung"},
    ]
    for v in vendors:
        try: await prisma.vendor.create(data=v)
        except Exception: pass

    # Tax Records
    taxes = [
        {"type": "pph21", "period": (today - timedelta(days=60)).strftime("%Y-%m"), "amount": 6_800_000, "due_date": (today - timedelta(days=40)).isoformat(), "status": "paid"},
        {"type": "ppn", "period": (today - timedelta(days=30)).strftime("%Y-%m"), "amount": 9_200_000, "due_date": (today - timedelta(days=10)).isoformat(), "status": "pending"},
        {"type": "pph_badan", "period": "2025-Q4", "amount": 22_500_000, "due_date": (today + timedelta(days=30)).isoformat(), "status": "pending"},
    ]
    for tx in taxes:
        try: await prisma.taxrecord.create(data=tx)
        except Exception: pass

    # Notifications
    notifs = [
        ("admin@tirta.id", "Anggaran HR Hampir Habis", "Departemen HR sudah menggunakan 73% anggaran", "warning"),
        ("hrd@tirta.id", "Cuti Menunggu Persetujuan", "Ada 2 pengajuan cuti yang perlu disetujui", "info"),
        ("finance@tirta.id", "Pajak Jatuh Tempo", "PPN jatuh tempo dalam 10 hari", "warning"),
        ("admin@tirta.id", "Kontrak Hampir Habis", "1 karyawan kontrak akan habis dalam 30 hari", "warning"),
        ("hrd@tirta.id", "Rekrutmen Baru", "2 lowongan posisi terbuka", "info"),
    ]
    for email, title, message, ntype in notifs:
        u = await prisma.user.find_unique(where={"email": email})
        if u:
            try: await prisma.notification.create(data={"user_id": u.id, "title": title, "message": message, "type": ntype})
            except Exception: pass

    return {"seeded_users": created_users, "total_users": await prisma.user.count(), "total_employees": await prisma.employee.count(), "total_leaves": await prisma.leaverequest.count(), "total_purchases": await prisma.purchaserequest.count(), "total_transactions": await prisma.financetransaction.count(), "message": "Complete seed: users, salary, attendance, finance, budgets, leaves, purchases, reviews, training, jobs, vendors, taxes, notifications"}


@router.post("/register", response_model=TokenResponse)
async def register(body: RegisterRequest, current_user: dict = Depends(require_role("Admin", "HRD"))):
    is_hrd = current_user["role"] == "HRD"

    if is_hrd and body.role not in ("Employee", ""):
        raise HTTPException(status_code=403, detail="HRD hanya bisa membuat akun karyawan")

    if not is_hrd and body.role not in ("Admin", "HRD", "Finance", "Employee"):
        raise HTTPException(status_code=400, detail="Role tidak valid")

    existing = await prisma.user.find_unique(where={"email": body.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email sudah terdaftar")

    if body.nip:
        existing_nip = await prisma.employee.find_unique(where={"nip": body.nip})
        if existing_nip:
            raise HTTPException(status_code=400, detail="NIP sudah terdaftar")

    user = await prisma.user.create(
        data={
            "email": body.email,
            "password_hash": hash_password(body.password),
            "role": body.role,
        }
    )

    join_date_iso = body.join_date or user.created_at.isoformat() if hasattr(user.created_at, 'isoformat') else str(user.created_at)
    if join_date_iso and "T" not in join_date_iso:
        join_date_iso = f"{join_date_iso}T00:00:00Z"

    await prisma.employee.create(
            data={
                "user_id": user.id,
                "nip": body.nip or f"NIP-{user.id[:8]}",
                "full_name": body.full_name or body.email.split("@")[0],
                "department": body.department or "",
                "position": body.position or "",
                "join_date": join_date_iso,
                "phone": body.phone or "",
                "address": body.address or "",
                "contract_type": body.contract_type or "tetap",
            }
        )

    if body.base_salary is not None:
        emp_record = await prisma.employee.find_unique(where={"user_id": user.id})
        if emp_record:
            await prisma.salary.create(data={
                "employee_id": emp_record.id,
                "base_salary": body.base_salary,
                "fixed_allowance": body.fixed_allowance or 0.0,
                "ptkp_status": "TK/0",
                "status": "active" if body.role != "Employee" else "pending",
            })

    access_token = create_access_token({"sub": user.id, "role": user.role})
    refresh_token = create_refresh_token({"sub": user.id, "role": user.role})

    await prisma.user.update(where={"id": user.id}, data={"refresh_token": refresh_token})

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserResponse.from_user(user),
    )


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest):
    user = await prisma.user.find_unique(where={"email": body.email})
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email atau password salah")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Akun dinonaktifkan")

    access_token = create_access_token({"sub": user.id, "role": user.role})
    refresh_token = create_refresh_token({"sub": user.id, "role": user.role})

    await prisma.user.update(where={"id": user.id}, data={"refresh_token": refresh_token})

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserResponse.from_user(user),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(body: RefreshRequest):
    payload = decode_token(body.refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Refresh token tidak valid")

    user_id = payload.get("sub")
    user = await prisma.user.find_unique(where={"id": user_id})
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Akun tidak ditemukan")

    if user.refresh_token != body.refresh_token:
        raise HTTPException(status_code=401, detail="Refresh token sudah tidak berlaku")

    new_access = create_access_token({"sub": user.id, "role": user.role})
    new_refresh = create_refresh_token({"sub": user.id, "role": user.role})

    await prisma.user.update(where={"id": user.id}, data={"refresh_token": new_refresh})

    return TokenResponse(
        access_token=new_access,
        refresh_token=new_refresh,
        user=UserResponse.from_user(user),
    )


@router.post("/logout")
async def logout(current_user: dict = Depends(get_current_user)):
    await prisma.user.update(
        where={"id": current_user["id"]},
        data={"refresh_token": None}
    )
    return {"message": "Logout berhasil"}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse.from_user(current_user)


@router.get("/users")
async def list_users(current_user: dict = Depends(require_role("Admin"))):
    users = await prisma.user.find_many(include={"employee": True})
    return {
        "data": [
            {
                "id": u.id, "email": u.email, "role": u.role,
                "is_active": u.is_active, "created_at": str(u.created_at),
                "employee_name": u.employee.full_name if u.employee else None,
                "employee_id": u.employee.id if u.employee else None,
                "department": u.employee.department if u.employee else None,
            }
            for u in users
        ]
    }


@router.put("/users/{user_id}/toggle-active")
async def toggle_user_active(user_id: str, current_user: dict = Depends(require_role("Admin"))):
    if user_id == current_user["id"]:
        raise HTTPException(status_code=400, detail="Tidak bisa menonaktifkan akun sendiri")

    user = await prisma.user.find_unique(where={"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User tidak ditemukan")

    updated = await prisma.user.update(
        where={"id": user_id},
        data={"is_active": not user.is_active},
    )
    return {"id": updated.id, "is_active": updated.is_active, "message": f"Akun {'diaktifkan' if updated.is_active else 'dinonaktifkan'}"}


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str


@router.put("/change-password")
async def change_password(body: ChangePasswordRequest, current_user: dict = Depends(get_current_user)):
    if len(body.new_password) < 6:
        raise HTTPException(status_code=400, detail="Password baru minimal 6 karakter")

    user = await prisma.user.find_unique(where={"id": current_user["id"]})
    if not user:
        raise HTTPException(status_code=404, detail="User tidak ditemukan")

    if not verify_password(body.old_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Password lama salah")

    await prisma.user.update(
        where={"id": user.id},
        data={"password_hash": hash_password(body.new_password)},
    )

    return {"message": "Password berhasil diubah"}
