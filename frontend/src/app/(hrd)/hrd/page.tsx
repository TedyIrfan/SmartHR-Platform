"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Clock, FileText, AlertCircle, ClipboardCheck, GraduationCap } from "lucide-react";

interface TrainingItem {
  status: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";

function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!r.ok) throw new Error("Gagal");
  return r.json();
}

export default function HRDDashboard() {
  const { user } = useAuth();
  const name = user?.email?.split("@")[0] || "HRD";
  const [stats, setStats] = useState({
    employees: 0, absentToday: 0, sopDocs: 0,
    pendingLeaves: 0, openIssues: 0, activeTrainings: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [emps, absent, sops, leaves, issues, trainings] = await Promise.all([
          api<{ total: number }>("/api/employees?limit=1&status=active").catch(() => ({ total: 0 })),
          api<{ total_absent: number }>("/api/attendance/absent-today").catch(() => ({ total_absent: 0 })),
          api<unknown[]>("/api/rag/documents").catch(() => []),
          api<{ total: number }>("/api/leaves/all?status=pending&limit=1").catch(() => ({ total: 0 })),
          api<{ data: unknown[] }>("/api/issues?limit=50").catch(() => ({ data: [] })),
          api<{ data: unknown[] }>("/api/training?limit=50").catch(() => ({ data: [] })),
        ]);
        setStats({
          employees: emps.total || 0,
          absentToday: absent.total_absent || 0,
          sopDocs: Array.isArray(sops) ? sops.length : 0,
          pendingLeaves: leaves.total || 0,
          openIssues: (issues.data || []).length,
          activeTrainings: (trainings.data as TrainingItem[] || []).filter((t: TrainingItem) => t.status === "ongoing" || t.status === "ongoing").length,
        });
      } catch {} finally { setLoading(false); }
    })();
  }, []);

  const cards = [
    { label: "Karyawan Aktif", value: stats.employees, sub: "Total", icon: Users },
    { label: "Belum Absen", value: stats.absentToday, sub: "Hari ini", icon: Clock },
    { label: "Pengajuan Pending", value: stats.pendingLeaves, sub: "Perlu review", icon: ClipboardCheck },
    { label: "Isu Terbuka", value: stats.openIssues, sub: "Perlu ditangani", icon: AlertCircle },
    { label: "Pelatihan Aktif", value: stats.activeTrainings, sub: "Sedang berlangsung", icon: GraduationCap },
    { label: "Dokumen SOP", value: stats.sopDocs, sub: "Terupload", icon: FileText },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Selamat datang, <span className="text-teal-600">{name}</span>
        </h1>
        <p className="text-sm text-slate-500 mt-1">Panel HRD — Manajemen karyawan dan operasional</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Card key={c.label} className="shadow-sm border-slate-200 hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{c.label}</CardTitle>
              <c.icon className="w-4 h-4 text-slate-400" />
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="h-7 w-12 bg-slate-100 rounded animate-pulse" />
              ) : (
                <>
                  <div className="text-2xl font-bold text-slate-900">{c.value}</div>
                  <p className="text-xs text-slate-400 mt-0.5">{c.sub}</p>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
