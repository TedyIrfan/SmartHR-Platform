import asyncio
from prisma import Prisma
from app.utils.security import hash_password


ACCOUNTS = [
    {"email": "andi@tirta.id", "password": "andi123", "role": "Employee", "full_name": "Andi Pratama", "department": "IT", "position": "Software Engineer", "join_date": "2025-06-01T00:00:00Z", "base_salary": 8_000_000, "fixed_allowance": 1_500_000, "ptkp": "TK/0", "contract_type": "tetap", "contract_end": None},
    {"email": "siti@tirta.id", "password": "siti123", "role": "Employee", "full_name": "Siti Nurhaliza", "department": "Marketing", "position": "Content Writer", "join_date": "2026-01-10T00:00:00Z", "base_salary": 5_500_000, "fixed_allowance": 800_000, "ptkp": "TK/0", "contract_type": "kontrak", "contract_end": "2026-12-31T23:59:59Z"},
    {"email": "hrd@tirta.id", "password": "hrd123", "role": "HRD", "full_name": "Rina Suryani", "department": "Human Resources", "position": "HR Manager", "join_date": "2025-03-15T00:00:00Z", "base_salary": 12_000_000, "fixed_allowance": 2_500_000, "ptkp": "K/1", "contract_type": "tetap", "contract_end": None},
    {"email": "finance@tirta.id", "password": "finance123", "role": "Finance", "full_name": "Budi Santoso", "department": "Finance", "position": "Finance Manager", "join_date": "2025-04-01T00:00:00Z", "base_salary": 14_000_000, "fixed_allowance": 3_000_000, "ptkp": "K/2", "contract_type": "tetap", "contract_end": None},
    {"email": "admin@tirta.id", "password": "admin123", "role": "Admin", "full_name": "Super Admin", "department": "Management", "position": "System Administrator", "join_date": "2025-01-01T00:00:00Z", "base_salary": 15_000_000, "fixed_allowance": 3_000_000, "ptkp": "K/1", "contract_type": "tetap", "contract_end": None},
]


async def seed():
    prisma = Prisma()
    await prisma.connect()

    for acc in ACCOUNTS:
        user = await prisma.user.find_unique(where={"email": acc["email"]})
        if not user:
            user = await prisma.user.create(
                data={
                    "email": acc["email"],
                    "password_hash": hash_password(acc["password"]),
                    "role": acc["role"],
                }
            )
        else:
            await prisma.user.update(
                where={"id": user.id},
                data={
                    "password_hash": hash_password(acc["password"]),
                    "role": acc["role"],
                    "is_active": True,
                }
            )

        emp = await prisma.employee.find_unique(where={"user_id": user.id})
        if not emp:
            nip = f"{acc['role'][:3].upper()}-{user.id[:6].upper()}"
            try:
                emp = await prisma.employee.create(
                    data={
                        "user_id": user.id,
                        "nip": nip,
                        "full_name": acc["full_name"],
                        "department": acc["department"],
                        "position": acc["position"],
                        "join_date": acc["join_date"],
                        "contract_type": acc.get("contract_type", "tetap"),
                        "contract_end": acc.get("contract_end"),
                    }
                )
            except Exception:
                emp = await prisma.employee.find_unique(where={"user_id": user.id})
                if not emp:
                    raise
        else:
            await prisma.employee.update(
                where={"id": emp.id},
                data={
                    "full_name": acc["full_name"],
                    "department": acc["department"],
                    "position": acc["position"],
                    "status": "active",
                    "contract_type": acc.get("contract_type", "tetap"),
                    "contract_end": acc.get("contract_end"),
                }
            )

        salary = await prisma.salary.find_unique(where={"employee_id": emp.id})
        if not salary:
            await prisma.salary.create(
                data={
                    "employee_id": emp.id,
                    "base_salary": acc["base_salary"],
                    "fixed_allowance": acc["fixed_allowance"],
                    "ptkp_status": acc["ptkp"],
                    "status": "active",
                }
            )
        else:
            await prisma.salary.update(
                where={"id": salary.id},
                data={
                    "base_salary": acc["base_salary"],
                    "fixed_allowance": acc["fixed_allowance"],
                    "status": "active",
                }
            )

    # Seed finance transactions for demo (large amounts)
    from datetime import datetime, timedelta
    today = datetime.now()
    
    # Check if transactions already exist
    existing_txns = await prisma.financetransaction.count()
    if existing_txns == 0:
        # Create large income transaction to make total assets ~2.5B
        await prisma.financetransaction.create(
            data={
                "type": "income",
                "category": "Penjualan",
                "amount": 2_500_000_000,
                "description": "Pendapatan penjualan produk Q1",
                "transaction_date": today.strftime("%Y-%m-%d"),
            }
        )
        # Add some expenses
        expenses = [
            {"category": "Operasional", "amount": 50_000_000, "desc": "Biaya operasional bulanan"},
            {"category": "Marketing", "amount": 30_000_000, "desc": "Biaya marketing"},
            {"category": "Utilitas", "amount": 10_000_000, "desc": "Listrik, air, internet"},
        ]
        for exp in expenses:
            await prisma.financetransaction.create(
                data={
                    "type": "expense",
                    "category": exp["category"],
                    "amount": exp["amount"],
                    "description": exp["desc"],
                    "transaction_date": today.strftime("%Y-%m-%d"),
                }
            )
        print(f"  Created finance transactions: 1 income (Rp 2.5B), {len(expenses)} expenses")
    
    # Seed previous month transactions for cash flow
    prev_month = (today.replace(day=1) - timedelta(days=1)).strftime("%Y-%m")
    prev_txns = await prisma.financetransaction.count(where={"transaction_date": {"startsWith": prev_month}})
    if prev_txns == 0:
        await prisma.financetransaction.create(
            data={
                "type": "income",
                "category": "Penjualan",
                "amount": 500_000_000,
                "description": "Pendapatan bulan lalu",
                "transaction_date": (today.replace(day=1) - timedelta(days=5)).strftime("%Y-%m-%d"),
            }
        )
        print(f"  Created previous month transaction: Rp 500M")

    await prisma.disconnect()
    print("\nSeeding selesai!")
    print("=" * 60)
    for acc in ACCOUNTS:
        print(f"  {acc['role']:10s} | {acc['email']:25s} | {acc['password']}")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(seed())