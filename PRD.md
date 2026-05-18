# Product Requirements Document (PRD)
## SmartHR — Sistem Manajemen Sumber Daya Manusia Terintegrasi
### PT Tirta

---

## 1. Pendahuluan

### 1.1 Tujuan Dokumen
Dokumen ini mendefinisikan spesifikasi lengkap produk SmartHR — platform manajemen SDM terintegrasi yang mencakup absensi, penggajian, keuangan, cuti, rekrutmen, pelatihan, penilaian kinerja, dan AI chatbot berbasis dokumen SOP.

### 1.2 Ruang Lingkup
SmartHR dirancang untuk mengelola seluruh siklus karyawan dari perekrutan hingga pengembangan karier, dengan otomatisasi perhitungan pajak (PPh21 TER), BPJS, lembur, dan integrasi AI untuk membaca dan menerapkan kebijakan dari dokumen SOP perusahaan.

### 1.3 Definisi & Singkatan
| Singkatan | Definisi |
|---|---|
| HRD | Human Resources Department |
| PPh21 | Pajak Penghasilan Pasal 21 |
| PTKP | Penghasilan Tidak Kena Pajak |
| TER | Tabel Efektif Rata-rata |
| BPJS | Badan Penyelenggara Jaminan Sosial |
| JHT | Jaminan Hari Tua |
| JP | Jaminan Pensiun |
| RAG | Retrieval-Augmented Generation |
| SOP | Standard Operating Procedure |
| RBAC | Role-Based Access Control |

---

## 2. Gambaran Produk

### 2.1 Visi Produk
Menjadi platform HR terintegrasi yang mengurangi beban administrasi manual, memastikan kepatuhan perpajakan dan ketenagakerjaan, serta memberikan pengalaman self-service bagi karyawan melalui AI assistant.

### 2.2 Target Pengguna
| Role | Jumlah | Deskripsi |
|---|---|---|
| Admin | 1–3 orang | Super user, mengelola sistem dan user |
| HRD | 2–5 orang | Mengelola karyawan, absensi, cuti, rekrutmen, pelatihan |
| Finance | 2–3 orang | Mengelola penggajian, pajak, anggaran, vendor |
| Karyawan | 50–500 orang | Self-service absensi, lihat gaji, ajukan cuti, chat AI |

### 2.3 Arsitektur Sistem
```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Frontend    │────▶│  Backend     │────▶│  PostgreSQL  │
│  Next.js 16  │     │  FastAPI     │     │  Port 5432   │
│  Port 3000   │     │  Port 8001   │     └──────────────┘
└──────────────┘     └──────┬───────┘            │
                            │                    │
               ┌─────────────┼─────────────┐     │
               │             │             │     │
         ┌─────▼────┐  ┌────▼─────┐  ┌────▼─────▼──┐
         │ ChromaDB │  │   n8n    │  │   Prisma    │
         │ Vector   │  │ Auto-    │  │   ORM       │
         │ Port 8002│  │ mation   │  │             │
         └──────────┘  │ Port 5678│  └─────────────┘
                       └──────────┘
```

---

## 3. Modul & Fitur

### 3.1 Modul 1: Autentikasi & Autorisasi (RBAC)

#### 3.1.1 Deskripsi
Sistem login dengan JWT (access + refresh token), hashing password dengan Argon2, dan kontrol akses berbasis peran.

#### 3.1.2 User Stories
- Sebagai karyawan, saya ingin login dengan email dan password agar bisa mengakses fitur sesuai role saya.
- Sebagai admin, saya ingin bisa membuat akun baru untuk karyawan agar mereka bisa langsung menggunakan sistem.
- Sebagai sistem, saya ingin token access expired setelah 15 menit dan bisa refresh otomatis agar tetap aman.

#### 3.1.3 Persyaratan Fungsional
| ID | Persyaratan | Prioritas |
|---|---|---|
| AUTH-001 | Login dengan email + password, return access & refresh token | Must Have |
| AUTH-002 | Register akun baru (Admin/HRD only) | Must Have |
| AUTH-003 | JWT access token expire 15 menit, refresh token 7 hari | Must Have |
| AUTH-004 | Role-based access control: Admin, HRD, Finance, Employee | Must Have |
| AUTH-005 | Middleware proteksi endpoint berdasarkan role | Must Have |

#### 3.1.4 Role Permissions Matrix
| Modul | Admin | HRD | Finance | Employee |
|---|---|:---:|:---:|:---:|
| Karyawan (CRUD) | ✅ | ✅ | ❌ | ❌ |
| Karyawan (lihat sendiri) | ✅ | ✅ | ✅ | ✅ |
| Absensi (clock-in/out) | ✅ | ✅ | ✅ | ✅ |
| Absensi (rekap/koreksi) | ✅ | ✅ | ❌ | ❌ |
| Gaji (input data) | ✅ | ✅ | ❌ | ❌ |
| Gaji (approve/payroll) | ✅ | ❌ | ✅ | ❌ |
| Slip gaji sendiri | ✅ | ✅ | ✅ | ✅ |
| Keuangan (transaksi) | ✅ | ❌ | ✅ | ❌ |
| Cuti (ajukan) | ✅ | ✅ | ✅ | ✅ |
| Cuti (approve/reject) | ✅ | ✅ | ❌ | ❌ |
| SOP (upload/ekstrak) | ✅ | ✅ | ❌ | ❌ |
| AI Chat | ✅ | ✅ | ✅ | ✅ |
| Audit Log | ✅ | ❌ | ❌ | ❌ |

---

### 3.2 Modul 2: Manajemen Karyawan

#### 3.2.1 Deskripsi
Pengelolaan data karyawan lengkap mulai dari data pribadi, kontrak, departemen, jabatan, hingga status keaktifan.

#### 3.2.2 User Stories
- Sebagai HRD, saya ingin menambah karyawan baru dengan foto dan dokumen kontrak agar data lengkap tersimpan.
- Sebagai HRD, saya ingin mendapat notifikasi kontrak yang hampir habis agar bisa proses perpanjangan tepat waktu.
- Sebagai karyawan, saya ingin melihat profil dan data diri saya agar bisa memastikan kebenaran data.

#### 3.2.3 Persyaratan Fungsional
| ID | Persyaratan | Prioritas |
|---|---|---|
| EMP-001 | CRUD karyawan: nama, NIP, departemen, jabatan, join date | Must Have |
| EMP-002 | Upload foto profil dan dokumen kontrak (PDF) | Must Have |
| EMP-003 | Field: phone, address, emergency contact, contract type (tetap/kontrak), contract end date | Must Have |
| EMP-004 | Pencarian dan filter per departemen/status | Must Have |
| EMP-005 | Alert kontrak hampir habis (30 hari sebelum expiry) | Should Have |
| EMP-006 | Status karyawan: active, inactive, resigned | Must Have |

#### 3.2.4 Data Karyawan
| Field | Tipe | Wajib | Keterangan |
|---|---|---|---|
| NIP | String (unique) | Ya | Nomor Induk Pegawai |
| Nama Lengkap | String | Ya | - |
| Departemen | String | Ya | IT, Finance, Human Resources, Management, Operations |
| Jabatan | String | Ya | - |
| Tanggal Masuk | Date | Ya | Format: YYYY-MM-DD |
| Status | Enum | Ya | active, inactive, resigned |
| No. Telepon | String | Tidak | - |
| Alamat | String | Tidak | - |
| Kontak Darurat | String | Tidak | Nama & no. telepon |
| Jenis Kontrak | Enum | Ya | tetap, kontrak |
| Masa Berlaku Kontrak | Date | Tidak | Nullable untuk karyawan tetap |

---

### 3.3 Modul 3: Absensi

#### 3.3.1 Deskripsi
Sistem absensi berbasis clock-in/clock-out otomatis dengan deteksi keterlambatan dan penghitungan lembur. Mendukung jadwal kerja per departemen yang bisa diatur via SOP.

#### 3.3.2 User Stories
- Sebagai karyawan, saya ingin clock-in dan clock-out via aplikasi agar absensi tercatat otomatis.
- Sebagai HRD, saya ingin melihat rekap absensi semua karyawan per bulan agar bisa monitor kehadiran.
- Sebagai HRD, saya ingin sistem otomatis menandai karyawan yang tidak hadir tanpa clock-in.
- Sebagai sistem, saya ingin menentukan jam masuk, pulang, dan toleransi telat dari SOP per departemen.

#### 3.3.3 Persyaratan Fungsional
| ID | Persyaratan | Prioritas |
|---|---|---|
| ATT-001 | Clock-in: catat waktu, status (present/late) | Must Have |
| ATT-002 | Clock-out: catat waktu selesai kerja | Must Have |
| ATT-003 | Deteksi telat: bandingkan clock-in dengan jadwal + toleransi | Must Have |
| ATT-004 | Jadwal kerja per departemen (dari SOP/WorkSchedule DB) | Must Have |
| ATT-005 | Toleransi keterlambatan bisa diatur per departemen | Must Have |
| ATT-006 | Rekap absensi: filter per karyawan, periode, status | Must Have |
| ATT-007 | Auto-mark absent via n8n scheduler (cek tiap jam) | Should Have |
| ATT-008 | Koreksi absensi manual (HRD/Admin) | Should Have |
| ATT-009 | Kalender absensi bulanan per karyawan | Should Have |

#### 3.3.4 Aturan Absensi (SOP-Driven)
| Parameter | Default | Bisa Diatur via SOP |
|---|---|---|
| Jam Masuk | 08:00 | ✅ Ya |
| Jam Pulang | 17:00 | ✅ Ya |
| Toleransi Telat | 15 menit | ✅ Ya |
| Jam Normal/Hari | 8 jam | ✅ Ya |
| Shift | 1 shift (pagi) | ⚠️ Roadmap |
| Hari Kerja | Senin–Jumat | ⚠️ Roadmap |

#### 3.3.5 Status Absensi
| Status | Keterangan | Trigger |
|---|---|---|
| present | Hadir tepat waktu | Clock-in ≤ jadwal + toleransi |
| late | Terlambat | Clock-in > jadwal + toleransi |
| absent | Tidak hadir | Tidak clock-in sampai akhir hari |
| on_leave | Cuti/izin | Approved leave request |

---

### 3.4 Modul 4: Penggajian & Pajak

#### 3.4.1 Deskripsi
Sistem penggajian otomatis dengan perhitungan PPh21 metode TER (PMK-168/2023), BPJS, lembur, dan slip gaji. Aturan lembur dan skema pajak bisa diatur via SOP.

#### 3.4.2 User Stories
- Sebagai Finance, saya ingin menghitung gaji massal per bulan dengan satu klik agar efisien.
- Sebagai Finance, saya ingin PPh21 dihitung otomatis sesuai aturan pemerintah terbaru.
- Sebagai karyawan, saya ingin melihat slip gaji saya dalam format PDF agar transparan.
- Sebagai sistem, saya ingin tarif lembur dan jam normal ditentukan dari SOP per departemen.

#### 3.4.3 Persyaratan Fungsional
| ID | Persyaratan | Prioritas |
|---|---|---|
| PAY-001 | Master data gaji: gaji pokok, tunjangan tetap, PTKP status | Must Have |
| PAY-002 | Approval gaji oleh Finance (pending → active → rejected) | Must Have |
| PAY-003 | Perhitungan lembur otomatis dari data absensi | Must Have |
| PAY-004 | Perhitungan BPJS: JHT 2%, JP 1%, Kesehatan 1% (employee share) | Must Have |
| PAY-005 | PPh21 metode TER: Jan–Nov pakai TER, Desember rekonsiliasi tahunan | Must Have |
| PAY-006 | 7 status PTKP: TK/0–TK/3, K/0–K/3 | Must Have |
| PAY-007 | Slip gaji PDF (WeasyPrint) | Must Have |
| PAY-008 | Bulk payroll calculation untuk semua karyawan aktif | Must Have |
| PAY-009 | Bulk payment untuk payroll dengan status "final" | Must Have |
| PAY-010 | 3 skema pajak: gross, net, gross-up (dari SOP) | Should Have |
| PAY-011 | Aturan lembur per departemen dari SOP (tarif, jam normal) | Must Have |
| PAY-012 | **Otomatis hitung potongan** dari hari telat & alpha berdasarkan SOP rules | Must Have |
| PAY-013 | Potongan telat: toleransi N kali/bulan, lewat itu kena potongan per hari | Must Have |
| PAY-014 | Potongan alpha: otomatis kena potongan per hari tidak hadir | Must Have |
| PAY-015 | Info potongan otomatis tampil di notes payroll & slip gaji | Must Have |

#### 3.4.4 Perhitungan Lembur (SOP-Driven)
```
hourly_rate = gaji_pokok / pembagi_tarif_per_jam   (default: 173)

overtime_per_hari = max(0, durasi_kerja - jam_normal_per_hari)

Jam pertama  = min(1.0, overtime) × tarif_lembur_jam_pertama  × hourly_rate
Jam berikutnya = max(0, overtime - 1.0) × tarif_lembur_jam_berikutnya × hourly_rate

total_lembur = Σ (jam_pertama + jam_berikutnya) per hari
```

| Parameter | Default | Dari SOP? |
|---|---|---|
| Jam Normal/Hari | 8 jam | ✅ Ya |
| Tarif Lembur Pertama | 1.5x | ✅ Ya |
| Tarif Lembur Berikutnya | 2.0x | ✅ Ya |
| Pembagi Tarif/Jam | 173 | ✅ Ya |
| Max Lembur/Hari | - | ⚠️ Roadmap |
| Max Lembur/Minggu | - | ⚠️ Roadmap |
| Pembulatan Lembur | per menit (desimal) | ⚠️ Roadmap |

#### 3.4.5 Perhitungan PPh21 TER (PMK-168/2023)

**Januari – November:**
```
Pajak per Bulan = Penghasilan Bruto Sebulan × Persentase TER
```

**Desember (Rekonsiliasi):**
```
Penghasilan Neto Setahun = Total Bruto - Biaya Jabatan (5%, max 6jt) - BPJS Employee
PKP = Neto Setahun - PTKP
Total Pajak Setahun = PKP × Tarif Progresif (5%, 15%, 25%, 30%, 35%)
Pajak Desember = Total Pajak Setahun - Total TER Jan-Nov
```

**Tabel TER (cuplikan):**

Kategori A (TK/0, TK/1, K/0):
| Bruto/Bulan | TER |
|---|---|
| ≤ 2.200.000 | 0% |
| 2.200.001 – 2.700.000 | 0.5% |
| 2.700.001 – 3.200.000 | 1.0% |
| ... | ... |
| > 11.200.000 | 16% |

**Skema Pajak (dari SOP):**
| Skema | Keterangan |
|---|---|
| gross | Karyawan tanggung pajak sendiri |
| net | Perusahaan bayar pajak, gaji yang tertera sudah nett |
| gross-up | Gaji kotor dinaikkan supaya setelah dipotong pajak, nett sesuai target |

#### 3.4.6 BPJS Rates
| Komponen | Employee | Company |
|---|---|---|
| JHT (Jaminan Hari Tua) | 2% | 3.7% |
| JP (Jaminan Pensiun) | 1% | 2% |
| Kesehatan | 1% (dibagi 4, max Rp 480rb/bulan) | 4% |
| JKK (Kecelakaan Kerja) | 0% | 0.24%–1.74% |
| JKM (Kematian) | 0% | 0.3% |

#### 3.4.7 Status Payroll
| Status | Keterangan | Aksi Berikutnya |
|---|---|---|
| draft | Baru dihitung, bisa dihapus | Finalize |
| final | Siap dibayar | Pay |
| paid | Sudah dibayar | Lihat slip |

---

### 3.5 Modul 5: Cuti & Pengajuan

#### 3.5.1 Deskripsi
Sistem pengajuan cuti, izin, sakit, lembur, dan reimbursement dengan alur approval HRD.

#### 3.5.2 User Stories
- Sebagai karyawan, saya ingin mengajukan cuti tahunan via aplikasi agar tidak perlu formulir manual.
- Sebagai HRD, saya ingin melihat dan menyetujui/menolak pengajuan cuti agar tercatat rapi.
- Sebagai karyawan, saya ingin melihat sisa kuota cuti tahunan saya agar bisa merencanakan.

#### 3.5.3 Persyaratan Fungsional
| ID | Persyaratan | Prioritas |
|---|---|---|
| LEAVE-001 | 7 tipe: cuti_tahunan, cuti_menikah, cuti_melahirkan, izin, sakit, lembur, reimbursement | Must Have |
| LEAVE-002 | Kuota cuti tahunan: 12 hari per tahun | Must Have |
| LEAVE-003 | Pengajuan dengan tanggal mulai–selesai, alasan, lampiran | Must Have |
| LEAVE-004 | Approval flow: karyawan ajukan → HRD approve/reject | Must Have |
| LEAVE-005 | Notifikasi real-time ke HRD saat ada pengajuan baru | Should Have |
| LEAVE-006 | Kalender tim: lihat siapa yang cuti per bulan | Should Have |
| LEAVE-007 | History pengajuan per karyawan | Must Have |

#### 3.5.4 Tipe Cuti & Kuota
| Tipe | Kuota | Keterangan |
|---|---|---|
| cuti_tahunan | 12 hari/tahun | Reset tiap 1 Januari |
| cuti_menikah | 3 hari | Sekali seumur hidup |
| cuti_melahirkan | 3 bulan | Untuk karyawan perempuan |
| izin | Tanpa batas | Potong gaji jika melebihi 3 hari/bulan |
| sakit | Sesuai surat dokter | Potong gaji jika tanpa surat dokter |
| lembur | - | **Tidak terintegrasi ke payroll** (lembur dihitung dari absensi) |
| reimbursement | - | Upload bukti, Finance approve & bayar |

---

### 3.6 Modul 6: Keuangan

#### 3.6.1 Deskripsi
Manajemen transaksi keuangan, anggaran departemen, vendor, faktur, dan laporan keuangan.

#### 3.6.2 Persyaratan Fungsional
| ID | Persyaratan | Prioritas |
|---|---|---|
| FIN-001 | Catat transaksi pemasukan & pengeluaran | Must Have |
| FIN-002 | Kategori transaksi bebas (custom) | Must Have |
| FIN-003 | Export Excel (transaksi + payroll) | Should Have |
| FIN-004 | Department budget: set anggaran per departemen per periode | Must Have |
| FIN-005 | Peringatan over-limit budget | Should Have |
| FIN-006 | Laporan P&L (Profit & Loss) per periode | Must Have |
| FIN-007 | Laporan Cash Flow | Must Have |
| FIN-008 | Transaksi besar ≥ Rp 50jt wajib persetujuan Admin | Should Have |
| FIN-009 | Vendor directory & invoice management | Must Have |
| FIN-010 | Tax record tracking (PPh21, PPN, PPh Badan, PPh Final) | Must Have |

---

### 3.7 Modul 7: AI Chatbot (RAG)

#### 3.7.1 Deskripsi
AI assistant berbasis Retrieval-Augmented Generation yang bisa menjawab pertanyaan karyawan dengan konteks dokumen SOP dan data pribadi karyawan.

#### 3.7.2 Persyaratan Fungsional
| ID | Persyaratan | Prioritas |
|---|---|---|
| AI-001 | Upload SOP (PDF/DOCX) → text extraction → chunking → ChromaDB | Must Have |
| AI-002 | Chat dengan konteks SOP perusahaan | Must Have |
| AI-003 | Role-based context: karyawan lihat data pribadi, HRD lihat organisasi | Must Have |
| AI-004 | Retensi: max 30 session/user, max 50 pesan/session | Should Have |
| AI-005 | AI bisa membaca dan menjawab dari dokumen SOP yang diupload | Must Have |

---

### 3.8 Modul 8: SOP-Driven Rules Engine ⭐ (Baru)

#### 3.8.1 Deskripsi
Sistem yang membaca dokumen SOP menggunakan AI, mengekstrak aturan bisnis (jam kerja, lembur, pajak, kebijakan disiplin), dan secara otomatis menerapkannya ke modul absensi dan payroll.

#### 3.8.2 User Stories
- Sebagai HRD, saya ingin upload SOP dan AI otomatis membaca aturan jam kerja, lembur, dan pajak agar tidak perlu input manual.
- Sebagai HRD, saya ingin review aturan hasil ekstrak AI sebelum diterapkan agar tidak ada kesalahan.
- Sebagai sistem, saya ingin setiap departemen bisa punya aturan berbeda sesuai SOP masing-masing.

#### 3.8.3 Persyaratan Fungsional
| ID | Persyaratan | Prioritas |
|---|---|---|
| SOP-001 | AI ekstrak aturan dari teks SOP ke format JSON terstruktur | Must Have |
| SOP-002 | Aturan yang diekstrak: jam masuk, jam pulang, toleransi, jam normal, tarif lembur, skema pajak | Must Have |
| SOP-003 | Status aturan: draft → pending → approved → applied → rejected | Must Have |
| SOP-004 | HRD/Admin wajib approve sebelum aturan diterapkan | Must Have |
| SOP-005 | Setelah applied, sistem otomatis buat PayrollRule & WorkSchedule | Must Have |
| SOP-006 | PayrollRule aktif per departemen, fallback ke company-wide | Must Have |
| SOP-007 | **Kebijakan Disiplin**: potongan telat & alpha otomatis dari absensi | Must Have |
| SOP-008 | Toleransi telat N kali/bulan sebelum kena potongan (dari SOP) | Must Have |
| SOP-009 | Riwayat perubahan aturan tersimpan (audit trail) | Should Have |

#### 3.8.4 Format Ekstraksi AI (JSON)
```json
{
  "jam_masuk": "08:00",
  "jam_pulang": "17:00",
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
  "berlaku_mulai": "2026-06-01",
  "catatan": ""
}
```

#### 3.8.5 Kebijakan Disiplin (SOP-Driven)

SOP juga mengatur kebijakan potongan gaji akibat keterlambatan dan ketidakhadiran (alpha):

| Parameter | Default | Dari SOP? | Keterangan |
|---|---|---|---|
| Potongan Telat per Hari | Rp 50.000 | ✅ Ya | Dikenakan setelah lewat toleransi |
| Potongan Alpha per Hari | Rp 454.545 (1/22 gaji pokok) | ✅ Ya | Dikenakan untuk setiap hari tidak hadir |
| Toleransi Telat per Bulan | 3 kali | ✅ Ya | Telat ≤3x/bulan = gratis, ke-4x baru kena |

**Contoh SOP:**
> *"Karyawan yang terlambat lebih dari toleransi 15 menit akan dikenakan potongan Rp 50.000 per hari. Toleransi keterlambatan maksimal 3 kali per bulan. Karyawan yang tidak hadir tanpa keterangan (alpha) akan dikenakan potongan Rp 454.545 per hari."*

**Cara Hitung Otomatis:**
```
# Saat payroll calculation (perhitungan gaji)
late_days    = jumlah hari status "late" di periode ini
absent_days  = jumlah hari status "absent" di periode ini

chargeable_late = max(0, late_days - toleransi_bulanan)
potongan_telat  = chargeable_late × potongan_telat_per_hari
potongan_alpha  = absent_days × potongan_alpha_per_hari

total_deductions = potongan_telat + potongan_alpha + manual_deductions
```

**Tampil di:**
- Kolom **Potongan** di tabel payroll
- Field **Notes** di database (contoh: *"Telat: 5 hari (potong: 2 hari × Rp 100,000) | Alpha: 1 hari (potong: Rp 454,545)"*)
- Slip gaji di bawah kategori **Potongan**

#### 3.8.6 Alur Kerja
```
[HRD Upload SOP PDF/DOCX]
    ↓
[AI Ekstrak → JSON Rules] (status: draft)
    ↓
[HRD Review & Klik "Setujui"] (status: approved)
    ↓
[HRD Klik "Terapkan"] (status: applied)
    ↓
[Sistem Buat PayrollRule + WorkSchedule]
    ↓
[Payroll & Attendance Pakai Aturan Baru]
    ↓
[Otomatis Hitung Potongan dari Absensi]
```

#### 3.8.7 API Endpoints
| Endpoint | Method | Fungsi |
|---|---|---|
| `/api/sop/{doc_id}/extract` | POST | AI ekstrak aturan dari SOP |
| `/api/sop/rules` | GET | List semua aturan |
| `/api/sop/rules/{id}/approve` | POST | Setujui aturan |
| `/api/sop/rules/{id}/reject` | POST | Tolak aturan |
| `/api/sop/rules/{id}/apply` | POST | Terapkan ke sistem |

---

### 3.9 Modul 9: Modul Pendukung Lainnya

#### 3.9.1 Rekrutmen
- Posting lowongan kerja
- Status: open, closed
- Filter per departemen

#### 3.9.2 Pelatihan
- Program training dengan tanggal mulai–selesai
- Status: planned, ongoing, completed
- Peserta (roadmap)

#### 3.9.3 Penilaian Kinerja
- Rating 1–5 per karyawan
- Rekomendasi: promote, maintain, demote
- Reviewed by: manager/HRD

#### 3.9.4 Promosi
- Pengajuan kenaikan gaji oleh HRD
- Finance review & adjust salary
- Admin final approve

#### 3.9.5 Procurement (Pengajuan Dana)
- Karyawan ajukan dana (software, hardware, event, office, other)
- Finance approve/reject/pay
- Auto-create FinanceTransaction expense saat paid

#### 3.9.6 Audit Log
- Immutable log untuk aksi sensitif
- Salary approval, bulk pay, large transaction
- Admin-only view

---

## 4. Persyaratan Non-Fungsional

### 4.1 Performa
- Response time API < 500ms untuk 95% request
- Frontend first load < 3 detik
- Support 500 karyawan aktif simultan

### 4.2 Keamanan
- JWT access token: 15 menit
- JWT refresh token: 7 hari
- Password hashing: Argon2
- HTTPS wajib di production
- Role-based access control pada semua endpoint

### 4.3 Ketersediaan
- Target uptime: 99.5%
- Database backup harian otomatis
- Docker container auto-restart

### 4.4 Skalabilitas
- Stateless backend (bisa scale horizontal)
- PostgreSQL dengan connection pooling
- ChromaDB vector store terpisah

### 4.5 Kepatuhan
- PPh21 sesuai PMK-168/PMK.03/2023
- BPJS sesuai peraturan terbaru
- PTKP sesuai UU HPP No. 7/2021
- Audit log untuk compliance

---

## 5. Integrasi & API Eksternal

### 5.1 AI / LLM
- Provider: OpenCode.ai (OpenAI-compatible)
- Model: DeepSeek v4 Pro
- Base URL: `https://api.opencode.ai/v1`
- Use case: Chatbot RAG, SOP extraction

### 5.2 Automation (n8n)
- Daily Absence Check: Auto-mark absent setiap jam
- Late Detection: Webhook saat clock-in terlambat
- Monthly Payroll: Auto-calculate payroll tiap akhir bulan

### 5.3 PDF Generation
- WeasyPrint untuk slip gaji PDF
- PyPDF + python-docx untuk parsing SOP

### 5.4 Storage (Opsional)
- Supabase Storage untuk file upload
- Fallback: local filesystem

---

## 6. Data Flow Diagrams

### 6.1 Payroll Calculation Flow
```
[Employee Data]
    ↓
[Salary Master] ──→ [Base Salary, Allowance, PTKP]
    ↓
[Attendance Records] ──→ [Overtime Hours] ──→ [Overtime Pay]
    │                                    (dari SOP rules)
    └──→ [Late Days, Absent Days] ──→ [Auto Deductions]
    │                                      (potongan telat & alpha)
    ↓
[Payroll Rules DB] ──→ [Jam Normal, Tarif Lembur, Skema Pajak, Potongan Disiplin]
    ↓
[BPJS Calculation] ──→ [JHT, JP, Kesehatan]
    ↓
[PPh21 TER Calculation]
    ├── Jan-Nov: Bruto × TER Rate
    └── Dec: Yearly Reconciliation
    ↓
[Nett Salary = Bruto + Lembur - BPJS - PPh21 - Auto Deductions - Manual Deductions]
    ↓
[Payroll Record (draft → final → paid)]
    ↓
[Slip Gaji PDF]
```

### 6.2 SOP Extraction Flow
```
[SOP Document PDF/DOCX]
    ↓
[Document Parser] ──→ [Raw Text]
    ↓
[AI Prompt (DeepSeek v4 Pro)]
    ↓
[Extracted JSON Rules]
    ↓
[HRD Review UI]
    ├── Approve → [Create PayrollRule + WorkSchedule]
    └── Reject → [Archive]
```

---

## 7. Glossary

| Istilah | Definisi |
|---|---|
| Bruto | Penghasilan kotor sebelum potongan |
| Neto | Penghasilan bersih setelah semua potongan |
| PKP | Penghasilan Kena Pajak |
| PTKP | Penghasilan Tidak Kena Pajak |
| TER | Tabel Efektif Rata-rata (metode PPh21 bulanan) |
| Gross-Up | Skema pajak di mana perusahaan menanggung pajak karyawan |
| Chunking | Pemecahan dokumen teks menjadi bagian-bagian kecil untuk vector search |
| Embedding | Representasi vektor dari teks untuk semantic search |

---

## 8. Lampiran

### 8.1 Daftar File Penting
| File | Lokasi | Keterangan |
|---|---|---|
| Schema Database | `backend/prisma/schema.prisma` | 28+ model database |
| Tax Calculator | `backend/app/services/tax_calculator.py` | PPh21 TER calculation |
| SOP Extraction | `backend/app/services/sop_extraction_service.py` | AI pipeline |
| Payroll Routes | `backend/app/routes/payroll.py` | Payroll API |
| Attendance Routes | `backend/app/routes/attendance.py` | Absensi API |
| SOP Frontend | `frontend/src/app/(hrd)/hrd/sop/page.tsx` | UI SOP management |
| Payroll Table | `frontend/src/components/payroll-table.tsx` | UI payroll |

### 8.2 Environment Variables
| Variable | Contoh | Keterangan |
|---|---|---|
| DATABASE_URL | `postgresql://user:pass@localhost:5432/smhr` | Koneksi PostgreSQL |
| JWT_SECRET | `random-string-32-char` | Secret JWT signing |
| LLM_API_KEY | `sk-xxxxxxxx` | API key AI |
| LLM_API_BASE | `https://api.opencode.ai/v1` | Base URL AI |
| LLM_MODEL | `deepseek-v4-pro` | Model AI |

---

**Dokumen ini adalah PRD versi 1.0 untuk SmartHR.**
**Dibuat untuk keperluan pembuatan SOP perusahaan.**
**Segala kebijakan internal dan aturan teknis di atas dapat dijadikan acuan penyusunan dokumen SOP.**