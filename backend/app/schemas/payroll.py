from pydantic import BaseModel
from typing import Optional


class SalaryCreate(BaseModel):
    employee_id: str
    base_salary: float
    fixed_allowance: float = 0.0
    ptkp_status: str = "TK/0"


class SalaryUpdate(BaseModel):
    base_salary: Optional[float] = None
    fixed_allowance: Optional[float] = None
    ptkp_status: Optional[str] = None


class SalaryResponse(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    nip: str
    department: str
    base_salary: float
    fixed_allowance: float
    ptkp_status: str
    status: str = ""
    created_at: str
    updated_at: str

    @staticmethod
    def from_salary(salary, employee) -> dict:
        return {
            "id": salary.id,
            "employee_id": salary.employee_id,
            "employee_name": employee.full_name,
            "nip": employee.nip,
            "department": employee.department,
            "base_salary": salary.base_salary,
            "fixed_allowance": salary.fixed_allowance,
            "ptkp_status": salary.ptkp_status,
            "status": getattr(salary, "status", ""),
            "created_at": str(salary.created_at),
            "updated_at": str(salary.updated_at),
        }


class PayrollCalculateRequest(BaseModel):
    period: str  # "YYYY-MM"
    variable_allowance: float = 0.0
    deductions: float = 0.0
    notes: Optional[str] = None


class PayrollCalculateBulkRequest(BaseModel):
    period: str  # "YYYY-MM"
    department: Optional[str] = None
    employee_ids: Optional[list[str]] = None


class PayrollUpdate(BaseModel):
    variable_allowance: Optional[float] = None
    deductions: Optional[float] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class PayrollResponse(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    nip: str
    department: str
    period: str
    base_salary: float
    fixed_allowance: float
    variable_allowance: float
    overtime_hours: float
    overtime_pay: float
    bpjs_jht: float
    bpjs_jp: float
    bpjs_kesehatan: float
    pph21: float
    deductions: float
    nett_salary: float
    payslip_url: str
    status: str
    notes: Optional[str] = None
    created_at: str
    updated_at: str

    @staticmethod
    def from_payroll(payroll, employee) -> dict:
        return {
            "id": payroll.id,
            "employee_id": payroll.employee_id,
            "employee_name": employee.full_name,
            "nip": employee.nip,
            "department": employee.department,
            "period": payroll.period,
            "base_salary": payroll.base_salary,
            "fixed_allowance": payroll.fixed_allowance,
            "variable_allowance": payroll.variable_allowance,
            "overtime_hours": payroll.overtime_hours,
            "overtime_pay": payroll.overtime_pay,
            "bpjs_jht": payroll.bpjs_jht,
            "bpjs_jp": payroll.bpjs_jp,
            "bpjs_kesehatan": payroll.bpjs_kesehatan,
            "pph21": payroll.pph21,
            "deductions": payroll.deductions,
            "nett_salary": payroll.nett_salary,
            "payslip_url": payroll.payslip_url,
            "status": payroll.status,
            "notes": getattr(payroll, "notes", None),
            "created_at": str(payroll.created_at),
            "updated_at": str(payroll.updated_at),
        }


class PayrollFilter(BaseModel):
    employee_id: Optional[str] = None
    department: Optional[str] = None
    status: Optional[str] = None
    period: Optional[str] = None
    page: int = 1
    limit: int = 20
