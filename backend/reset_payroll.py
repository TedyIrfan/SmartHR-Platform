import asyncio
from prisma import Prisma


async def reset():
    prisma = Prisma()
    await prisma.connect()

    period = "2026-05"

    # 1. Reset all paid payrolls → final
    paid = await prisma.payroll.find_many(where={"period": period, "status": "paid"})
    reset_count = 0
    for p in paid:
        await prisma.payroll.update(
            where={"id": p.id},
            data={"status": "final", "payslip_url": None},
        )
        reset_count += 1
    print(f"Reset {reset_count} payroll: paid → final")

    # 2. Delete all gaji FinanceTransaction for 2026-05
    txns = await prisma.financetransaction.find_many(
        where={"type": "expense", "transaction_date": {"startsWith": period}}
    )
    deleted = 0
    for t in txns:
        desc = (t.description or "").lower()
        if desc.startswith("pembayaran gaji") or desc.startswith("gaji "):
            await prisma.financetransaction.delete(where={"id": t.id})
            deleted += 1
    print(f"Hapus {deleted} transaksi gaji dari audit log")

    await prisma.disconnect()
    print("Done.")


if __name__ == "__main__":
    asyncio.run(reset())
