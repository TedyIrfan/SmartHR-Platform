from datetime import datetime
from typing import Optional
import base64


def invoice_html(inv: dict, vendor: dict) -> str:
    now = datetime.now().strftime("%d %B %Y %H:%M")
    try:
        due = datetime.fromisoformat(inv.get("due_date", "").replace("Z", "+00:00")).strftime("%d %B %Y")
    except Exception:
        due = inv.get("due_date", "—")
    try:
        paid = datetime.fromisoformat(inv.get("paid_at", "").replace("Z", "+00:00")).strftime("%d %B %Y")
    except Exception:
        paid = now[:10]

    amount = inv.get("amount", 0)
    amount_fmt = f"Rp {amount:,.0f}".replace(",", ".")

    return f"""<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<style>
    body {{ font-family: Arial, sans-serif; padding: 40px 60px; color: #1a1a1a; }}
    .header {{ display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 32px; border-bottom: 2px solid #1a1a1a; padding-bottom: 20px; }}
    .header-left h1 {{ font-size: 28px; margin: 0; letter-spacing: 1px; }}
    .header-left p {{ font-size: 12px; color: #666; margin: 4px 0 0; }}
    .header-right {{ text-align: right; }}
    .header-right .inv-number {{ font-size: 18px; font-weight: bold; color: #1a1a1a; }}
    .header-right .inv-date {{ font-size: 12px; color: #666; margin-top: 4px; }}
    .badge-paid {{ display: inline-block; background: #d1fae5; color: #065f46; font-size: 11px; font-weight: bold; padding: 3px 12px; border-radius: 20px; margin-top: 6px; }}
    .parties {{ display: flex; gap: 40px; margin: 24px 0; }}
    .party {{ flex: 1; }}
    .party-label {{ font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 6px; }}
    .party-name {{ font-size: 14px; font-weight: bold; }}
    .party-detail {{ font-size: 12px; color: #555; margin-top: 2px; }}
    table.items {{ width: 100%; border-collapse: collapse; margin: 24px 0; font-size: 13px; }}
    table.items th {{ background: #1a1a1a; color: #fff; padding: 10px 12px; text-align: left; }}
    table.items td {{ padding: 10px 12px; border-bottom: 1px solid #eee; }}
    table.items tr:last-child td {{ border-bottom: none; }}
    .total-row {{ background: #f8f8f8; font-weight: bold; }}
    .total-row td {{ padding: 12px; font-size: 15px; }}
    .footer {{ margin-top: 40px; text-align: center; font-size: 11px; color: #aaa; border-top: 1px solid #eee; padding-top: 12px; }}
    @media print {{ body {{ padding: 20px 40px; }} }}
</style>
</head>
<body>

<div class="header">
    <div class="header-left">
        <h1>INVOICE</h1>
        <p>PT Tirta SmartHR</p>
    </div>
    <div class="header-right">
        <div class="inv-number">{inv.get("invoice_number", "—")}</div>
        <div class="inv-date">Dibayar: {paid}</div>
        <div class="inv-date">Jatuh tempo: {due}</div>
        <span class="badge-paid">LUNAS</span>
    </div>
</div>

<div class="parties">
    <div class="party">
        <div class="party-label">Dari</div>
        <div class="party-name">PT Tirta SmartHR</div>
        <div class="party-detail">Finance Department</div>
    </div>
    <div class="party">
        <div class="party-label">Kepada</div>
        <div class="party-name">{vendor.get("name", "—")}</div>
        <div class="party-detail">{vendor.get("contact", "")}</div>
        <div class="party-detail">{vendor.get("email", "")}</div>
        <div class="party-detail">{vendor.get("phone", "")}</div>
    </div>
</div>

<table class="items">
    <thead>
        <tr>
            <th>Deskripsi</th>
            <th style="text-align:right">Jumlah</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>{inv.get("description", "Pembayaran invoice") or "Pembayaran invoice"}</td>
            <td style="text-align:right">{amount_fmt}</td>
        </tr>
        <tr class="total-row">
            <td>Total</td>
            <td style="text-align:right">{amount_fmt}</td>
        </tr>
    </tbody>
</table>

<div class="footer">
    <p>Invoice ini digenerate otomatis oleh sistem SmartHR pada {now}</p>
    <p>Dokumen ini merupakan bukti pembayaran yang sah.</p>
</div>

</body>
</html>"""


def generate_pdf(html_content: str) -> Optional[bytes]:
    try:
        from weasyprint import HTML
        return HTML(string=html_content).write_pdf()
    except Exception:
        return None


def invoice_html_base64(inv: dict, vendor: dict) -> str:
    html = invoice_html(inv, vendor)
    return base64.b64encode(html.encode("utf-8")).decode("utf-8")


def invoice_pdf_base64(inv: dict, vendor: dict) -> Optional[str]:
    html = invoice_html(inv, vendor)
    pdf_bytes = generate_pdf(html)
    if pdf_bytes:
        return base64.b64encode(pdf_bytes).decode("utf-8")
    return None
