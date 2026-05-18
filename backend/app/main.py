from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from app.database import connect_db, disconnect_db
from app.routes import auth, employee, attendance, payroll, finance, chat, leave, work_report, job, training, performance, issue, promotion, purchase, vendor, tax, notification


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    yield
    await disconnect_db()


app = FastAPI(
    title="SmartHR API",
    description="Backend API untuk SmartHR Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(employee.router)
app.include_router(attendance.router)
app.include_router(payroll.router)
app.include_router(finance.router)
app.include_router(chat.router)
app.include_router(leave.router)
app.include_router(work_report.router)
app.include_router(job.router)
app.include_router(training.router)
app.include_router(performance.router)
app.include_router(issue.router)
app.include_router(promotion.router)
app.include_router(purchase.router)
app.include_router(vendor.router)
app.include_router(tax.router)
app.include_router(notification.router)


@app.get("/")
async def root():
    return {"message": "SmartHR API is running", "version": "1.0.0"}


@app.get("/health")
async def health():
    return {"status": "ok"}


UPLOAD_DIR = Path("uploads")

@app.get("/api/files/{file_path:path}")
async def serve_uploaded_file(file_path: str):
    filepath = UPLOAD_DIR / file_path
    if not filepath.resolve().is_relative_to(UPLOAD_DIR.resolve()):
        raise HTTPException(status_code=403, detail="Akses ditolak")
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="File tidak ditemukan")
    return FileResponse(filepath)
