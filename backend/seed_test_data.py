import asyncio
from datetime import datetime, timedelta
from prisma import Prisma
from app.utils.security import hash_password


async def seed():
    prisma = Prisma()
    await prisma.connect()

    print("=== SEED TEST DATA ===")

    # ── 1. Create new Employee "Dian Kusuma" (no attendance) for TC005 ──
    dian_user = await prisma.user.find_unique(where={"email": "dian@tirta.id"})
    if not dian_user:
        dian_user = await prisma.user.create(
            data={
                "email": "dian@tirta.id",
                "password_hash": hash_password("dian123"),
                "role": "Employee",
            }
        )
        print("  [OK] User Dian created: dian@tirta.id / dian123")

    dian_emp = await prisma.employee.find_unique(where={"user_id": dian_user.id})
    if not dian_emp:
        nip = f"EMP-{dian_user.id[:6].upper()}"
        dian_emp = await prisma.employee.create(
            data={
                "user_id": dian_user.id,
                "nip": nip,
                "full_name": "Dian Kusuma",
                "department": "Marketing",
                "position": "Marketing Staff",
                "join_date": "2025-08-01T00:00:00Z",
            }
        )
        print(f"  [OK] Employee Dian created (NIP: {nip})")
    else:
        print("  [SKIP] Employee Dian already exists")

    # No attendance records for Dian → empty, clean for TC005

    # ── 2. Find employee "Andi" for leave & purchase requests ──
    andi_user = await prisma.user.find_unique(where={"email": "andi@tirta.id"})
    if not andi_user:
        print("  [ERR] Andi user not found! Run backend/seed.py first.")
        await prisma.disconnect()
        return

    andi_emp = await prisma.employee.find_unique(where={"user_id": andi_user.id})
    if not andi_emp:
        print("  [ERR] Andi employee not found! Run backend/seed.py first.")
        await prisma.disconnect()
        return

    # ── 3. Create Leave Request (pending) for TC014 ──
    existing_leave = await prisma.leaverequest.find_first(
        where={"employee_id": andi_emp.id, "status": "pending"}
    )
    if not existing_leave:
        today = datetime.utcnow()
        start = (today + timedelta(days=7)).strftime("%Y-%m-%d")
        end = (today + timedelta(days=9)).strftime("%Y-%m-%d")
        await prisma.leaverequest.create(
            data={
                "employee_id": andi_emp.id,
                "type": "cuti_tahunan",
                "start_date": start,
                "end_date": end,
                "reason": "Perlu istirahat dan quality time dengan keluarga",
                "status": "pending",
            }
        )
        print(f"  [OK] Leave request created for Andi ({start} s/d {end})")
    else:
        print("  [SKIP] Pending leave request already exists")

    # ── 4. Create Purchase Request (pending) for TC026 ──
    existing_purchase = await prisma.purchaserequest.find_first(
        where={"employee_id": andi_emp.id, "status": "pending"}
    )
    if not existing_purchase:
        await prisma.purchaserequest.create(
            data={
                "employee_id": andi_emp.id,
                "department": andi_emp.department or "IT",
                "title": "Pembelian Monitor 27 inch",
                "amount": 3_500_000,
                "description": "Monitor untuk keperluan development tim IT",
                "urgency": "medium",
                "category": "hardware",
                "status": "pending",
            }
        )
        print("  [OK] Purchase request created for Andi (Monitor 27 inch)")
    else:
        print("  [SKIP] Pending purchase request already exists")

    await prisma.disconnect()
    print("\n=== DONE ===")
    print("Accounts for testing:")
    print("  Employee (Dian)  : dian@tirta.id / dian123   -> TC005 (no attendance)")
    print("  Employee (Andi)  : andi@tirta.id / andi123    -> leave request, purchase request")
    print("  HRD              : hrd@tirta.id / hrd123      -> approve leave (TC014)")
    print("  Finance          : finance@tirta.id / finance123 -> approve purchase (TC026)")
    print("  Admin            : admin@tirta.id / admin123")


if __name__ == "__main__":
    asyncio.run(seed())
