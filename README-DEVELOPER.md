# Tirta SmartHR - Developer Guide

## Arsitektur

```
┌─────────────┐     ┌──────────────┐     ┌────────────┐
│  Frontend    │────▶│   Backend    │────▶│ PostgreSQL │
│  Next.js 16  │     │  FastAPI     │     │  Port 5432 │
│  Port 3000   │     │  Port 8001   │     └────────────┘
└─────────────┘     └──────────────┘
```

Frontend selalu manggil API ke `http://localhost:8001` (lihat `.env.local`).

---

## Metode A: Pakai Docker (SATU COMMAND - rekomendasi)

```powershell
cd "C:\Users\irfan\Project Code\Hosroeium"
docker compose up -d
```
Bisa juga dari folder `backend/` — hasilnya sama, semua container tetap nyala.

Sekali jalan, semua langsung hidup:

| Container | Port | Fungsi |
|-----------|------|--------|
| smarthr-frontend | 3000 | Frontend (production mode) |
| smarthr-backend | 8001 | Backend API |
| smarthr-postgres | 5432 | Database |
| smarthr-chromadb | 8002 | Vector DB (buat AI chatbot) |
| smarthr-n8n | 5678 | Automation |
| smarthr-pgadmin | 5050 | Database admin GUI |

**Keuntungan Docker:**
- Satu command, gak perlu install Python/Node.js
- Gak ribet dependency
- Langsung production mode

**Cek status:**
```powershell
docker ps  # lihat container yang jalan
```

**Stop semua:**
```powershell
docker compose down
```

---

## Metode B: Jalanin Manual (buat ngoding/edit)

### Prasyarat
- **PostgreSQL harus nyala di port 5432** (pakai Docker atau langsung)
- Python 3.12+ dan Node.js 18+ sudah terinstall

### Step 1: Nyalakan Backend

Buka **terminal 1**:
```powershell
cd "C:\Users\irfan\Project Code\Hosroeium\backend"

# Install dependencies (cukup sekali aja)
pip install -r requirements.txt

# Generate Prisma client (cukup sekali aja)
cd prisma
prisma generate
cd ..

# Jalankan backend
uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```
✅ Backend siap di `http://localhost:8001`

### Step 2: Nyalakan Frontend

Buka **terminal 2**:

#### Mode Development (buat ngoding/edit)
```powershell
cd "C:\Users\irfan\Project Code\Hosroeium\frontend"
npm run dev
```
- Hot reload aktif → setiap save file, halaman otomatis refresh
- Error stacktrace lengkap
- Pakai Turbopack (lebih cepat build)
- **Tes maksimal 15 case** karena single-threaded

#### Mode Production (buat testing/launching)
```powershell
cd "C:\Users\irfan\Project Code\Hosroeium\frontend"
npm run build
npm run start
```
- Di-build dulu jadi file statis
- Performa lebih cepat
- Tidak ada hot reload
- **Tes bisa sampai 30 case**

### ⚠️ PENTING: Port 3000 gak bisa dipakai 2 proses
Kalau Docker frontend lagi jalan, matiin dulu sebelum `npm run dev`:
```powershell
docker stop smarthr-frontend
```
Begitu juga sebaliknya — kalau `npm run dev` lagi jalan, matiin dulu sebelum Docker:
```powershell
docker compose up -d
```

---

## 2. Cara Cek Mode Saat Ini

Di PowerShell:
```powershell
# Cek proses Node yang jalan
Get-Process -Name "node" -ErrorAction SilentlyContinue | Select-Object Id
```
Atau lihat terminal:
- Ada tulisan `Turbopack` / `▲ Next.js 16.2.4 (Turbopack)` → **Dev mode**
- Ada tulisan `started server` / `Ready in` → **Production mode**

---

## 3. Workflow: Edit di Dev → Launching ke Prod

```
┌────────────┐     ┌────────────┐     ┌────────────┐
│  Edit code │────▶│ npm run    │────▶│ npm run    │
│  di IDE    │     │ dev (cek)  │     │ build      │
└────────────┘     └────────────┘     └────────────┘
                                            │
                                            ▼
                                      ┌────────────┐
                                      │ npm run    │
                                      │ start      │
                                      └────────────┘
```

### Langkah detail:

**1. Edit & test di dev mode:**
```powershell
cd frontend
npm run dev
# Buka http://localhost:3000
# Edit file di src/, simpan, lihat perubahan langsung
```

**2. Setelah puas dengan perubahan:**

Matikan dev server (`Ctrl+C`), lalu:
```powershell
cd frontend
npm run build    # Build ulang (ini yang lama)
npm run start    # Jalanin versi production
```

**3. Verifikasi di production:**
- Buka `http://localhost:3000`, pastikan semua fitur jalan
- Jalankan test (TestSprite) untuk validasi

**PENTING:** Setiap kali ada perubahan di source code, **WAJIB** `npm run build` ulang sebelum `npm run start`. Kalau nggak, production mode tetap pakai build yang lama.

---

## 4. Pindah Mode Tanpa Ribet

### Dari Dev ke Production:
```powershell
# 1. Ctrl+C di terminal dev
# 2. Build & start
cd "C:\Users\irfan\Project Code\Hosroeium\frontend"
npm run build
npm run start
```

### Dari Production ke Dev:
```powershell
# 1. Kill production server
$p = (Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue).OwningProcess | Select-Object -Unique
Stop-Process -Id $p -Force

# 2. Start dev
cd "C:\Users\irfan\Project Code\Hosroeium\frontend"
npm run dev
```

---

## 5. Testing dengan TestSprite

```powershell
# Production mode (30 test) - rekomendasi
cd "C:\Users\irfan\Project Code\Hosroeium"
node "C:\Users\irfan\AppData\Local\npm-cache\_npx\8ddf6bea01b2519d\node_modules\@testsprite\testsprite-mcp\dist\index.js" generateCodeAndExecute

# Kalau ada lock error, hapus dulu:
Remove-Item "testsprite_tests\tmp\execution.lock" -ErrorAction SilentlyContinue
```

---

## Ringkasan

| Kapan | Metode | Mode | Command |
|-------|--------|------|---------|
| Pertama kali setup | Docker (semua) | Production | `docker compose up -d` |
| Ngoding / edit | Manual | Dev | `npm run dev` |
| Testing / launching | Manual | Production | `npm run build` → `npm run start` |
| Setelah edit code | Manual | Rebuild | `npm run build` → `npm run start` |
| Backend (kalau manual) | Manual | - | `uvicorn app.main:app --port 8001` |

**Tips:** Pakai Docker buat testing/launching (gak ribet). Pakai manual `npm run dev` cuma pas lagi ngoding/edit aja.
