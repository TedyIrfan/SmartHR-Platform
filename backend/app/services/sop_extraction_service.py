"""
SOP Extraction Service

Uses AI (DeepSeek v4 Pro) to extract structured business rules from SOP documents.
Rules extracted: work schedule, overtime rates, payroll policies, tax policies.
"""

import json
from typing import Optional
from app.services.llm_service import chat_completion
from app.database import prisma


EXTRACTION_PROMPT = """Anda adalah AI extractor untuk Sistem HR SmartHR. Tugas Anda adalah membaca dokumen SOP (Standard Operating Procedure) berikut dan mengekstrak semua aturan terkait jam kerja, lembur, dan kebijakan penggajian ke dalam format JSON yang terstruktur.

DOKUMEN SOP:
---
{sop_content}
---

Ekstrak informasi berikut dan keluarkan HANYA dalam format JSON (tanpa markdown code block, tanpa penjelasan):

{{
  "jam_masuk": "HH:MM",
  "jam_pulang": "HH:MM",
  "toleransi_menit": 15,
  "jam_normal_per_hari": 8,
  "tarif_lembur_jam_pertama": 1.5,
  "tarif_lembur_jam_berikutnya": 2.0,
  "pembagi_tarif_per_jam": 173,
  "skema_pajak": "gross",
  "tunjangan_non_pajak": ["uang_makan", "transport"],
  "max_lembur_per_hari": 4,
  "max_lembur_per_minggu": 18,
  "pembulatan_lembur": "30_menit",
  "potongan_telat_per_hari": 50000,
  "potongan_alpha_per_hari": 454545,
  "max_toleransi_telat_bulanan": 3,
  "departemen": "",
  "berlaku_mulai": "YYYY-MM-DD",
  "catatan": ""
}}

Instruksi:
1. Jika informasi tidak ditemukan di SOP, gunakan null atau string kosong.
2. Untuk jam_masuk dan jam_pulang, format harus HH:MM (24 jam).
3. Untuk tarif lembur, gunakan angka desimal (contoh: 1.5 untuk 1.5x).
4. Untuk skema_pajak, pilih salah satu: "gross", "net", "gross-up".
5. Untuk departemen, kosongkan jika berlaku untuk seluruh perusahaan.
6. Jangan tambahkan field selain yang diminta.
7. Output HARUS valid JSON tanpa karakter tambahan."""


async def extract_rules_from_sop(sop_document_id: str) -> dict:
    """
    Extract structured rules from an SOP document using AI.
    
    Args:
        sop_document_id: UUID of the SopsDocument
        
    Returns:
        dict with extracted rules and metadata
    """
    # Get SOP document content
    sop_doc = await prisma.sopsdocument.find_unique(
        where={"id": sop_document_id}
    )
    
    if not sop_doc:
        raise ValueError(f"SOP document with id {sop_document_id} not found")
    
    content = sop_doc.content or ""
    if not content.strip():
        raise ValueError("SOP document has no content")
    
    # Prepare prompt
    prompt = EXTRACTION_PROMPT.format(sop_content=content[:8000])  # Limit to 8k chars
    
    # Call AI
    messages = [
        {"role": "system", "content": "Anda adalah AI extractor untuk sistem HR. Output harus selalu valid JSON."},
        {"role": "user", "content": prompt},
    ]
    
    try:
        ai_response = await chat_completion(messages, temperature=0.1, max_tokens=1500)
    except Exception as e:
        return {
            "success": False,
            "error": f"AI call failed: {str(e)}",
            "raw_response": None,
        }
    
    # Parse JSON response
    try:
        # Clean response (remove markdown code blocks if present)
        cleaned = ai_response.strip()
        if cleaned.startswith("```json"):
            cleaned = cleaned[7:]
        if cleaned.startswith("```"):
            cleaned = cleaned[3:]
        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]
        cleaned = cleaned.strip()
        
        extracted_data = json.loads(cleaned)
        
        # Validate required fields
        validated = _validate_extracted_data(extracted_data)
        
        return {
            "success": True,
            "error": None,
            "raw_response": ai_response,
            "extracted_data": validated,
            "sop_document_id": sop_document_id,
        }
        
    except json.JSONDecodeError as e:
        return {
            "success": False,
            "error": f"Failed to parse AI response as JSON: {str(e)}",
            "raw_response": ai_response,
        }


def _validate_extracted_data(data: dict) -> dict:
    """Validate and set defaults for extracted data."""
    defaults = {
        "jam_masuk": None,
        "jam_pulang": None,
        "toleransi_menit": None,
        "jam_normal_per_hari": None,
        "tarif_lembur_jam_pertama": None,
        "tarif_lembur_jam_berikutnya": None,
        "pembagi_tarif_per_jam": None,
        "skema_pajak": None,
        "tunjangan_non_pajak": [],
        "max_lembur_per_hari": None,
        "max_lembur_per_minggu": None,
        "pembulatan_lembur": None,
        "potongan_telat_per_hari": None,
        "potongan_alpha_per_hari": None,
        "max_toleransi_telat_bulanan": None,
        "departemen": "",
        "berlaku_mulai": None,
        "catatan": "",
    }
    
    result = {}
    for key, default in defaults.items():
        value = data.get(key, default)
        
        # Type validation
        if key in ["toleransi_menit", "jam_normal_per_hari", "max_lembur_per_hari", "max_lembur_per_minggu", "max_toleransi_telat_bulanan"]:
            if value is not None:
                try:
                    value = int(float(value))
                except (ValueError, TypeError):
                    value = None
                    
        elif key in ["tarif_lembur_jam_pertama", "tarif_lembur_jam_berikutnya", "pembagi_tarif_per_jam", "potongan_telat_per_hari", "potongan_alpha_per_hari"]:
            if value is not None:
                try:
                    value = float(value)
                except (ValueError, TypeError):
                    value = None
        
        result[key] = value
    
    return result


async def save_extracted_rule(
    sop_document_id: str,
    extracted_data: dict,
    status: str = "draft",
) -> dict:
    """
    Save extracted rules to database.
    
    Returns:
        The created SopExtractedRule record
    """
    rule = await prisma.sopextractedrule.create(
        data={
            "sop_document_id": sop_document_id,
            "extracted_json": json.dumps(extracted_data, ensure_ascii=False),
            "status": status,
        }
    )
    return rule


async def apply_extracted_rule(rule_id: str) -> dict:
    """
    Apply an approved extracted rule to the system.
    Creates/updates PayrollRule and WorkSchedule based on extracted data.
    
    Returns:
        dict with created rules
    """
    # Get the extracted rule
    rule = await prisma.sopextractedrule.find_unique(
        where={"id": rule_id}
    )
    
    if not rule:
        raise ValueError(f"Rule with id {rule_id} not found")
    
    if rule.status != "approved":
        raise ValueError("Rule must be approved before applying")
    
    data = json.loads(rule.extracted_json)
    department = data.get("departemen", "") or None
    
    created = []
    
    # Create PayrollRule
    payroll_rule = await prisma.payrollrule.create(
        data={
            "department": department,
            "name": f"SOP Rule from {rule.sop_document_id[:8]}",
            "start_time": data.get("jam_masuk") or "08:00",
            "end_time": data.get("jam_pulang") or "17:00",
            "tolerance_minutes": data.get("toleransi_menit") or 15,
            "normal_hours_per_day": data.get("jam_normal_per_hari") or 8,
            "overtime_rate_1": data.get("tarif_lembur_jam_pertama") or 1.5,
            "overtime_rate_2": data.get("tarif_lembur_jam_berikutnya") or 2.0,
            "hourly_rate_divisor": data.get("pembagi_tarif_per_jam") or 173,
            "tax_scheme": data.get("skema_pajak") or "gross",
            "potongan_telat_per_hari": data.get("potongan_telat_per_hari") or 0,
            "potongan_alpha_per_hari": data.get("potongan_alpha_per_hari") or 0,
            "max_toleransi_telat_bln": data.get("max_toleransi_telat_bulanan") or 3,
            "is_active": True,
            "sop_rule_id": rule_id,
        }
    )
    created.append({"type": "payroll_rule", "id": payroll_rule.id})
    
    # Create WorkSchedule
    if data.get("jam_masuk") and data.get("jam_pulang"):
        # Deactivate old schedule for this department
        if department:
            await prisma.workschedule.update_many(
                where={"department": department, "is_active": True},
                data={"is_active": False},
            )
        else:
            await prisma.workschedule.update_many(
                where={"department": "", "is_active": True},
                data={"is_active": False},
            )
        
        schedule = await prisma.workschedule.create(
            data={
                "name": f"Schedule from SOP {rule.sop_document_id[:8]}",
                "start_time": data.get("jam_masuk"),
                "end_time": data.get("jam_pulang"),
                "tolerance_minutes": data.get("toleransi_menit") or 15,
                "department": department or "",
                "is_active": True,
            }
        )
        created.append({"type": "work_schedule", "id": schedule.id})
    
    # Update rule status
    from datetime import datetime
    await prisma.sopextractedrule.update(
        where={"id": rule_id},
        data={
            "status": "applied",
            "applied_at": datetime.now(),
        }
    )
    
    return {
        "success": True,
        "created": created,
    }


async def get_active_payroll_rule(department: Optional[str] = None) -> Optional[dict]:
    """Get active payroll rule for a department (or company-wide fallback)."""
    # Try department-specific first
    if department:
        rule = await prisma.payrollrule.find_first(
            where={
                "department": department,
                "is_active": True,
            },
            order={"created_at": "desc"},
        )
        if rule:
            return dict(rule)
    
    # Fallback to company-wide
    rule = await prisma.payrollrule.find_first(
        where={
            "department": None,
            "is_active": True,
        },
        order={"created_at": "desc"},
    )
    
    if rule:
        return dict(rule)
    
    # Ultimate fallback: hardcoded defaults
    return {
        "start_time": "08:00",
        "end_time": "17:00",
        "tolerance_minutes": 15,
        "normal_hours_per_day": 8,
        "overtime_rate_1": 1.5,
        "overtime_rate_2": 2.0,
        "hourly_rate_divisor": 173,
        "tax_scheme": "gross",
        "potongan_telat_per_hari": 0,
        "potongan_alpha_per_hari": 0,
        "max_toleransi_telat_bln": 3,
    }


async def get_active_work_schedule(department: Optional[str] = None) -> Optional[dict]:
    """Get active work schedule for a department (or company-wide fallback)."""
    if department:
        schedule = await prisma.workschedule.find_first(
            where={
                "department": department,
                "is_active": True,
            },
            order={"created_at": "desc"},
        )
        if schedule:
            return dict(schedule)
    
    # Fallback to company-wide
    schedule = await prisma.workschedule.find_first(
        where={
            "department": "",
            "is_active": True,
        },
        order={"created_at": "desc"},
    )
    
    if schedule:
        return dict(schedule)
    
    return {
        "start_time": "08:00",
        "end_time": "17:00",
        "tolerance_minutes": 15,
    }