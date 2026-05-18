"""
PPh21 Tax Calculator using TER (Tabel Efektif Rata-rata) method.

Peraturan: PMK-168/PMK.03/2023 - Berlaku sejak Januari 2024

Alur perhitungan:
- Jan-Nov: Penghasilan Bruto Sebulan × Persentase TER (Kategori A/B/C)
- Desember: Rekonsiliasi tahunan pakai tarif progresif Pasal 17
  Total Pajak Setahun - Total TER Jan-Nov = Pajak Desember
"""

from typing import Optional
from datetime import datetime

# ── PTKP (Penghasilan Tidak Kena Pajak) ─────────────────────────────
PTKP_MAP = {
    "TK/0": 54_000_000,
    "TK/1": 58_500_000,
    "TK/2": 63_000_000,
    "TK/3": 67_500_000,
    "K/0": 58_500_000,
    "K/1": 63_000_000,
    "K/2": 67_500_000,
    "K/3": 72_000_000,
}

# ── TER (Tabel Efektif Rata-rata) ───────────────────────────────────
# Kategori A: TK/0, TK/1, K/0
TER_A = [
    (0, 2_200_000, 0.0),
    (2_200_001, 2_700_000, 0.5),
    (2_700_001, 3_200_000, 1.0),
    (3_200_001, 3_700_000, 1.5),
    (3_700_001, 4_200_000, 2.0),
    (4_200_001, 4_700_000, 2.5),
    (4_700_001, 5_200_000, 3.0),
    (5_200_001, 5_700_000, 4.0),
    (5_700_001, 6_200_000, 5.0),
    (6_200_001, 6_700_000, 6.0),
    (6_700_001, 7_200_000, 7.0),
    (7_200_001, 7_700_000, 8.0),
    (7_700_001, 8_200_000, 9.0),
    (8_200_001, 8_700_000, 10.0),
    (8_700_001, 9_200_000, 11.0),
    (9_200_001, 9_700_000, 12.0),
    (9_700_001, 10_200_000, 13.0),
    (10_200_001, 10_700_000, 14.0),
    (10_700_001, 11_200_000, 15.0),
    (11_200_001, float('inf'), 16.0),
]

# Kategori B: TK/2, TK/3, K/1, K/2
TER_B = [
    (0, 2_500_000, 0.0),
    (2_500_001, 3_000_000, 0.5),
    (3_000_001, 3_500_000, 1.0),
    (3_500_001, 4_000_000, 1.5),
    (4_000_001, 4_500_000, 2.0),
    (4_500_001, 5_000_000, 2.5),
    (5_000_001, 5_500_000, 3.0),
    (5_500_001, 6_000_000, 4.0),
    (6_000_001, 6_500_000, 5.0),
    (6_500_001, 7_000_000, 6.0),
    (7_000_001, 7_500_000, 7.0),
    (7_500_001, 8_000_000, 8.0),
    (8_000_001, 8_500_000, 9.0),
    (8_500_001, 9_000_000, 10.0),
    (9_000_001, 9_500_000, 11.0),
    (9_500_001, 10_000_000, 12.0),
    (10_000_001, 10_500_000, 13.0),
    (10_500_001, 11_000_000, 14.0),
    (11_000_001, 11_500_000, 15.0),
    (11_500_001, float('inf'), 16.0),
]

# Kategori C: K/3
TER_C = [
    (0, 2_800_000, 0.0),
    (2_800_001, 3_300_000, 0.5),
    (3_300_001, 3_800_000, 1.0),
    (3_800_001, 4_300_000, 1.5),
    (4_300_001, 4_800_000, 2.0),
    (4_800_001, 5_300_000, 2.5),
    (5_300_001, 5_800_000, 3.0),
    (5_800_001, 6_300_000, 4.0),
    (6_300_001, 6_800_000, 5.0),
    (6_800_001, 7_300_000, 6.0),
    (7_300_001, 7_800_000, 7.0),
    (7_800_001, 8_300_000, 8.0),
    (8_300_001, 8_800_000, 9.0),
    (8_800_001, 9_300_000, 10.0),
    (9_300_001, 9_800_000, 11.0),
    (9_800_001, 10_300_000, 12.0),
    (10_300_001, 10_800_000, 13.0),
    (10_800_001, 11_300_000, 14.0),
    (11_300_001, 11_800_000, 15.0),
    (11_800_001, float('inf'), 16.0),
]


def _get_ter_category(ptkp_status: str) -> list:
    """Get TER table based on PTKP status."""
    if ptkp_status in ["TK/0", "TK/1", "K/0"]:
        return TER_A
    elif ptkp_status in ["TK/2", "TK/3", "K/1", "K/2"]:
        return TER_B
    else:  # K/3
        return TER_C


def _get_ter_rate(bruto_monthly: float, ptkp_status: str) -> float:
    """Get TER rate (percentage) for given monthly gross income."""
    ter_table = _get_ter_category(ptkp_status)
    for min_val, max_val, rate in ter_table:
        if min_val <= bruto_monthly <= max_val:
            return rate / 100  # Convert percentage to decimal
    return 0.0


def calculate_pph21_monthly(
    bruto_monthly: float,
    ptkp_status: str = "TK/0",
) -> dict:
    """
    Calculate PPh21 for Jan-Nov using TER method.
    
    Formula: Pajak = Penghasilan Bruto Sebulan × Persentase TER
    """
    ter_rate = _get_ter_rate(bruto_monthly, ptkp_status)
    monthly_tax = round(bruto_monthly * ter_rate, 2)
    
    return {
        "method": "TER",
        "bruto_monthly": bruto_monthly,
        "ptkp_status": ptkp_status,
        "ter_category": _get_ter_category_name(ptkp_status),
        "ter_rate": round(ter_rate * 100, 2),
        "monthly_pph21": monthly_tax,
    }


def _get_ter_category_name(ptkp_status: str) -> str:
    if ptkp_status in ["TK/0", "TK/1", "K/0"]:
        return "A"
    elif ptkp_status in ["TK/2", "TK/3", "K/1", "K/2"]:
        return "B"
    else:
        return "C"


def calculate_pph21_yearly_reconciliation(
    total_bruto_year: float,
    total_bpjs_employee: float,
    ptkp_status: str = "TK/0",
    total_ter_paid: float = 0,
) -> dict:
    """
    Calculate PPh21 for December (yearly reconciliation).
    
    Steps:
    1. Penghasilan Neto = Bruto - Biaya Jabatan (5%, max 6jt) - BPJS
    2. PKP = Neto - PTKP
    3. Total Pajak Setahun = PKP × Tarif Progresif
    4. Pajak Des = Total Pajak Setahun - Total TER Jan-Nov
    """
    ptkp = PTKP_MAP.get(ptkp_status, 54_000_000)
    
    # Biaya Jabatan: 5% dari bruto, max Rp 6.000.000 per tahun
    biaya_jabatan = min(total_bruto_year * 0.05, 6_000_000)
    
    # Penghasilan Neto
    neto_year = total_bruto_year - biaya_jabatan - total_bpjs_employee
    neto_year = max(0, neto_year)
    
    # PKP (rounded down to nearest thousand)
    pkp = max(0, neto_year - ptkp)
    pkp = (pkp // 1000) * 1000
    
    # Tarif Progresif Pasal 17
    layers = [
        (60_000_000, 0.05),
        (250_000_000, 0.15),
        (500_000_000, 0.25),
        (5_000_000_000, 0.30),
        (float("inf"), 0.35),
    ]
    
    annual_tax = 0
    prev_limit = 0
    remaining = pkp
    
    for limit, rate in layers:
        if remaining <= 0:
            break
        bracket_size = limit - prev_limit
        taxable_in_bracket = min(remaining, bracket_size)
        annual_tax += taxable_in_bracket * rate
        remaining -= taxable_in_bracket
        prev_limit = limit
    
    # Pajak Desember = Total setahun - yang sudah dibayar via TER
    december_tax = max(0, round(annual_tax - total_ter_paid, 2))
    
    return {
        "method": "yearly_reconciliation",
        "total_bruto_year": total_bruto_year,
        "biaya_jabatan": biaya_jabatan,
        "total_bpjs_employee": total_bpjs_employee,
        "neto_year": neto_year,
        "ptkp": ptkp,
        "pkp": pkp,
        "annual_tax": round(annual_tax, 2),
        "total_ter_paid": total_ter_paid,
        "december_tax": december_tax,
    }


def calculate_pph21(
    bruto_monthly: float,
    ptkp_status: str = "TK/0",
    month: int = 1,
    total_bruto_year: float = 0,
    total_bpjs_year: float = 0,
    total_ter_paid: float = 0,
    tax_scheme: str = "gross",
) -> dict:
    """
    Main PPh21 calculator with TER method.
    
    Args:
        bruto_monthly: Gross income for this month
        ptkp_status: TK/0, K/1, etc.
        month: 1-12 (January=1, December=12)
        total_bruto_year: Cumulative gross from Jan to this month
        total_bpjs_year: Cumulative BPJS employee contributions
        total_ter_paid: Cumulative TER tax paid Jan-Nov
        tax_scheme: "gross", "net", or "gross-up"
    
    Returns:
        dict with tax calculation details
    """
    if month < 12:
        # Jan-Nov: Use TER
        result = calculate_pph21_monthly(bruto_monthly, ptkp_status)
        result["month"] = month
        result["tax_scheme"] = tax_scheme
        
        if tax_scheme == "gross-up":
            # Perusahaan bayar pajak karyawan
            # Gaji kotor naik supaya setelah dipotong pajak, nett = target
            target_nett = bruto_monthly
            tax = result["monthly_pph21"]
            grossed_up = target_nett + tax
            result["original_bruto"] = bruto_monthly
            result["grossed_up_bruto"] = grossed_up
            result["company_pays_tax"] = tax
            result["monthly_pph21"] = tax  # Pajak tetap sama, tapi ditanggung perusahaan
            
        return result
    else:
        # December: Yearly reconciliation
        result = calculate_pph21_yearly_reconciliation(
            total_bruto_year=total_bruto_year,
            total_bpjs_employee=total_bpjs_year,
            ptkp_status=ptkp_status,
            total_ter_paid=total_ter_paid,
        )
        result["month"] = 12
        result["bruto_monthly"] = bruto_monthly
        result["tax_scheme"] = tax_scheme
        
        if tax_scheme == "gross-up":
            tax = result["december_tax"]
            result["company_pays_tax"] = tax
            
        return result


# ── Backward compatibility ─────────────────────────────────────────
def calculate_pph21_old(
    gross_monthly: float,
    ptkp_status: str = "TK/0",
) -> dict:
    """
    OLD METHOD - kept for reference only.
    Calculates annual tax then divides by 12 (simplistic, pre-TER method).
    """
    ptkp = PTKP_MAP.get(ptkp_status, 54_000_000)
    annual_gross = gross_monthly * 12
    taxable = max(0, annual_gross - ptkp)

    layers = [
        (60_000_000, 0.05),
        (250_000_000, 0.15),
        (500_000_000, 0.25),
        (5_000_000_000, 0.30),
        (float("inf"), 0.35),
    ]

    annual_tax = 0
    prev_limit = 0
    remaining = taxable

    for limit, rate in layers:
        if remaining <= 0:
            break
        bracket_size = limit - prev_limit
        taxable_in_bracket = min(remaining, bracket_size)
        annual_tax += taxable_in_bracket * rate
        remaining -= taxable_in_bracket
        prev_limit = limit

    monthly_tax = round(annual_tax / 12, 2)

    return {
        "annual_gross": annual_gross,
        "ptkp": ptkp,
        "taxable_annual": taxable,
        "annual_pph21": round(annual_tax, 2),
        "monthly_pph21": monthly_tax,
    }