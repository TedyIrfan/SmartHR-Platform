import asyncio
from prisma import Prisma
from app.utils.security import hash_password

accounts = [
    {"email": "dian@tirta.id", "password": "dian123", "role": "Employee", "full_name": "Dian Permata", "department": "Finance", "position": "Finance Staff", "join_date": "2025-07-15T00:00:00Z", "base_salary": 8_000_000, "fixed_allowance": 1_500_000, "ptkp": "TK/0"},
    {"email": "eko@tirta.id", "password": "eko123", "role": "Employee", "full_name": "Eko Nugroho", "department": "IT", "position": "IT Support", "join_date": "2025-08-01T00:00:00Z", "base_salary": 8_000_000, "fixed_allowance": 1_500_000, "ptkp": "TK/0"},
    {"email": "sari@tirta.id", "password": "sari123", "role": "Employee", "full_name": "Sari Wijaya", "department": "Human Resources", "position": "HR Staff", "join_date": "2025-09-01T00:00:00Z", "base_salary": 8_000_000, "fixed_allowance": 1_500_000, "ptkp": "TK/0"},
    {"email": "bambang@tirta.id", "password": "bambang123", "role": "Employee", "full_name": "Bambang Hermawan", "department": "Management", "position": "Office Manager", "join_date": "2025-10-01T00:00:00Z", "base_salary": 8_000_000, "fixed_allowance": 1_500_000, "ptkp": "TK/0"},
]

async def seed():
    prisma = Prisma()
    await prisma.connect()
    for acc in accounts:
        user = await prisma.user.find_unique(where={"email": acc["email"]})
        if not user:
            user = await prisma.user.create(data={
                "email": acc["email"],
                "password_hash": hash_password(acc["password"]),
                "role": acc["role"],
            })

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
            })

        salary = await prisma.salary.find_unique(where={"employee_id": emp.id})
        if not salary:
            await prisma.salary.create(data={
                "employee_id": emp.id,
                "base_salary": acc["base_salary"],
                "fixed_allowance": acc["fixed_allowance"],
                "ptkp_status": acc["ptkp"],
            })

    total = await prisma.employee.count(where={"status": "active"})
    print(f"Done! {total} karyawan aktif")
    await prisma.disconnect()

asyncio.run(seed())
