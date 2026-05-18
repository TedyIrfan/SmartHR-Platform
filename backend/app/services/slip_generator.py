from datetime import datetime
from typing import Optional
import base64


BPJS_JHT_EMPLOYER = 0.037
BPJS_JKK = 0.0024
BPJS_JKM = 0.003
BPJS_JP_EMPLOYER = 0.02
BPJS_KESEHATAN_EMPLOYER = 0.04
BPJS_KESEHATAN_CAP = 12_000_000


def _employer_bpjs(base_salary: float) -> dict:
    bpjs_base = min(base_salary, BPJS_KESEHATAN_CAP)
    return {
        "jht_employer": round(base_salary * BPJS_JHT_EMPLOYER, 2),
        "jkk": round(base_salary * BPJS_JKK, 2),
        "jkm": round(base_salary * BPJS_JKM, 2),
        "jp_employer": round(base_salary * BPJS_JP_EMPLOYER, 2),
        "kesehatan_employer": round(bpjs_base * BPJS_KESEHATAN_EMPLOYER, 2),
    }


def slip_html(payroll: dict, employee: dict) -> str:
    base_salary = payroll.get("base_salary", 0)
    emp_bpjs = _employer_bpjs(base_salary)

    items = [
        ("Gaji Pokok", payroll["base_salary"]),
        ("Tunjangan Tetap", payroll["fixed_allowance"]),
        ("Tunjangan Tidak Tetap", payroll["variable_allowance"]),
        ("Lembur ({} jam)".format(payroll["overtime_hours"]), payroll["overtime_pay"]),
    ]

    deductions_list = [
        ("BPJS JHT (2%)", payroll["bpjs_jht"]),
        ("BPJS JP (1%)", payroll["bpjs_jp"]),
        ("BPJS Kesehatan (1%)", payroll["bpjs_kesehatan"]),
        ("PPh21", payroll["pph21"]),
        ("Potongan / Denda", payroll["deductions"]),
    ]

    employer_list = [
        ("BPJS JHT (3.7%) - Perusahaan", emp_bpjs["jht_employer"]),
        ("BPJS JKK (0.24%) - Perusahaan", emp_bpjs["jkk"]),
        ("BPJS JKM (0.3%) - Perusahaan", emp_bpjs["jkm"]),
        ("BPJS JP (2%) - Perusahaan", emp_bpjs["jp_employer"]),
        ("BPJS Kesehatan (4%) - Perusahaan", emp_bpjs["kesehatan_employer"]),
    ]

    def _build_rows(data_list):
        rows = ""
        for label, amount in data_list:
            rows += f"""
        <tr>
            <td style="padding:4px 12px;text-align:left;">{label}</td>
            <td style="padding:4px 12px;text-align:right;">Rp {amount:,.0f}</td>
        </tr>"""
        return rows

    items_rows = _build_rows(items)
    deductions_rows = _build_rows(deductions_list)
    employer_rows = _build_rows(employer_list)

    total_income = payroll["base_salary"] + payroll["fixed_allowance"] + payroll["variable_allowance"] + payroll["overtime_pay"]
    total_deductions = payroll["bpjs_jht"] + payroll["bpjs_jp"] + payroll["bpjs_kesehatan"] + payroll["pph21"] + payroll["deductions"]
    total_employer_bpjs = sum(v for v in emp_bpjs.values())

    now = datetime.now().strftime("%d %B %Y %H:%M")

    return f"""<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<style>
    body {{ font-family: Arial, sans-serif; padding: 40px 60px; color: #1a1a1a; }}
    .header {{ text-align: center; margin-bottom: 30px; }}
    .header h1 {{ font-size: 22px; margin: 0; }}
    .header p {{ font-size: 12px; color: #666; margin: 4px 0; }}
    .info {{ display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 13px; }}
    .info-table td {{ padding: 3px 0; }}
    .info-table td:first-child {{ color: #666; width: 120px; }}
    table.slip {{ width: 100%; border-collapse: collapse; margin: 24px 0; font-size: 14px; }}
    table.slip thead th {{ background: #1a1a1a; color: white; padding: 8px 12px; text-align: left; }}
    table.slip thead th:last-child {{ text-align: right; }}
    .section-title {{ font-size: 13px; font-weight: bold; color: #1a1a1a; padding: 8px 0; border-bottom: 1px solid #ddd; }}
    .total-row td {{ font-weight: bold; font-size: 15px; border-top: 2px solid #1a1a1a; padding-top: 10px; }}
    .footer {{ margin-top: 50px; text-align: right; font-size: 12px; color: #666; }}
    .footer .sign {{ margin-top: 60px; }}
    .employer-note {{ font-size: 11px; color: #888; margin-top: 10px; font-style: italic; }}
    @media print {{ body {{ padding: 20px 40px; }} }}
</style>
</head>
<body>

<div class="header">
    <h1>SLIP GAJI</h1>
    <p>PT Tirta SmartHR — Periode {payroll["period"]}</p>
</div>

<div class="info">
    <table class="info-table">
        <tr><td>Nama</td><td>: {employee["full_name"]}</td></tr>
        <tr><td>NIP</td><td>: {employee["nip"]}</td></tr>
        <tr><td>Departemen</td><td>: {employee["department"]}</td></tr>
        <tr><td>Jabatan</td><td>: {employee["position"]}</td></tr>
    </table>
    <table class="info-table">
        <tr><td>Periode</td><td>: {payroll["period"]}</td></tr>
        <tr><td>Status</td><td>: {payroll["status"]}</td></tr>
        <tr><td>PTKP</td><td>: {payroll.get("ptkp_status", "TK/0")}</td></tr>
    </table>
</div>

<table class="slip">
    <thead><tr><th>Pendapatan</th><th>Jumlah</th></tr></thead>
    {items_rows}
    <tr><td colspan="2" style="padding:0;"><hr style="border:0;border-top:1px solid #ddd;"></td></tr>
    <tr class="total-row" style="border-top:none;">
        <td>Total Pendapatan</td>
        <td style="text-align:right;">Rp {total_income:,.0f}</td>
    </tr>
</table>

<table class="slip">
    <thead><tr><th>Potongan</th><th>Jumlah</th></tr></thead>
    {deductions_rows}
    <tr><td colspan="2" style="padding:0;"><hr style="border:0;border-top:1px solid #ddd;"></td></tr>
    <tr class="total-row" style="border-top:none;">
        <td>Total Potongan</td>
        <td style="text-align:right;">Rp {total_deductions:,.0f}</td>
    </tr>
</table>

<div style="text-align:right;font-size:18px;font-weight:bold;margin-top:20px;padding:16px;background:#f5f5f5;">
    Gaji Bersih: &nbsp; Rp {payroll["nett_salary"]:,.0f}
</div>

<table class="slip">
    <thead><tr><th>Kontribusi Pemberi Kerja (Tidak Memotong Gaji)</th><th>Jumlah</th></tr></thead>
    {employer_rows}
    <tr><td colspan="2" style="padding:0;"><hr style="border:0;border-top:1px solid #ddd;"></td></tr>
    <tr class="total-row" style="border-top:none;">
        <td>Total Kontribusi Perusahaan</td>
        <td style="text-align:right;">Rp {total_employer_bpjs:,.0f}</td>
    </tr>
</table>
<p class="employer-note">* Kontribusi pemberi kerja dibayarkan langsung oleh perusahaan ke BPJS, tidak memotong gaji karyawan.</p>

<div class="footer">
    <p>Dicetak: {now}</p>
    <div class="sign">
        <p>_________________________</p>
        <p>Finance Department</p>
    </div>
</div>

</body>
</html>"""


def generate_pdf(html_content: str) -> Optional[bytes]:
    try:
        from weasyprint import HTML
        pdf_bytes = HTML(string=html_content).write_pdf()
        return pdf_bytes
    except Exception:
        return None


def slip_pdf_base64(payroll: dict, employee: dict) -> Optional[str]:
    html = slip_html(payroll, employee)
    pdf_bytes = generate_pdf(html)
    if pdf_bytes:
        return base64.b64encode(pdf_bytes).decode("utf-8")
    return None
