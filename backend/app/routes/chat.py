import json
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form
from typing import Optional
from datetime import datetime, date
from app.database import prisma
from app.schemas.chat import (
    ChatRequest,
    ChatResponse,
    DocumentResponse,
    DocumentUploadResponse,
    ChatSessionResponse,
    ChatHistoryResponse,
)
from app.middleware.auth import get_current_user, require_role
from app.services.document_parser import extract_text
from app.services.rag_service import add_document, delete_document, query_similar
from app.services.llm_service import chat_completion
from app.services.sop_extraction_service import (
    extract_rules_from_sop,
    save_extracted_rule,
    apply_extracted_rule,
)

router = APIRouter(tags=["ai"])

MAX_UPLOAD_SIZE = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {"pdf", "docx"}
MAX_HISTORY_MESSAGES = 20
MAX_SESSIONS_PER_USER = 30
MAX_MESSAGES_PER_SESSION = 50

# ─── Document Upload ────────────────────────────────────────────────────────

@router.post("/api/rag/upload", response_model=DocumentUploadResponse)
async def upload_sop_document(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Nama file tidak valid")

    ext = file.filename.lower().rsplit(".", 1)[-1] if "." in file.filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Format file {ext} tidak didukung. Gunakan PDF atau DOCX.")

    content = await file.read()
    if len(content) > MAX_UPLOAD_SIZE:
        raise HTTPException(status_code=400, detail=f"Ukuran file maksimal {MAX_UPLOAD_SIZE // (1024*1024)} MB")

    try:
        text = await extract_text(content, file.filename)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not text.strip():
        raise HTTPException(status_code=400, detail="Dokumen kosong atau tidak mengandung teks yang bisa diekstrak")

    existing = await prisma.sopsdocument.find_first(where={"filename": file.filename})
    if existing:
        await delete_document(existing.id)
        await prisma.sopsdocument.delete(where={"id": existing.id})

    doc = await prisma.sopsdocument.create(
        data={
            "filename": file.filename,
            "title": title or file.filename.rsplit(".", 1)[0],
            "file_size": len(content),
            "content": text,
            "description": description,
            "uploaded_by": current_user["id"],
        }
    )

    metadata = {"doc_id": doc.id, "filename": file.filename, "title": title or file.filename.rsplit(".", 1)[0]}
    chunk_count = await add_document(doc.id, text, metadata)

    await prisma.sopsdocument.update(where={"id": doc.id}, data={"chunk_count": chunk_count})

    return {
        "message": f"Dokumen berhasil diupload. {chunk_count} chunks diproses ke vector database.",
        "document": DocumentResponse.from_doc({**doc.model_dump(), "chunk_count": chunk_count}),
    }


@router.get("/api/rag/documents")
async def list_sop_documents(current_user: dict = Depends(get_current_user)):
    docs = await prisma.sopsdocument.find_many(order={"created_at": "desc"})
    return [DocumentResponse.from_doc(d) for d in docs]


@router.get("/api/rag/documents/{doc_id}")
async def get_sop_document(doc_id: str, current_user: dict = Depends(get_current_user)):
    doc = await prisma.sopsdocument.find_unique(where={"id": doc_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    return DocumentResponse.from_doc(doc)


@router.delete("/api/rag/documents/{doc_id}")
async def delete_sop_document(doc_id: str, current_user: dict = Depends(require_role("Admin", "HRD"))):
    doc = await prisma.sopsdocument.find_unique(where={"id": doc_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    await delete_document(doc_id)
    await prisma.sopsdocument.delete(where={"id": doc_id})
    return {"message": f"Dokumen {doc.filename} berhasil dihapus"}


# ─── Chat ────────────────────────────────────────────────────────────────────

@router.post("/api/chat", response_model=ChatResponse)
async def chat(body: ChatRequest, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    user_role = current_user["role"]
    session_id = body.session_id

    if session_id:
        session = await prisma.chatsession.find_first(where={"id": session_id, "user_id": user_id})
        if not session:
            raise HTTPException(status_code=404, detail="Sesi chat tidak ditemukan")
    else:
        await _enforce_session_limit(user_id)
        title = body.message[:50] + ("..." if len(body.message) > 50 else "")
        session = await prisma.chatsession.create(data={"user_id": user_id, "title": title})
        session_id = session.id

    # Simpan pesan user
    await prisma.chatmessage.create(data={"session_id": session_id, "role": "user", "content": body.message})
    await _enforce_message_limit(session_id)

    # Ambil histori percakapan
    recent_messages = await prisma.chatmessage.find_many(
        where={"session_id": session_id}, order={"created_at": "asc"}, take=MAX_HISTORY_MESSAGES
    )

    # Cari dokumen SOP relevan
    sop_sources = await query_similar(body.message, n_results=5)

    # Fallback: keyword search from DB when ChromaDB unavailable
    if not sop_sources:
        keywords = [w.lower() for w in body.message.split() if len(w) > 2]
        if keywords:
            docs = await prisma.sopsdocument.find_many(where={"content": {"not": None}})
            for doc in docs:
                if not doc.content:
                    continue
                content_lower = doc.content.lower()
                matches = sum(1 for kw in keywords if kw in content_lower)
                if matches >= 2:
                    lines = doc.content.split("\n")
                    relevant_lines = [line.strip() for line in lines if any(kw in line.lower() for kw in keywords)]
                    excerpt = "\n".join(relevant_lines[:10])
                    if excerpt:
                        sop_sources.append({
                            "doc_id": doc.id,
                            "filename": doc.filename,
                            "title": doc.title or doc.filename,
                            "content": excerpt,
                            "excerpt": excerpt[:300],
                            "score": 0.5,
                        })

    # Bangun system prompt dengan konteks role-based
    system_prompt = await _build_system_prompt(user_id, user_role, sop_sources)

    # Bangun messages untuk LLM
    llm_messages = [{"role": "system", "content": system_prompt}]
    for msg in recent_messages:
        llm_messages.append({"role": msg.role, "content": msg.content})

    # Panggil LLM
    try:
        answer = await chat_completion(llm_messages)
    except Exception as e:
        answer = f"Maaf, terjadi kesalahan saat menghubungi AI: {str(e)}"

    # Siapkan sumber
    sources_for_response = []
    sources_for_db = []
    for s in sop_sources:
        sources_for_response.append({"filename": s["filename"], "title": s["title"], "excerpt": s["excerpt"]})
        sources_for_db.append({"filename": s["filename"], "title": s["title"], "excerpt": s["excerpt"]})

    # Simpan respons AI
    await prisma.chatmessage.create(
        data={
            "session_id": session_id,
            "role": "assistant",
            "content": answer,
            "sources": json.dumps(sources_for_db) if sources_for_db else None,
        }
    )

    await prisma.chatsession.update(where={"id": session_id}, data={"updated_at": datetime.now()})

    return ChatResponse(session_id=session_id, message=answer, sources=sources_for_response)


# ─── Chat Sessions ───────────────────────────────────────────────────────────

@router.get("/api/chat/sessions")
async def list_chat_sessions(current_user: dict = Depends(get_current_user)):
    sessions = await prisma.chatsession.find_many(
        where={"user_id": current_user["id"]}, order={"updated_at": "desc"}, include={"messages": True}
    )
    result = []
    for s in sessions:
        result.append(
            ChatSessionResponse(
                id=s.id, title=s.title, created_at=str(s.created_at), updated_at=str(s.updated_at), message_count=len(s.messages)
            ).model_dump()
        )
    return result


@router.get("/api/chat/sessions/{session_id}")
async def get_chat_session(session_id: str, current_user: dict = Depends(get_current_user)):
    session = await prisma.chatsession.find_first(
        where={"id": session_id, "user_id": current_user["id"]}, include={"messages": True}
    )
    if not session:
        raise HTTPException(status_code=404, detail="Sesi chat tidak ditemukan")

    sorted_messages = sorted(session.messages, key=lambda m: m.created_at)
    messages = []
    for m in sorted_messages:
        msg_sources = []
        if m.sources:
            try:
                msg_sources = json.loads(m.sources)
            except (json.JSONDecodeError, TypeError):
                pass
        messages.append({"id": m.id, "role": m.role, "content": m.content, "sources": msg_sources, "created_at": str(m.created_at)})

    return ChatHistoryResponse(session_id=session.id, title=session.title, messages=messages)


@router.delete("/api/chat/sessions/{session_id}")
async def delete_chat_session(session_id: str, current_user: dict = Depends(get_current_user)):
    session = await prisma.chatsession.find_first(where={"id": session_id, "user_id": current_user["id"]})
    if not session:
        raise HTTPException(status_code=404, detail="Sesi chat tidak ditemukan")
    await prisma.chatsession.delete(where={"id": session_id})
    return {"message": "Sesi chat berhasil dihapus"}


# ─── Retention Policy ────────────────────────────────────────────────────────

async def _enforce_session_limit(user_id: str):
    total = await prisma.chatsession.count(where={"user_id": user_id})
    if total is not None and isinstance(total, int) and total >= MAX_SESSIONS_PER_USER:
        sessions = await prisma.chatsession.find_many(
            where={"user_id": user_id}, order={"created_at": "asc"}, take=total - MAX_SESSIONS_PER_USER + 1
        )
        for s in sessions:
            await prisma.chatsession.delete(where={"id": s.id})


async def _enforce_message_limit(session_id: str):
    count = await prisma.chatmessage.count(where={"session_id": session_id})
    if count is not None and isinstance(count, int) and count > MAX_MESSAGES_PER_SESSION:
        oldest = await prisma.chatmessage.find_many(
            where={"session_id": session_id}, order={"created_at": "asc"}, take=count - MAX_MESSAGES_PER_SESSION
        )
        for m in oldest:
            await prisma.chatmessage.delete(where={"id": m.id})


# ─── Role-Based Context Builder ──────────────────────────────────────────────

async def _build_system_prompt(user_id: str, user_role: str, sop_sources: list[dict]) -> str:
    employee = await prisma.employee.find_unique(where={"user_id": user_id})
    employee_name = employee.full_name if employee else "Pengguna"
    department = employee.department if employee else ""

    prompt = f"""Anda adalah AI Assistant untuk SmartHR, platform manajemen kepegawaian terintegrasi.

Nama pengguna: {employee_name}
Role: {user_role}
Departemen: {department}

Tugas Anda:
1. Jawab pertanyaan dengan sopan dan profesional dalam Bahasa Indonesia.
2. Gunakan data dari konteks yang disediakan. Jika data tidak tersedia, katakan dengan jujur.
3. Selalu sebutkan sumber dokumen SOP jika jawaban berasal dari dokumen.
"""

    personal_context = await _get_role_context(user_id, user_role, employee)
    if personal_context:
        prompt += f"\n--- DATA & KONTEKS ---\n{personal_context}\n"

    if sop_sources:
        prompt += "\n--- DOKUMEN SOP RELEVAN ---\n"
        for i, src in enumerate(sop_sources, 1):
            prompt += f"\nSumber {i}: {src['filename']} (Judul: {src.get('title', 'N/A')})\nIsi: {src['content']}\n"

    prompt += "\n--- ATURAN PENTING ---\n"
    prompt += "- Jawaban HARUS dalam Bahasa Indonesia.\n"
    prompt += "- Jika pertanyaan tentang data absensi/gaji dan Anda memiliki DATA & KONTEKS di atas, gunakan data tersebut.\n"
    prompt += "- Jika pertanyaan tentang SOP/prosedur/kebijakan dan ada DOKUMEN SOP RELEVAN, jawab berdasarkan dokumen.\n"
    prompt += "- Jika tidak ada data maupun dokumen relevan, katakan: 'Maaf, saya tidak memiliki informasi yang cukup. Silakan hubungi HRD.'\n"

    return prompt


async def _get_role_context(user_id: str, user_role: str, employee) -> str:
    if not employee:
        return ""

    parts = []
    emp_id = employee.id
    today = date.today()
    month_str = today.strftime("%Y-%m")

    # === EMPLOYEE: data sendiri ===
    parts.append(await _context_self_attendance(emp_id, month_str, today))
    parts.append(await _context_self_salary(emp_id))
    parts.append(await _context_work_schedule())

    # === HRD: data semua karyawan ===
    if user_role in ("HRD", "Admin"):
        parts.append(await _context_hrd_overview(month_str, today))
        parts.append(await _context_employee_list())

    # === Finance: data keuangan ===
    if user_role in ("Finance", "Admin"):
        parts.append(await _context_finance_overview(month_str))

    # === Admin: statistik sistem ===
    if user_role == "Admin":
        parts.append(await _context_admin_stats())

    return "\n".join(p for p in parts if p)


# --- Employee context helpers ---

async def _context_self_attendance(emp_id: str, month_str: str, today: date) -> str:
    records = await prisma.attendancerecord.find_many(
        where={"employee_id": emp_id, "date": {"startsWith": month_str[:7]}},
        order={"date": "asc"},
    )
    if not records:
        return f"Absensi {month_str}: belum ada data."
    present = sum(1 for r in records if r.status == "present")
    late = sum(1 for r in records if r.status == "late")
    absent = sum(1 for r in records if r.status == "absent")
    today_str = today.strftime("%Y-%m-%d")
    today_r = next((r for r in records if r.date == today_str), None)
    lines = [f"Absensi Anda ({month_str}): Hadir {present}, Terlambat {late}, Tidak Hadir {absent}"]
    if today_r:
        dur = ""
        if today_r.clock_out:
            dur = f", durasi {round((today_r.clock_out - today_r.clock_in).total_seconds() / 3600, 1)} jam"
        lines.append(f"Hari ini: {today_r.status} (clock-in: {str(today_r.clock_in)[:19]}{dur})")
    else:
        lines.append(f"Hari ini ({today_str}): belum absen.")
    return "\n".join(lines)


async def _context_self_salary(emp_id: str) -> str:
    lines = []
    salary = await prisma.salary.find_unique(where={"employee_id": emp_id})
    if salary:
        lines.append(f"Gaji Anda: Rp {salary.base_salary:,.0f} + tunjangan Rp {salary.fixed_allowance:,.0f}, PTKP: {salary.ptkp_status}")
    last = await prisma.payroll.find_first(where={"employee_id": emp_id}, order={"created_at": "desc"})
    if last:
        lines.append(f"Penggajian terakhir ({last.period}): bersih Rp {last.nett_salary:,.0f}, status: {last.status}")
    return "\n".join(lines)


async def _context_work_schedule() -> str:
    s = await prisma.workschedule.find_first(where={"is_active": True})
    if s:
        return f"Jam kerja: {s.start_time}-{s.end_time}, toleransi {s.tolerance_minutes} menit."
    return ""


# --- HRD context helpers ---

async def _context_hrd_overview(month_str: str, today: date) -> str:
    today_str = today.strftime("%Y-%m-%d")
    total_emp = await prisma.employee.count(where={"status": "active"})
    today_att = await prisma.attendancerecord.count(where={"date": today_str})
    absent_today = (total_emp or 0) - (today_att or 0)
    month_records = await prisma.attendancerecord.find_many(where={"date": {"startsWith": month_str[:7]}})
    late_count = sum(1 for r in month_records if r.status == "late")
    absent_count = sum(1 for r in month_records if r.status == "absent")
    return (
        f"Overview HRD: {total_emp} karyawan aktif.\n"
        f"Hari ini: {today_att} sudah absen, {max(0, absent_today)} belum.\n"
        f"Bulan {month_str}: {late_count} terlambat, {absent_count} tidak hadir."
    )


async def _context_employee_list() -> str:
    emps = await prisma.employee.find_many(where={"status": "active"}, order={"full_name": "asc"}, take=100)
    if not emps:
        return ""
    lines = [f"Daftar {len(emps)} karyawan aktif:"]
    for e in emps:
        lines.append(f"  - {e.full_name} | NIP: {e.nip} | Dept: {e.department} | Jabatan: {e.position}")
    return "\n".join(lines)


# --- Finance context helpers ---

async def _context_finance_overview(month_str: str) -> str:
    lines = []
    payrolls = await prisma.payroll.find_many(where={"period": month_str, "status": {"in": ["final", "paid"]}})
    if payrolls:
        total_payroll = sum(p.nett_salary for p in payrolls)
        lines.append(f"Total penggajian {month_str}: Rp {total_payroll:,.0f} ({len(payrolls)} karyawan)")

    txns = await prisma.financetransaction.find_many(where={"transaction_date": {"startsWith": month_str[:7]}})
    if txns:
        income = sum(t.amount for t in txns if t.type == "income")
        expense = sum(t.amount for t in txns if t.type == "expense")
        lines.append(f"Keuangan {month_str}: Pemasukan Rp {income:,.0f}, Pengeluaran Rp {expense:,.0f}, Saldo Rp {income - expense - total_payroll if payrolls else income - expense:,.0f}")
    return "\n".join(lines)


# --- Admin context helpers ---

async def _context_admin_stats() -> str:
    total_users = await prisma.user.count()
    total_emp = await prisma.employee.count()
    total_docs = await prisma.sopsdocument.count()
    total_sessions = await prisma.chatsession.count()
    return f"Statistik Sistem: {total_users} user, {total_emp} karyawan, {total_docs} dokumen SOP, {total_sessions} sesi chat."


# ─── SOP Extraction & Rules Management ──────────────────────────────────────

@router.post("/api/sop/{doc_id}/extract", response_model=dict)
async def extract_sop_rules(
    doc_id: str,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    """Extract structured rules from an SOP document using AI."""
    try:
        result = await extract_rules_from_sop(doc_id)
        if not result["success"]:
            raise HTTPException(status_code=422, detail=result["error"])
        
        # Save to database
        saved = await save_extracted_rule(
            sop_document_id=doc_id,
            extracted_data=result["extracted_data"],
            status="draft",
        )
        
        return {
            "success": True,
            "rule_id": saved.id,
            "extracted_data": result["extracted_data"],
            "message": "Aturan berhasil diekstrak dari SOP. Silakan review sebelum diterapkan.",
        }
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal mengekstrak aturan: {str(e)}")


@router.get("/api/sop/rules", response_model=dict)
async def list_extracted_rules(
    status: Optional[str] = None,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    """List all extracted SOP rules with optional status filter."""
    where = {}
    if status:
        where["status"] = status
    
    rules = await prisma.sopextractedrule.find_many(
        where=where,
        order={"created_at": "desc"},
        include={"sop_document": True},
    )
    
    return {
        "data": [
            {
                "id": r.id,
                "sop_document_id": r.sop_document_id,
                "sop_title": r.sop_document.title if r.sop_document else None,
                "status": r.status,
                "extracted_data": json.loads(r.extracted_json) if r.extracted_json else None,
                "approved_by": r.approved_by,
                "approved_at": r.approved_at.isoformat() if r.approved_at else None,
                "applied_at": r.applied_at.isoformat() if r.applied_at else None,
                "created_at": r.created_at.isoformat(),
            }
            for r in rules
        ],
        "total": len(rules),
    }


@router.post("/api/sop/rules/{rule_id}/approve", response_model=dict)
async def approve_extracted_rule(
    rule_id: str,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    """Approve an extracted rule so it can be applied to the system."""
    rule = await prisma.sopextractedrule.find_unique(where={"id": rule_id})
    if not rule:
        raise HTTPException(status_code=404, detail="Aturan tidak ditemukan")
    
    if rule.status not in ["draft", "pending"]:
        raise HTTPException(status_code=400, detail=f"Aturan sudah dalam status: {rule.status}")
    
    updated = await prisma.sopextractedrule.update(
        where={"id": rule_id},
        data={
            "status": "approved",
            "approved_by": current_user["id"],
            "approved_at": datetime.now(),
        }
    )
    
    return {
        "success": True,
        "message": "Aturan berhasil disetujui. Siap untuk diterapkan ke sistem.",
        "rule_id": updated.id,
        "status": updated.status,
    }


@router.post("/api/sop/rules/{rule_id}/reject", response_model=dict)
async def reject_extracted_rule(
    rule_id: str,
    notes: Optional[str] = None,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    """Reject an extracted rule."""
    rule = await prisma.sopextractedrule.find_unique(where={"id": rule_id})
    if not rule:
        raise HTTPException(status_code=404, detail="Aturan tidak ditemukan")
    
    updated = await prisma.sopextractedrule.update(
        where={"id": rule_id},
        data={
            "status": "rejected",
            "notes": notes or "Ditolak oleh HRD/Admin",
        }
    )
    
    return {
        "success": True,
        "message": "Aturan ditolak.",
        "rule_id": updated.id,
    }


@router.post("/api/sop/rules/{rule_id}/apply", response_model=dict)
async def apply_sop_rule(
    rule_id: str,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    """Apply an approved extracted rule to the system (PayrollRule + WorkSchedule)."""
    try:
        result = await apply_extracted_rule(rule_id)
        return {
            "success": True,
            "message": "Aturan berhasil diterapkan ke sistem.",
            "created": result["created"],
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal menerapkan aturan: {str(e)}")


@router.get("/api/sop/rules/{rule_id}", response_model=dict)
async def get_extracted_rule_detail(
    rule_id: str,
    current_user: dict = Depends(require_role("Admin", "HRD")),
):
    """Get detail of a specific extracted rule."""
    rule = await prisma.sopextractedrule.find_unique(
        where={"id": rule_id},
        include={"sop_document": True},
    )
    if not rule:
        raise HTTPException(status_code=404, detail="Aturan tidak ditemukan")
    
    return {
        "id": rule.id,
        "sop_document_id": rule.sop_document_id,
        "sop_title": rule.sop_document.title if rule.sop_document else None,
        "status": rule.status,
        "extracted_data": json.loads(rule.extracted_json) if rule.extracted_json else None,
        "approved_by": rule.approved_by,
        "approved_at": rule.approved_at.isoformat() if rule.approved_at else None,
        "applied_at": rule.applied_at.isoformat() if rule.applied_at else None,
        "notes": rule.notes,
        "created_at": rule.created_at.isoformat(),
    }
