from fastapi import APIRouter
from . import transactions, budgets, reports

router = APIRouter(prefix="/api/finance")
router.include_router(transactions.router, tags=["finance"])
router.include_router(budgets.router, tags=["finance"])
router.include_router(reports.router, tags=["finance"])
