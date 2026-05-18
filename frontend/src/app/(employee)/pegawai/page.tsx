"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Clock,
  DollarSign,
  MessageSquare,
  TrendingUp,
  ArrowRight,
  LogIn,
  CheckCircle2,
  AlertTriangle,
  Calendar as CalendarIcon,
} from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";

function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}

async function apiFetch<T>(endpoint: string): Promise<T> {
  const token = getAccessToken();
  const res = await fetch(`${API_URL}${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Gagal memuat data");
  return res.json();
}

function formatRupiah(n: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

export default function PegawaiDashboard() {
  const { user } = useAuth();
  const name = user?.email?.split("@")[0] || "Pegawai";

  const [todayStatus, setTodayStatus] = useState<string | null>(null);
  const [attendanceCount, setAttendanceCount] = useState({ present: 0, late: 0, absent: 0 });
  const [latestPayroll, setLatestPayroll] = useState<number | null>(null);
  const [sessionCount, setSessionCount] = useState<number>(0);
  const [remainingCuti, setRemainingCuti] = useState<number | null>(null);
  const [latestSubmission, setLatestSubmission] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const today = new Date().toISOString().slice(0, 10);
        const period = today.slice(0, 7);

        const [attReport, payroll, sessions, quota, leaves] = await Promise.all([
          apiFetch<{ data: Array<{ date: string; status: string }> }>(`/api/attendance/my-report?month=${period}&limit=31`).catch(() => ({ data: [] })),
          apiFetch<{ data: Array<{ nett_salary: number }> }>("/api/payroll/mine?limit=1").catch(() => ({ data: [] })),
          apiFetch<{ data: unknown[] }>("/api/chat/sessions").catch(() => ({ data: [] })),
          apiFetch<{ remaining_cuti: number }>("/api/leaves/quota").catch(() => ({ remaining_cuti: 0 })),
          apiFetch<{ data: Array<{ type_label: string; status: string; created_at: string }> }>("/api/leaves?limit=3").catch(() => ({ data: [] })),
        ]);

        const todayRecord = (attReport.data || []).find((r) => r.date === today);
        setTodayStatus(todayRecord?.status || null);

        const counts = { present: 0, late: 0, absent: 0 };
        (attReport.data || []).forEach((r) => {
          if (counts[r.status as keyof typeof counts] !== undefined) {
            counts[r.status as keyof typeof counts]++;
          }
        });
        setAttendanceCount(counts);

        if (payroll.data && payroll.data.length > 0) {
          setLatestPayroll(payroll.data[0].nett_salary);
        }

        setSessionCount((sessions.data || []).length);
        setRemainingCuti(quota.remaining_cuti || 0);
        const latest = (leaves.data || [])[0];
        setLatestSubmission(latest ? `${latest.type_label} — ${latest.status === "pending" ? "Menunggu" : latest.status === "approved" ? "Disetujui" : "Ditolak"}` : null);
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const statusDisplay = !todayStatus
    ? { label: "Belum absen", color: "text-slate-400", icon: <Clock className="w-4 h-4" /> }
    : todayStatus === "present"
      ? { label: "Hadir", color: "text-emerald-700", icon: <CheckCircle2 className="w-4 h-4" /> }
      : todayStatus === "late"
        ? { label: "Terlambat", color: "text-amber-700", icon: <AlertTriangle className="w-4 h-4" /> }
        : { label: "Tidak hadir", color: "text-red-700", icon: <AlertTriangle className="w-4 h-4" /> };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Selamat datang, <span className="text-teal-600">{name}</span>
        </h1>
        <p className="text-sm text-slate-500 mt-1">Ringkasan aktivitas dan data Anda hari ini</p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-sm border-slate-200 hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Status Absensi</CardTitle>
            <Clock className="w-4 h-4" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-7 w-16 bg-slate-100 rounded animate-pulse" />
            ) : (
              <>
                <div className={cn("text-2xl font-normal", statusDisplay.color)}>
                  {statusDisplay.label}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {todayStatus ? new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "Hari ini"}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200 hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Kehadiran</CardTitle>
            <TrendingUp className="w-4 h-4" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-7 w-20 bg-slate-100 rounded animate-pulse" />
            ) : (
              <>
                <div className="text-2xl font-normal text-slate-900">
                  {attendanceCount.present + attendanceCount.late}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {attendanceCount.present} hadir / {attendanceCount.late} terlambat
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200 hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Sisa Cuti</CardTitle>
            <CalendarIcon className="w-4 h-4" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-7 w-12 bg-slate-100 rounded animate-pulse" />
            ) : (
              <>
                <div className={cn("text-2xl font-normal", remainingCuti && remainingCuti > 0 ? "text-sky-600" : "text-slate-900")}>
                  {remainingCuti ?? "—"}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">hari tersisa</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200 hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Gaji</CardTitle>
            <DollarSign className="w-4 h-4" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-7 w-28 bg-slate-100 rounded animate-pulse" />
            ) : (
              <>
                <div className="text-2xl font-normal text-slate-900">
                  {latestPayroll !== null ? formatRupiah(latestPayroll) : "—"}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {latestPayroll !== null ? "Periode terbaru" : "Belum ada data"}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200 hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Pengajuan Terakhir</CardTitle>
            <MessageSquare className="w-4 h-4" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-7 w-12 bg-slate-100 rounded animate-pulse" />
            ) : (
              <>
                <div className="text-sm font-medium text-slate-900">{latestSubmission || "Tidak ada"}</div>
                <p className="text-xs text-slate-400 mt-0.5">{sessionCount} sesi chat AI</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Akses Cepat */}
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Akses Cepat</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <a
            href="/pegawai/absensi"
            className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-teal-50 to-transparent rounded-bl-full opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative flex items-start gap-3">
              <LogIn className="w-5 h-5" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 text-sm">Absensi</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">Clock in & clock out</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 mt-1 flex-shrink-0 group-hover:text-slate-600 group-hover:translate-x-1 transition-all" />
            </div>
          </a>

          <a
            href="/pegawai/gaji"
            className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-emerald-50 to-transparent rounded-bl-full opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative flex items-start gap-3">
              <DollarSign className="w-5 h-5" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 text-sm">Slip Gaji</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">Lihat rincian & download PDF</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 mt-1 flex-shrink-0 group-hover:text-slate-600 group-hover:translate-x-1 transition-all" />
            </div>
          </a>

          <a
            href="/pegawai/chat"
            className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-purple-50 to-transparent rounded-bl-full opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative flex items-start gap-3">
              <MessageSquare className="w-5 h-5" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 text-sm">Chat AI</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">Tanya asisten AI berbasis SOP</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 mt-1 flex-shrink-0 group-hover:text-slate-600 group-hover:translate-x-1 transition-all" />
            </div>
          </a>
        </div>
      </div>
    </div>
  );
}