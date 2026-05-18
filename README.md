# SmartHR — Tirta HRM Platform

Platform manajemen SDM terintegrasi untuk PT Tirta. Mencakup seluruh siklus HR: karyawan, absensi, penggajian (PPh21 TER + BPJS), cuti, rekrutmen, pelatihan, penilaian kinerja, procurement, vendor, pajak, keuangan, dan AI chatbot berbasis RAG atas dokumen SOP perusahaan.

## Arsitektur

```
┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│   Frontend        │────▶│   Backend         │────▶│   PostgreSQL 16   │
│   Next.js 16      │     │   FastAPI         │     │   Port 5432       │
│   Port 3000       │     │   Port 8001       │     └──────────────────┘
└──────────────────┘     └────────┬─────────┘
                                  │
                  ┌───────────────┼───────────────┐
                  │               │               │
          ┌───────▼──────┐ ┌──────▼──────┐ ┌─────▼──────────┐
          │  ChromaDB     │ │    n8n       │ │  Supabase       │
          │  Vector Store │ │  Automation  │ │  Storage        │
          │  Port 8002    │ │  Port 5678   │ │  (opsional)     │
          └──────────────┘ └─────────────┘ └────────────────┘
```

## Tech Stack

| Layer | Teknologi |
|-------|-----------|
| Frontend | Next.js 16, React 19, Tailwind CSS 4, shadcn/ui, TypeScript |
| Backend | FastAPI (Python 3.12), Prisma ORM (asyncio), Uvicorn |
| Database | PostgreSQL 16 — 26 model |
| Auth | JWT (access + refresh token), Argon2 password hashing |
| AI / RAG | ChromaDB vector store + LLM OpenAI-compatible (DeepSeek v4 Pro) |
| Automation | n8n workflow engine |
| PDF | WeasyPrint (slip gaji), PyPDF + python-docx (SOP parser) |
| Storage | Supabase Storage (foto, kontrak, lampiran) |
| Deployment | Railway (backend) + Vercel (frontend) |

## Cara Menjalankan

### Prasyarat

- Docker & Docker Compose
- Git

### 1. Clone

```bash
git clone https://github.com/TedyIrfan/SmartHR-Platform.git
cd SmartHR-Platform
```

### 2. Environment Variables

Buat file `.env` di root:

```env
LLM_API_KEY=sk-xxxxxxxx
LLM_API_BASE=https://opencode.ai/zen/go/v1
LLM_MODEL=deepseek-v4-pro
```

Variabel lain (JWT secret, Supabase, n8n key) sudah ada default di `docker-compose.yml` — ganti sebelum production.

### 3. Jalankan dengan Docker

```bash
docker compose up -d
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:8001 |
| API Docs | http://localhost:8001/docs |
| n8n | http://localhost:5678 |
| ChromaDB | http://localhost:8002 |
| pgAdmin | http://localhost:5050 |

```bash
docker compose down   # stop semua container
```

### 4. Seed Data Demo

```bash
docker compose exec backend python seed.py
```

### 5. Akun Demo

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@tirta.id | admin123 |
| HRD | hrd@tirta.id | hrd123 |
| Finance | finance@tirta.id | finance123 |
| Employee | andi@tirta.id | andi123 |

### Menjalankan Manual (tanpa Docker)

**Backend:**
```bash
cd backend
pip install -r requirements.txt
prisma generate
prisma db push
uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

### Update Prisma Schema

Setiap kali `backend/prisma/schema.prisma` berubah:

```bash
# Via Docker
docker compose exec backend bash -c "prisma generate && prisma db push"

# Manual
cd backend && prisma generate && prisma db push
```

---

## Fitur

### Manajemen Karyawan
- CRUD karyawan lengkap: foto, kontrak (PDF), tipe kontrak (tetap/kontrak)
- Alert kontrak hampir habis
- Filter per departemen, posisi, status
- Generate kontrak otomatis (PDF)

### Absensi
- Clock-in / clock-out harian
- Deteksi keterlambatan otomatis berdasarkan `WorkSchedule`
- Rekap kehadiran dengan multi-filter
- Koreksi manual oleh HRD/Admin
- Auto-mark absent via n8n scheduler

### Penggajian
- **PPh21 TER** sesuai PMK-168/PMK.03/2023
  - Jan–Nov: Bruto × TER (Kategori A/B/C berdasarkan PTKP)
  - Desember: Rekonsiliasi tahunan dengan tarif progresif Pasal 17
- **BPJS**: JHT, JP, JKK, JKM, Kesehatan (potongan karyawan + kontribusi perusahaan)
- 7 status PTKP: TK/0–TK/3, K/0–K/3
- Lembur otomatis dari data absensi
- Skema pajak: gross / net / gross-up per departemen
- Bulk payroll calculation + bulk payment
- Slip gaji PDF (WeasyPrint)
- Aturan payroll fleksibel per departemen via `PayrollRule`

### SOP & AI Chatbot
- Upload SOP (PDF/DOCX) → parsing → ChromaDB vector store
- **AI SOP Extraction**: AI baca SOP → ekstrak aturan jam kerja, lembur, pajak → JSON terstruktur
- **Approval workflow**: HRD review aturan hasil AI → approve → otomatis buat `PayrollRule` & `WorkSchedule`
- Chat RAG dengan konteks SOP perusahaan
- Role-based system prompt (karyawan lihat data pribadi, HRD lihat ringkasan organisasi)
- Fallback keyword search jika ChromaDB tidak tersedia
- Retensi: maks 30 sesi/user, maks 50 pesan/sesi

### Cuti & Pengajuan
- 7 tipe: cuti tahunan, menikah, melahirkan, izin, sakit, lembur, reimbursement
- Kuota cuti tahunan (12 hari)
- HRD approve/reject + notifikasi otomatis
- Upload lampiran (surat dokter, dll)

### Keuangan
- Transaksi pemasukan & pengeluaran per kategori
- Department budget dengan peringatan over-limit
- Laporan P&L & cash flow
- Transaksi ≥ Rp50jt wajib persetujuan Admin
- Export Excel (transaksi + payroll)
- Generate invoice PDF

### Procurement & Vendor
- Purchase request dengan approval Finance
- Tingkat urgensi (low/medium/high) dan kategori (software/hardware/event/office)
- Direktori vendor + tracking faktur (pending/paid/overdue)

### Pajak
- Tracking PPh21, PPN, PPh Badan, PPh Final
- Status pembayaran + NTPN
- Kalkulasi otomatis dari data payroll

### Modul Lain
- **Rekrutmen**: Lowongan pekerjaan per departemen
- **Pelatihan**: Program training dengan jadwal & trainer
- **Penilaian Kinerja**: Rating 1–5 + rekomendasi (promote/maintain/demote)
- **Promosi**: Pengajuan kenaikan gaji (HRD → Finance → Admin)
- **Isu**: Pelaporan & tracking masalah karyawan
- **Notifikasi**: In-app, polling 30 detik
- **Audit Log**: Immutable, Admin-only — semua aksi sensitif tercatat

---

## RBAC (Role-Based Access Control)

| Modul | Admin | HRD | Finance | Employee |
|-------|:-----:|:---:|:-------:|:--------:|
| Karyawan (CRUD) | ✅ | ✅ | ❌ | ❌ |
| Karyawan (lihat sendiri) | ✅ | ✅ | ✅ | ✅ |
| Absensi (clock-in/out) | ✅ | ✅ | ✅ | ✅ |
| Absensi (rekap/koreksi) | ✅ | ✅ | ❌ | ❌ |
| Gaji (input/approve) | ✅ | ✅ | ✅ | ❌ |
| Slip gaji sendiri | ✅ | ✅ | ✅ | ✅ |
| Keuangan (transaksi/anggaran) | ✅ | ❌ | ✅ | ❌ |
| Cuti (ajukan) | ✅ | ✅ | ✅ | ✅ |
| Cuti (approve/reject) | ✅ | ✅ | ❌ | ❌ |
| Penilaian & Pelatihan | ✅ | ✅ | ❌ | ❌ |
| Promosi (approve) | ✅ | ❌ | ✅ | ❌ |
| SOP (upload + AI extract) | ✅ | ✅ | ❌ | ❌ |
| AI Chat | ✅ | ✅ | ✅ | ✅ |
| Pajak & Vendor | ✅ | ❌ | ✅ | ❌ |
| Audit Log | ✅ | ❌ | ❌ | ❌ |
| Register akun baru | ✅ | ✅ (Employee only) | ❌ | ❌ |

---

## n8n Automation

| Workflow | Trigger | Fungsi |
|----------|---------|--------|
| Daily Absence Check | Cron (tiap jam) | Karyawan belum clock-in → auto-mark absent |
| Late Detection | Webhook (on clock-in) | Deteksi keterlambatan → notifikasi HRD |
| Monthly Payroll | Cron (tiap 24 jam) | Cek akhir bulan → kalkulasi payroll otomatis |

---

## Struktur Direktori

```
SmartHR/
├── backend/
│   ├── app/
│   │   ├── routes/          # 18 route modules
│   │   │   ├── finance/     # budgets, transactions, reports
│   │   │   └── *.py         # auth, employee, attendance, payroll, ...
│   │   ├── schemas/         # Pydantic request/response models
│   │   ├── services/        # Business logic
│   │   │   ├── tax_calculator.py
│   │   │   ├── slip_generator.py
│   │   │   ├── sop_extraction_service.py
│   │   │   ├── contract_generator.py
│   │   │   ├── invoice_generator.py
│   │   │   ├── rag_service.py
│      │   └── llm_service.py
│   │   ├── middleware/      # Auth + RBAC
│   │   └── database.py
│   ├── prisma/
│   │   └── schema.prisma    # 26 models
│   ├── seed.py
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── (admin)/     # Dashboard, karyawan, absensi, penggajian, keuangan
│       │   ├── (hrd)/       # Karyawan, absensi, SOP, penilaian, pelatihan, rekrutmen
│       │   ├── (finance)/   # Keuangan, penggajian, anggaran, vendor, pajak
│       │   └── (employee)/  # Absensi, gaji, kinerja, pengajuan, profil
│       ├── components/      # shadcn/ui + custom components
│       ├── contexts/        # Auth state
│       └── lib/             # API client
├── docker-compose.yml       # 6 container orchestration
├── Dockerfile               # Backend image (root)
├── railway.toml             # Railway deployment config
├── frontend/vercel.json     # Vercel deployment config
└── .github/workflows/       # CI/CD pipelines
```

---

## Deployment

### Backend → Railway

1. [railway.app](https://railway.app) → New Project → Deploy from GitHub → pilih repo ini
2. Railway auto-detect `railway.toml` — build dari `Dockerfile` di root
3. Tambah **PostgreSQL** plugin dari Railway dashboard
4. Set environment variables:

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (auto dari plugin) |
| `JWT_SECRET` | random string panjang |
| `LLM_API_KEY` | API key LLM |
| `LLM_API_BASE` | base URL LLM provider |
| `LLM_MODEL` | nama model |
| `ENVIRONMENT` | `production` |

5. Auto-deploy tiap push ke `main`

### Frontend → Vercel

1. [vercel.com](https://vercel.com) → New Project → Import repo ini
2. Root directory: `frontend`
3. Framework: Next.js (auto-detected)
4. Set environment variables:

| Variable | Value |
|----------|-------|
| `NEXT_PUBLIC_API_URL` | URL Railway backend |
| `NEXTAUTH_SECRET` | random string |
| `NEXTAUTH_URL` | URL Vercel production |

5. Auto-deploy tiap push ke `main`

### GitHub Actions Secrets

| Secret | Untuk |
|--------|-------|
| `RAILWAY_TOKEN` | Railway CLI auth |
| `VERCEL_TOKEN` | Vercel CLI auth |
| `NEXT_PUBLIC_API_URL` | Backend URL untuk build |

---

## CI/CD Pipeline

| Workflow | Trigger | Jobs |
|----------|---------|------|
| `CI/CD` | Push/PR ke `main` | Lint, Typecheck, Build, Docker, Integration test |
| `Deploy` | Manual (`workflow_dispatch`) | Deploy Railway + Vercel + smoke test |

---

## License

Private — PT Tirta
