from datetime import datetime
from typing import Optional
import base64


def contract_html(employee: dict) -> str:
    now = datetime.now().strftime("%d %B %Y %H:%M")
    contract_type = "Tetap" if employee.get("contract_type") == "tetap" else "Kontrak"
    contract_end = employee.get("contract_end", "")
    if contract_end:
        try:
            dt = datetime.fromisoformat(contract_end.replace("Z", "+00:00"))
            contract_end = dt.strftime("%d %B %Y")
        except:
            pass

    salary_display = f"Rp {employee.get('base_salary', 0):,.0f}" if employee.get("base_salary") else "—"
    allowance_display = f"Rp {employee.get('fixed_allowance', 0):,.0f}" if employee.get("fixed_allowance") else "—"

    return f"""<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<style>
    body {{ font-family: Arial, sans-serif; padding: 40px 60px; color: #1a1a1a; }}
    .header {{ text-align: center; margin-bottom: 30px; border-bottom: 3px double #1a1a1a; padding-bottom: 20px; }}
    .header h1 {{ font-size: 22px; margin: 0; letter-spacing: 2px; }}
    .header h2 {{ font-size: 16px; margin: 8px 0 0; font-weight: normal; }}
    .header p {{ font-size: 11px; color: #666; margin: 4px 0; }}
    .section {{ margin: 24px 0; }}
    .section-title {{ font-size: 14px; font-weight: bold; color: #1a1a1a; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin-bottom: 12px; }}
    table.info {{ width: 100%; font-size: 13px; border-collapse: collapse; }}
    table.info td {{ padding: 6px 0; vertical-align: top; }}
    table.info td:first-child {{ color: #555; width: 180px; font-weight: bold; }}
    table.info td:last-child {{ color: #1a1a1a; }}
    .contract-type {{ display: inline-block; padding: 4px 16px; font-weight: bold; font-size: 14px; }}
    .signatures {{ display: flex; justify-content: space-between; margin-top: 60px; }}
    .sign-box {{ text-align: center; width: 220px; }}
    .sign-box .line {{ border-top: 1px solid #1a1a1a; margin-top: 60px; padding-top: 8px; font-size: 12px; }}
    .footer {{ margin-top: 40px; text-align: center; font-size: 11px; color: #999; border-top: 1px solid #eee; padding-top: 12px; }}
    @media print {{ body {{ padding: 20px 40px; }} }}
</style>
</head>
<body>

<div class="header">
    <h1>PERJANJIAN KERJA</h1>
    <h2>PT Tirta SmartHR</h2>
    <p>Dokumen ini adalah perjanjian kerja antara perusahaan dan karyawan</p>
</div>

<div class="section">
    <div class="section-title">I. DATA KARYAWAN</div>
    <table class="info">
        <tr><td>Nama Lengkap</td><td>: {employee.get("full_name", "—")}</td></tr>
        <tr><td>NIP</td><td>: {employee.get("nip", "—")}</td></tr>
        <tr><td>Departemen</td><td>: {employee.get("department", "—")}</td></tr>
        <tr><td>Jabatan</td><td>: {employee.get("position", "—")}</td></tr>
        <tr><td>Tanggal Masuk</td><td>: {employee.get("join_date", "—")[:10]}</td></tr>
        <tr><td>Status Kontrak</td><td>: <b>{contract_type}</b></td></tr>
        {"<tr><td>Berlaku Sampai</td><td>: <b>" + contract_end + "</b></td></tr>" if contract_end else ""}
    </table>
</div>

<div class="section">
    <div class="section-title">II. KOMPENSASI</div>
    <table class="info">
        <tr><td>Gaji Pokok</td><td>: {salary_display}</td></tr>
        <tr><td>Tunjangan Tetap</td><td>: {allowance_display}</td></tr>
    </table>
</div>

<div class="section">
    <div class="section-title">III. KETENTUAN UMUM</div>
    <p style="font-size:12px;line-height:1.8;color:#444;">
    1. Karyawan wajib mematuhi peraturan perusahaan dan SOP yang berlaku.<br>
    2. Jam kerja mengikuti jadwal yang ditetapkan perusahaan.<br>
    3. Karyawan berhak atas cuti tahunan 12 hari setelah 1 tahun bekerja.<br>
    4. Perusahaan berhak melakukan evaluasi kinerja secara berkala.<br>
    5. Pemutusan hubungan kerja mengikuti peraturan perundangan yang berlaku.<br>
    {"6. Kontrak berlaku hingga <b>" + contract_end + "</b>." if contract_end else "6. Kontrak bersifat tetap (permanent)."}
    </p>
</div>

<div class="signatures">
    <div class="sign-box">
        <div class="line">Karyawan</div>
        <p style="font-size:13px;font-weight:bold;margin-top:4px;">{employee.get("full_name", "—")}</p>
    </div>
    <div class="sign-box">
        <div class="line">HRD / Perusahaan</div>
        <p style="font-size:13px;font-weight:bold;margin-top:4px;">PT Tirta SmartHR</p>
    </div>
</div>

<div class="footer">
    <p>Dokumen ini digenerate otomatis oleh sistem SmartHR pada {now}</p>
    <p>Dokumen ini sah dan mengikat secara hukum sebagai perjanjian kerja.</p>
</div>

</body>
</html>"""


def generate_pdf(html_content: str) -> Optional[bytes]:
    try:
        from weasyprint import HTML
        return HTML(string=html_content).write_pdf()
    except Exception:
        return None


def contract_pdf_base64(employee: dict) -> Optional[str]:
    html = contract_html(employee)
    pdf_bytes = generate_pdf(html)
    if pdf_bytes:
        return base64.b64encode(pdf_bytes).decode("utf-8")
    return None
