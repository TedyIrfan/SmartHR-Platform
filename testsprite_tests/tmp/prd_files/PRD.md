# Tirta SmartHR — Product Specification Document (PSD)

**Product Name:** Tirta SmartHR (codenamed "Hosroeium")  
**Version:** MVP 1.0  
**Target Timeline:** ~3 months (8 phases)  
**Document Date:** May 2026

---

## 1. Product Overview

Tirta SmartHR is a full-stack **Human Resource Management Platform** designed for Indonesian companies. It covers the entire employee lifecycle — attendance, leave management, payroll (with Indonesian tax/BPJS compliance), performance reviews, promotion workflows, procurement, vendor management, tax tracking, budgeting, AI-powered SOP chatbot (RAG), and financial audit trails.

---

## 2. Problem Statement

Indonesian mid-sized companies face fragmented HR & finance operations:
- Payroll calculation requires manual Excel work for PPh21 progressive tax brackets and BPJS deductions.
- Leave, reimbursement, and operational fund requests go through WhatsApp or paper trails.
- SOP documents exist but employees rarely read them; compliance is low.
- Directors lack a single dashboard to approve salaries, monitor budgets, and audit large transactions.
- No integrated system connects HR operations to finance workflows (promotions, vendor payments, budgeting).

Tirta SmartHR solves this with a unified, role-based platform.

---

## 3. Target Users & Personas

| Role | Description | Core Needs |
|------|-------------|------------|
| **Administrator (Direktur)** | Company director / highest authority | Approve all salaries (including Finance), approve large transactions (≥Rp50M), configure system, full audit visibility |
| **HRD** | Human resource department | Manage employees, attendance, leave approvals, recruitment, training, performance reviews, promotion submissions, SOP uploads |
| **Finance** | Finance department | Payroll calculation & bulk payment, salary approvals, promotion processing, reimbursements, vendor invoices, tax tracking, budgeting, financial reporting |
| **Employee (Pegawai)** | Regular employee | Clock in/out, submit leaves/expenses, daily work reports, view payslips, AI chatbot for SOP questions |

---

## 4. Technology Stack

### 4.1 Backend
| Component | Technology |
|-----------|-----------|
| Framework | FastAPI (Python 3.12) + Uvicorn |
| Database | PostgreSQL 16 |
| ORM | Prisma Python Client v0.15 |
| Authentication | JWT (PyJWT 2.10.1, HS256), RBAC 4 roles, Argon2id password hashing |
| PDF Generation | WeasyPrint 63.1 (HTML-to-PDF payslips) |
| Excel Export | openpyxl 3.1.5 |
| AI/RAG | ChromaDB 0.5.23 (vector DB), `all-MiniLM-L6-v2` embeddings (ONNX), OpenAI-compatible LLM API |
| Document Parsing | pypdf 5.1.0, python-docx 1.1.2 |
| File Storage | Supabase Storage (optional/configurable) |
| Automation | n8n self-hosted |

### 4.2 Frontend
| Component | Technology |
|-----------|-----------|
| Framework | Next.js 16 (App Router, Turbopack) |
| Language | TypeScript 5 |
| UI Library | shadcn/ui v4 (base-ui) |
| Styling | Tailwind CSS v4 |
| Icons | Lucide React |
| Auth | JWT Context (localStorage) |
| Total Routes | 32 routes |

### 4.3 Infrastructure (Docker Compose)
| Service | Port | Image |
|---------|------|-------|
| PostgreSQL | 5432 | `postgres:16-alpine` |
| Backend (FastAPI) | 8001:8000 | Custom `python:3.12-slim` |
| pgAdmin | 5050 | `dpage/pgadmin4:latest` |
| ChromaDB | 8002:8000 | `chromadb/chroma:0.5.23` |
| n8n | 5678 | `n8nio/n8n:latest` |
| Frontend (Next.js) | 3000 | `node:24-alpine` |

---

## 5. Database Schema (21 Tables)

| Model | Purpose |
|-------|---------|
| `User` | Auth accounts (email, password hash, role, refresh token) |
| `Employee` | Employee profiles (NIP, name, department, position, join date, contract type/end, emergency contacts) |
| `AttendanceRecord` | Clock-in/out records with status (present/late/absent) |
| `WorkSchedule` | Configurable work hours and lateness tolerance |
| `Salary` | Master salary data (base, fixed allowance, PTKP status, approval status) |
| `Payroll` | Calculated payslips per period (overtime, BPJS, PPh21, nett salary) |
| `FinanceTransaction` | Income/expense ledger |
| `SopsDocument` | Uploaded SOP documents for RAG |
| `ChatSession` / `ChatMessage` | AI chat conversations with source references |
| `LeaveRequest` | Multi-type leave/expense claims (cuti, izin, sakit, lembur, reimbursement) |
| `WorkReport` | Daily work reports with supervisor feedback |
| `JobPosting` | Job vacancy posts |
| `TrainingProgram` | Training program records |
| `PerformanceReview` | Performance ratings (1-5) with recommendations (promote/maintain/coaching) |
| `PromotionRequest` | Promotion submissions from HRD to Finance with deferral logic |
| `Issue` | Employee issue/concern tracking |
| `DepartmentBudget` | Departmental budget vs realization tracking |
| `PurchaseRequest` | Operational fund requests (urgency, category, multi-step approval) |
| `Vendor` / `VendorInvoice` | Vendor management and invoice payment |
| `TaxRecord` | Tax obligations (PPh21, PPN, PPh Badan, PPh Final) with due date reminders |
| `Notification` | In-app notifications (badge counter, polling every 30s) |
| `AuditLog` | Full audit trail for salary approvals, bulk payments, large transactions |

---

## 6. Feature Specifications by Module

### 6.1 Authentication & Authorization
- JWT-based login with email + password (Argon2id hashing)
- 4 roles: Admin, HRD, Finance, Employee
- RBAC middleware on every API endpoint
- Refresh token rotation
- API key authentication for n8n automation webhooks
- Demo accounts for each role pre-seeded

### 6.2 Employee Module (HRD)
- Full CRUD for employee records (NIP, name, department, position, join date, contract type/end)
- Emergency contact management
- Contract expiry warnings
- Deactivate/reactivate employees
- Salary approval flow (HRD → Admin/Finance)
- Performance report modal with feedback history

### 6.3 Attendance Module
- Clock-in / clock-out with timestamp recording
- Multi-status: present, late, absent
- Configurable work schedules (start/end time, lateness tolerance)
- Color-coded monthly calendar view
- All-employee attendance recap with date/status filtering
- Manual absence marking (HRD)
- Team calendar view
- n8n automation: daily absent check (09:00), late detection webhook

### 6.4 Leave & Request Management
- Multiple request types: Cuti (annual leave), Izin (permission), Sakit (sick), Lembur (overtime), Reimbursement
- Multi-tab submission UI with leave quota visibility
- File attachment support for reimbursement
- HRD approval/rejection workflow
- Status tracking (pending → approved/rejected)
- Leave quota calculation and visibility

### 6.5 Payroll Engine
- **Base calculation**: base salary + fixed allowances
- **Overtime**: 1.5x first hour, 2x subsequent hours (from attendance data)
- **PPh21 (Income Tax)**: Progressive 5-bracket system with PTKP status:
  - ≤Rp60M/year: 5%
  - >Rp60M–Rp250M: 15%
  - >Rp250M–Rp500M: 25%
  - >Rp500M–Rp5B: 30%
  - >Rp5B: 35%
- **BPJS deductions**:
  - JHT (Jaminan Hari Tua): Employee 2%, Employer 3.7%
  - JP (Jaminan Pensiun): Employee 1%, Employer 2%
  - JKK (Kecelakaan Kerja): Employer 0.24%
  - JKM (Kematian): Employer 0.3%
  - Kesehatan: Employee 1% (capped at Rp12M salary/month), Employer 4%
- **Bulk calculation** for all employees per period
- PDF payslip generation (HTML → WeasyPrint) with full breakdown
- Month-over-month comparison
- Salary approval flow (Finance → Admin for Finance salary)

### 6.6 Performance & Promotion
- 1–5 star rating system
- Recommendations: Promote, Maintain, Coaching
- Performance trend chart
- HRD submits promotion request → Finance reviews
- Finance actions: Approve / Adjust amount / Defer (with 30-day SLA)
- Promotion history tracking

### 6.7 Procurement & Operational Funds
- Purchase request submission (title, amount, category, urgency level, attachment)
- Multi-step approval workflow (HRD → Finance → Admin for ≥Rp50M)
- Status tracking (pending → approved → paid → revised)
- Revision requests with reason
- Payment confirmation tracking

### 6.8 Vendor Management
- Vendor CRUD (name, contact, address, category)
- Vendor invoice creation and payment
- Payment status tracking
- Invoice history per vendor

### 6.9 Tax Management
- Record tax types: PPh21, PPN, PPh Badan, PPh Final
- Tax amount, period, and due date tracking
- Proactive reminders: 7-day warning and 1-day warning
- Payment marking with date
- Overdue highlighting

### 6.10 Budget Management
- Department budget setting per period (monthly/annual)
- Realization tracking with progress bars
- Color indicators: green (≤80%), yellow (80–100%), red (>100%)
- Over-limit warnings with notification triggers
- Budget vs actual comparison

### 6.11 AI Chatbot (RAG)
- Document ingestion: PDF and DOCX upload
- Smart chunking with heading/table/list awareness (max 800 chars, 100 char overlap)
- Embedding via `all-MiniLM-L6-v2` ONNX model → ChromaDB vector storage
- Context-aware responses: personal attendance/salary data + top-5 relevant SOP chunks + conversation history
- Source citation in responses
- Role-based context filtering
- Chat session persistence with history
- Suggested questions

### 6.12 Financial Reporting
- Cash flow summary (income vs expenses)
- Profit & Loss (P&L) statement
- Transaction CRUD (income/expense entries)
- Excel export: 2 sheets (transactions + payroll summary)
- Period-based filtering and aggregation

### 6.13 Work Reports
- Daily work report submission (description + optional photo)
- History view with supervisor feedback
- HRD/Supervisor can view and provide feedback
- Report history per employee

### 6.14 Recruitment & Training
- Job posting CRUD (title, department, description, requirements)
- Toggle open/closed status
- Training program CRUD
- Training status: planned → in-progress → completed
- Training participation tracking

### 6.15 Issue Tracking
- Employee issue/concern submission
- Status tracking: open → in-progress → resolved
- HRD visibility and management
- Issue categorization

### 6.16 Notifications
- In-app notification center with badge counter
- Polling every 30 seconds for real-time updates
- Notification triggers:
  - Leave/permit approval or rejection
  - Salary approval or rejection
  - Promotion decision
  - Large transaction pending director approval (≥Rp50M)
  - Budget over-limit warning
  - Tax due date approaching

### 6.17 Audit Trail
- Full logging for sensitive operations:
  - Salary approvals, rejections, updates
  - Bulk payroll processing
  - Large transactions (≥Rp50M)
- Fields: actor name/role, action type, target entity, before/after values (JSON)
- Immutable audit log (read-only for all roles)

### 6.18 System Configuration (Admin)
- Work schedule configuration (clock-in/out times, lateness tolerance)
- Leave quota configuration
- System parameters
- Role-based access review

---

## 7. Approval Workflows

### 7.1 Salary Approval Flow
```
HRD creates employee with salary (status: Pending)
  → Admin or Finance approves
  → Salary becomes "Active"
  → Payroll can be calculated
```
**Rule:** Finance cannot self-approve their own salary (403 error). Only Admin/Direktur can approve Finance salaries.

### 7.2 Leave/Expense Approval Flow
```
Employee submits leave/expense request
  → HRD reviews (can see leave quota)
  → HRD approves or rejects
  → Employee receives notification
```

### 7.3 Promotion Approval Flow
```
HRD submits promotion request (from performance review)
  → Finance reviews
  → Finance can: Approve / Adjust amount / Defer (SLA: 30 hari)
  → Notification to HRD and Employee
```

### 7.4 Operational Fund Approval Flow
```
Employee submits purchase request
  → HRD/Manager reviews
  → Finance reviews
  → If amount ≥ Rp50,000,000: Admin (Direktur) approval required
  → Finance pays
```

### 7.5 Large Transaction Approval
```
Any transaction ≥ Rp50,000,000
  → Requires Admin (Direktur) approval
  → Logged in audit trail
  → Notification to Admin
```

---

## 8. n8n Automation Workflows

| Workflow | Trigger | Action |
|----------|---------|--------|
| **Daily Absent Check** | Scheduled: every day at 09:00 | Auto-mark employees who haven't clocked in as absent |
| **Late Detection** | Webhook: triggered on clock-in | Calculate lateness, mark attendance status as "late" |
| **Monthly Payroll** | Scheduled: last day of month | Trigger bulk payroll calculation for all active employees |

n8n communicates with backend via `X-API-Key` header (bypasses JWT expiry).

---

## 9. Security & Compliance

- **Password Hashing**: Argon2id (memory-hard, resistant to GPU/ASIC attacks)
- **JWT Tokens**: HS256 signing, short-lived access tokens + refresh token rotation
- **RBAC**: All endpoints protected by role-based middleware
- **Audit Trail**: Immutable logging for all sensitive financial operations
- **API Key Auth**: Separate authentication channel for automation (n8n)
- **Input Validation**: Pydantic schemas on all API inputs
- **CORS**: Configured for frontend origin only
- **Environment Variables**: All secrets in `.env`, not committed to repository

---

## 10. Non-Functional Requirements

| Category | Requirement |
|----------|-------------|
| **Performance** | API response < 500ms (p95), payslip generation < 5s, RAG query < 3s |
| **Availability** | 99.5% uptime during business hours (Mon–Fri, 08:00–18:00 WIB) |
| **Scalability** | Support up to 500 employees, 10,000 attendance records/month |
| **Usability** | Role-based dashboards, mobile-responsive UI, Indonesian language |
| **Data Integrity** | ACID transactions, audit trail immutability |
| **Backup** | Daily PostgreSQL backups (planned for production) |
| **Browser Support** | Modern browsers: Chrome, Firefox, Edge (latest 2 versions) |

---

## 11. Phased Development Roadmap

| Phase | Name | Status | Key Deliverables |
|-------|------|--------|-----------------|
| **Fase 0** | Persiapan & Perencanaan | ✅ Complete | User stories, wireframes, DB schema design, Docker Compose |
| **Fase 1** | Backend Core & Autentikasi | ✅ Complete | FastAPI skeleton, Prisma schema, JWT auth, RBAC, CRUD employees |
| **Fase 2** | Modul Absensi & Automasi n8n | ✅ Complete | Clock-in/out, attendance reports, n8n workflows |
| **Fase 3** | Modul Keuangan & Penggajian | ✅ Complete | Payroll engine, tax calculator, PDF payslips, Excel export |
| **Fase 4** | AI Assistant (RAG Chatbot) | ✅ Complete | ChromaDB, document parsing, RAG pipeline, chat sessions |
| **Fase 5** | Frontend Dashboard | 🔄 In Progress | Next.js UI: Employee (7 pages), HRD (10), Finance (10), Admin (6) |
| **Fase 6** | Testing, Staging & Polish | 📅 Planned | Unit/integration/UAT tests, CI/CD, bug fixes |
| **Fase 7** | Production Launch | 📅 Planned | Deployment, SSL, backups, monitoring, onboarding |

---

## 12. Success Metrics (MVP)

- **Adoption**: 1 pilot company onboarded with ≥80% employee usage within 1 month
- **Payroll Accuracy**: 100% correct PPh21 and BPJS calculations (validated against manual Excel)
- **Leave Processing**: Average approval time < 24 hours
- **SOP Chatbot**: ≥70% of employee SOP questions answered correctly with source citations
- **System Uptime**: ≥99% during business hours
- **User Satisfaction**: NPS ≥ 30 from pilot users

---

## 13. Appendix

### 13.1 Glossary
| Term | Definition |
|------|------------|
| NIP | Nomor Induk Pegawai (Employee ID) |
| PPh21 | Pajak Penghasilan Pasal 21 (Income Tax Article 21) |
| PTKP | Penghasilan Tidak Kena Pajak (Non-Taxable Income threshold) |
| BPJS | Badan Penyelenggara Jaminan Sosial (Social Security Agency) |
| JHT | Jaminan Hari Tua (Old Age Security) |
| JP | Jaminan Pensiun (Pension Security) |
| RAG | Retrieval-Augmented Generation (AI pattern) |
| SOP | Standard Operating Procedure |
| P&L | Profit & Loss |
| n8n | Open-source workflow automation tool |

### 13.2 References
- Undang-Undang HPP No.7/2021 (PPh21 progressive tax brackets)
- Peraturan Pemerintah BPJS Ketenagakerjaan & Kesehatan
- Project repository: `Hosroeium`
