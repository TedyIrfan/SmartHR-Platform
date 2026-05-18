"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Users, DollarSign, Wallet, FileText, AlertCircle, TrendingUp, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";

interface CashFlow {
  opening_balance: number;
  closing_balance: number;
}

interface FinanceReport {
  revenue: number;
  expenses: number;
  gross_profit: number;
  net_profit: number;
  payroll: number;
  payroll_count: number;
  tax_total: number;
  cash_flow: CashFlow;
}

interface BudgetWarning {
  department: string;
  percentage: number;
  remaining: number;
  budget: number;
}

interface LargeTransaction {
  id: string;
  amount: number;
  description: string;
  category: string;
}

interface AdminDashboardData {
  employees: number;
  report: FinanceReport | null;
  pendingSalary: number;
  pendingPromo: number;
  largeTxns: LargeTransaction[];
  budgetWarnings: BudgetWarning[];
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }
async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}
function formatRp(n: number): string { return n ? new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n) : "-"; }

export default function AdminDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const name = user?.email?.split("@")[0] || "Admin";
  const month = new Date().toISOString().slice(0, 7);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AdminDashboardData>({} as AdminDashboardData);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [emp, fin, pendingSalary, pendingPromo, largeTxns, budgetCheck] = await Promise.all([
          api<{ total: number }>(`/api/employees?limit=1&status=active`),
          api<FinanceReport>(`/api/finance/report?period=${month}`).catch(() => null),
          api<{ total: number }>("/api/salary/pending?limit=1").catch(() => ({ total: 0 })),
          api<{ total: number }>("/api/promotion-requests?status=pending_finance&limit=1").catch(() => ({ total: 0 })),
          api<{ data: Array<{id:string;amount:number;description:string;category:string}> }>("/api/finance/transactions/pending-approval").catch(() => ({ data: [] })),
          api<{ warnings: Array<{department:string;percentage:number;remaining:number;budget:number}> }>(`/api/finance/budgets/check?period=${month}&threshold_pct=80`).catch(() => ({ warnings: [] })),
        ]);
        setData({
          employees: emp.total || 0,
          report: fin,
          pendingSalary: pendingSalary.total || 0,
          pendingPromo: pendingPromo.total || 0,
          largeTxns: largeTxns.data || [],
          budgetWarnings: budgetCheck.warnings || [],
        });
      } catch {} finally { setLoading(false); }
    })();
  }, [month]);

  const report = data.report;
  const pendingCount = (data.pendingSalary || 0) + (data.pendingPromo || 0) + (data.largeTxns?.length || 0);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Selamat datang, <span className="text-teal-600">{name}</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">Panel Direktur — Ringkasan seluruh operasional perusahaan</p>
        </div>
        {pendingCount > 0 && (
          <Badge className="bg-red-100 text-red-700 border-red-200 text-sm px-3 py-1.5">
            {pendingCount} butuh perhatian
          </Badge>
        )}
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_,i) => <div key={i} className="h-32 rounded-xl bg-slate-100 animate-pulse"/>)}
        </div>
      ) : (
        <>
          {/* Quick Stats */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="shadow-sm border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Karyawan Aktif</CardTitle>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center"><Users className="w-4 h-4 text-slate-900"/></div>
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-slate-900">{data.employees}</div><p className="text-xs text-slate-400 mt-0.5">Total tenaga kerja</p></CardContent>
            </Card>
            <Card className="shadow-sm border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Laba Bersih</CardTitle>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center"><TrendingUp className="w-4 h-4 text-slate-900"/></div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{formatRp(report?.net_profit || 0)}</div>
                <p className="text-xs text-slate-400 mt-0.5">Bulan {new Date().toLocaleDateString("id-ID",{month:"long"})}</p>
              </CardContent>
            </Card>
            <Card className="shadow-sm border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Total Penggajian</CardTitle>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center"><DollarSign className="w-4 h-4 text-slate-900"/></div>
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-slate-900">{formatRp(report?.payroll || 0)}</div><p className="text-xs text-slate-400 mt-0.5">{report?.payroll_count || 0} karyawan</p></CardContent>
            </Card>
            <Card className="shadow-sm border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Arus Kas</CardTitle>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center"><Wallet className="w-4 h-4 text-slate-900"/></div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{formatRp(report?.cash_flow?.closing_balance || 0)}</div>
                <p className="text-xs text-slate-400 mt-0.5">Saldo akhir bulan</p>
              </CardContent>
            </Card>
          </div>

          {/* Budget Warnings */}
          {data.budgetWarnings?.length > 0 && (
            <Card className="shadow-sm border-amber-200 bg-amber-50/30">
              <CardHeader className="pb-2"><CardTitle className="text-base font-semibold text-amber-800 flex items-center gap-2"><AlertCircle className="w-4 h-4"/>Anggaran Hampir Habis ({data.budgetWarnings.length})</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {data.budgetWarnings.map((w: BudgetWarning, i: number) => (
                    <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-white border border-amber-100">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{w.department}</p>
                        <p className="text-xs text-slate-400">{formatRp(w.remaining)} tersisa dari {formatRp(w.budget)}</p>
                      </div>
                      <Badge className={cn("text-xs", w.percentage >= 100 ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700")}>{w.percentage}% terpakai</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* P&L Detail */}
          {report && (
            <Card className="shadow-sm border-slate-200">
              <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Laba Rugi — {new Date().toLocaleDateString("id-ID",{month:"long",year:"numeric"})}</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm"><span className="text-slate-500">Pendapatan</span><span className="font-medium text-slate-900">{formatRp(report.revenue)}</span></div>
                    <div className="flex justify-between text-sm"><span className="text-slate-500">Pengeluaran</span><span className="font-medium text-red-500">-{formatRp(report.expenses)}</span></div>
                    <hr/>
                    <div className="flex justify-between text-sm font-semibold"><span>Laba Kotor</span><span className="text-slate-900">{formatRp(report.gross_profit)}</span></div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm"><span className="text-slate-500">Gaji</span><span className="font-medium text-red-500">-{formatRp(report.payroll)}</span></div>
                    <div className="flex justify-between text-sm"><span className="text-slate-500">Pajak</span><span className="font-medium text-red-500">-{formatRp(report.tax_total)}</span></div>
                    <hr/>
                    <div className="flex justify-between text-sm font-semibold"><span>Laba Bersih</span><span className="text-slate-900">{formatRp(report.net_profit)}</span></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Pending Approvals */}
          {(data.pendingSalary > 0 || data.pendingPromo > 0 || data.largeTxns?.length > 0) && (
            <Card className="shadow-sm border-red-200 bg-red-50/30">
              <CardHeader className="pb-2"><CardTitle className="text-base font-semibold text-red-800 flex items-center gap-2"><ShieldAlert className="w-4 h-4"/>Butuh Persetujuan Direktur</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {data.pendingSalary > 0 && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-white border border-red-100">
                    <div><p className="text-sm font-medium text-slate-900">Persetujuan Gaji Karyawan</p><p className="text-xs text-slate-400">{data.pendingSalary} gaji menunggu</p></div>
                    <Button size="sm" onClick={() => router.push("/admin/karyawan")} className="h-8 text-xs bg-slate-800 hover:bg-slate-700 rounded-lg">Lihat</Button>
                  </div>
                )}
                {data.pendingPromo > 0 && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-white border border-red-100">
                    <div><p className="text-sm font-medium text-slate-900">Persetujuan Kenaikan Gaji</p><p className="text-xs text-slate-400">{data.pendingPromo} promosi menunggu</p></div>
                    <Button size="sm" onClick={() => router.push("/finance/promosi")} className="h-8 text-xs bg-slate-800 hover:bg-slate-700 rounded-lg">Lihat</Button>
                  </div>
                )}
                {data.largeTxns?.map((t: LargeTransaction, i: number) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-white border border-red-100">
                    <div>
                      <p className="text-sm font-medium text-slate-900">Transaksi Besar: {t.description || t.category}</p>
                      <p className="text-xs text-slate-400">{formatRp(t.amount)} — perlu approval Direktur</p>
                    </div>
                    <Badge className="bg-red-50 text-red-600 text-xs">≥Rp50jt</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Quick Actions */}
          <Card className="shadow-sm border-slate-200">
            <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Aksi Cepat</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Button variant="outline" onClick={() => router.push("/admin/karyawan")} className="h-12 text-xs rounded-xl"><Users className="w-4 h-4 mr-1"/>Karyawan</Button>
                <Button variant="outline" onClick={() => router.push("/finance/penggajian")} className="h-12 text-xs rounded-xl"><DollarSign className="w-4 h-4 mr-1"/>Penggajian</Button>
                <Button variant="outline" onClick={() => router.push("/admin/keuangan")} className="h-12 text-xs rounded-xl"><FileText className="w-4 h-4 mr-1"/>Keuangan</Button>
                <Button variant="outline" onClick={() => router.push("/pegawai/gaji")} className="h-12 text-xs rounded-xl"><Wallet className="w-4 h-4 mr-1"/>Gaji Saya</Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
