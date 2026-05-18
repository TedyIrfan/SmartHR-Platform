"use client";

import { useState, useEffect, useCallback, Fragment } from "react";
import { cn } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Loader2, CheckCircle, XCircle, Users, Search, ChevronLeft, ChevronRight, Calculator, FileText, Clock } from "lucide-react";
import PayrollTable from "@/components/payroll-table";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }
function formatRp(n: number): string { return n ? new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n) : "-"; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

interface Emp {
  id: string; nip: string; full_name: string; department: string; position: string;
  join_date: string; status: string; base_salary: number; fixed_allowance: number;
  salary_status: string; salary_id: string;
}



interface CashFlow {
  opening_balance: number;
  closing_balance: number;
}

interface BalanceSheet {
  cash: number;
  tax_payables: number;
  vendor_payables: number;
  total_liabilities: number;
  equity: number;
  total_assets: number;
}

interface FinanceReport {
  revenue: number;
  expenses: number;
  gross_profit: number;
  net_profit: number;
  payroll: number;
  payroll_count: number;
  tax_total: number;
  tax_paid: number;
  cash_flow: CashFlow;
  balance_sheet: BalanceSheet;
}

interface ExpenseAuditEntry {
  id: string;
  type: string;
  category: string;
  description: string;
  amount: number;
  user_name: string;
  date: string;
  created_at: string;
}

interface UpcomingTax {
  type: string;
  due_date: string;
  notes?: string;
  amount: number;
  days_remaining: number;
}

export default function PenggajianPage() {
  const [tab, setTab] = useState<"karyawan" | "payroll" | "laporan">("karyawan");
  const [periodFilter, setPeriodFilter] = useState(new Date().toISOString().slice(0, 7));

  const [emps, setEmps] = useState<Emp[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 15;

  const [approving, setApproving] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [pendingCount, setPendingCount] = useState(0);

  const fetchEmps = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search) params.set("search", search);
      const data = await api<{ data: Emp[]; total: number }>(`/api/employees?${params}`);
      setEmps(data.data || []);
      setTotal(data.total || 0);
    } catch {} finally { setLoading(false); }
  }, [page, search]);

  const fetchPendingCount = useCallback(async () => {
    try {
      const data = await api<{ total: number }>("/api/salary/pending?limit=1");
      setPendingCount(data.total || 0);
    } catch {}
  }, []);

  useEffect(() => {
    (async () => {
      if (tab !== "karyawan") return;
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (search) params.set("search", search);
        const data = await api<{ data: Emp[]; total: number }>(`/api/employees?${params}`);
        setEmps(data.data || []);
        setTotal(data.total || 0);
      } catch {} finally { setLoading(false); }
    })();
  }, [page, search, tab]);
  useEffect(() => {
    (async () => {
      try {
        const data = await api<{ total: number }>("/api/salary/pending?limit=1");
        setPendingCount(data.total || 0);
      } catch {}
    })();
  }, []);

  async function handleApprove(emp: Emp, action: "approve" | "reject") {
    if (!emp.salary_id) return;
    setApproving(emp.id); setMsg("");
    try {
      await api(`/api/salary/${emp.salary_id}/approve?action=${action}`, { method: "PUT" });
      setMsg(action === "approve" ? "Gaji disetujui" : "Gaji ditolak");
      setTimeout(() => setMsg(""), 3000);
      fetchEmps();
      fetchPendingCount();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setApproving(null); }
  }

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Penggajian</h1>
          <p className="text-sm text-slate-500 mt-1">Daftar karyawan, persetujuan gaji, kalkulasi & pembayaran</p>
        </div>
        {pendingCount > 0 && (
          <Badge className="bg-amber-100 text-amber-700 border-amber-200 text-sm px-3 py-1.5">
            {pendingCount} menunggu persetujuan
          </Badge>
        )}
      </div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("disetujui") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : msg.includes("ditolak") ? "bg-red-50 text-red-700 border-red-200" : "bg-amber-50 text-amber-700 border-amber-200")}>{msg}</div>}

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 rounded-xl p-1 w-fit">
        <button onClick={() => setTab("karyawan")} className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all", tab === "karyawan" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700")}>
          <Users className="w-4 h-4 inline mr-1.5" />Data Karyawan
        </button>
        <button onClick={() => setTab("payroll")} className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all", tab === "payroll" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700")}>
          <Calculator className="w-4 h-4 inline mr-1.5" />Kalkulasi & Bayar
        </button>
        <button onClick={() => setTab("laporan")} className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all", tab === "laporan" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700")}>
          <FileText className="w-4 h-4 inline mr-1.5" />Laporan & Audit
        </button>
      </div>

      {tab === "karyawan" ? (
        <Card className="shadow-sm border-slate-200 overflow-hidden">
          <div className="px-4 pt-4 pb-3">
            <div className="relative max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                placeholder="Cari nama atau NIP..."
                className="h-8 pl-9 rounded-lg border-slate-300 text-xs"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  {["Nama","NIP","Dept","Jabatan","Tgl Masuk","Gaji Pokok","Tunjangan","Status Gaji","Aksi"].map(h => (
                    <th key={h} className="text-left px-3 py-3 font-medium text-slate-500 text-xs uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={9} className="text-center py-16"><Loader2 className="w-5 h-5 animate-spin text-slate-400 mx-auto"/></td></tr>
                ) : emps.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-16 text-slate-500">Tidak ada data</td></tr>
                ) : emps.map(e => (
                  <tr key={e.id} className={cn("border-b border-slate-100 hover:bg-slate-50/50", e.salary_status === "pending" && "bg-amber-50/30")}>
                    <td className="px-3 py-3 font-medium text-slate-900 text-xs">{e.full_name}</td>
                    <td className="px-3 py-3 text-xs text-slate-500">{e.nip}</td>
                    <td className="px-3 py-3 text-xs text-black">{e.department}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">{e.position}</td>
                    <td className="px-3 py-3 text-xs text-slate-500">{new Date(e.join_date).toLocaleDateString("id-ID")}</td>
                    <td className="px-3 py-3 text-xs font-medium text-slate-900">{formatRp(e.base_salary)}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">{formatRp(e.fixed_allowance)}</td>
                    <td className="px-3 py-3">
                      {e.salary_status ? (
                        <span className={cn("text-[10px] font-medium", e.salary_status === "active" ? "text-emerald-600" : e.salary_status === "rejected" ? "text-red-500" : "text-amber-600")}>
                          {e.salary_status === "active" ? "Disetujui" : e.salary_status === "rejected" ? "Ditolak" : "Pending"}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">-</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {e.salary_status === "pending" ? (
                        <div className="flex gap-1">
                          <Button size="sm" variant="outline" disabled={approving === e.id} onClick={() => handleApprove(e, "approve")} className="h-7 text-[10px] rounded-lg p-0 w-7">
                            {approving === e.id ? <Loader2 className="w-3 h-3 animate-spin"/> : <CheckCircle className="w-3 h-3 text-black"/>}
                          </Button>
                          <Button size="sm" variant="outline" disabled={approving === e.id} onClick={() => handleApprove(e, "reject")} className="h-7 text-[10px] border-red-200 text-red-600 hover:bg-red-50 rounded-lg">
                            <XCircle className="w-3 h-3"/>
                          </Button>
                        </div>
                      ) : e.salary_status === "rejected" ? (
                        <span className="text-xs text-red-500">Ditolak</span>
) : e.salary_status === "active" ? (
  <CheckCircle className="w-4 h-4 text-black" />
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
            <p className="text-xs text-slate-500">{total} karyawan · Hal {page}/{totalPages || 1}</p>
            <div className="flex gap-1">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="h-8 w-8 p-0 rounded-lg"><ChevronLeft className="w-4 h-4"/></Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="h-8 w-8 p-0 rounded-lg"><ChevronRight className="w-4 h-4"/></Button>
            </div>
          </div>
        </Card>
      ) : tab === "payroll" ? (
        <PayrollTable periodFilter={periodFilter} onPeriodChange={setPeriodFilter} />
      ) : (
        <LaporanTab period={periodFilter} />
      )}
    </div>
  );
}

function LaporanTab({ period }: { period: string }) {
  const [report, setReport] = useState<FinanceReport | null>(null);
  const [expenseAudit, setExpenseAudit] = useState<ExpenseAuditEntry[]>([]);
  const [upcomingTaxes, setUpcomingTaxes] = useState<UpcomingTax[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      Promise.all([
        api(`/api/finance/report?period=${period}`).catch(() => null),
        api<{data: ExpenseAuditEntry[]; total: number}>(`/api/finance/expense-audit?period=${period}&limit=50`).catch(() => ({ data: [] as ExpenseAuditEntry[], total: 0 })),
        api<{data: UpcomingTax[]}>('/api/finance/taxes/upcoming?days=30').catch(() => ({ data: [] as UpcomingTax[] })),
      ]).then(([r, e, t]) => {
        setReport(r as FinanceReport | null);
        setExpenseAudit(e?.data || []);
        setUpcomingTaxes(t?.data || []);
      }).finally(() => setLoading(false));
    })();
  }, [period]);

  if (loading) return <div className="flex items-center justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-slate-400"/></div>;

  return (
    <div className="space-y-6">
      {/* Balance Sheet (Neraca) */}
      {report && report.balance_sheet && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-2"><h2 className="text-base font-semibold">Neraca — {period}</h2></CardHeader>
          <div className="px-6 pb-6 space-y-4">
            {/* Assets */}
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">Aset (Harta)</p>
              <div className="space-y-1">
                <div className="flex justify-between text-sm"><span className="text-slate-500">Kas & Bank</span><span className="font-medium">{formatRp(report.balance_sheet.cash)}</span></div>
              </div>
              <div className="flex justify-between text-sm border-t pt-1 mt-1"><span className="font-medium">Total Aset</span><span className="font-bold">{formatRp(report.balance_sheet.total_assets)}</span></div>
            </div>
            
            {/* Liabilities */}
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">Hutang (Kewajiban)</p>
              <div className="space-y-1">
                <div className="flex justify-between text-sm"><span className="text-slate-500">Hutang Pajak</span><span className="font-medium">{formatRp(report.balance_sheet.tax_payables)}</span></div>
                <div className="flex justify-between text-sm"><span className="text-slate-500">Hutang Vendor</span><span className="font-medium">{formatRp(report.balance_sheet.vendor_payables)}</span></div>
              </div>
              <div className="flex justify-between text-sm border-t pt-1 mt-1"><span className="font-medium">Total Hutang</span><span className="font-bold">{formatRp(report.balance_sheet.total_liabilities)}</span></div>
            </div>
            
            {/* Equity */}
            <div className="p-3 rounded-xl bg-slate-50 border">
              <div className="flex justify-between text-sm font-semibold"><span className="text-slate-700">Modal (Ekuitas)</span><span className={cn("font-bold", report.balance_sheet.equity >= 0 ? "text-emerald-600" : "text-red-600")}>{formatRp(report.balance_sheet.equity)}</span></div>
              <p className="text-[10px] text-slate-400 mt-1">Aset - Hutang = Modal</p>
            </div>
          </div>
        </Card>
      )}

      {/* Tax Reminders */}
      {upcomingTaxes.length > 0 && (
        <Card className="shadow-sm border-amber-200 bg-amber-50/30">
          <CardHeader className="pb-2"><h2 className="text-base font-semibold text-amber-800 flex items-center gap-2"><Clock className="w-4 h-4"/>Pajak Mendekati Jatuh Tempo ({upcomingTaxes.length})</h2></CardHeader>
          <div className="px-6 pb-4">
            <div className="space-y-2">
              {upcomingTaxes.map((t: UpcomingTax, i: number) => (
                <div key={i} className="flex items-center justify-between py-2 px-3 rounded-lg bg-white border border-amber-100">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{t.type?.toUpperCase?.() || t.type}</p>
                    <p className="text-xs text-slate-400">{t.due_date} · {t.notes || ""}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-red-600">{formatRp(t.amount)}</p>
                    <Badge className={cn("text-[9px]", t.days_remaining <= 7 ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600")}>{t.days_remaining} hari lagi</Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Audit Pengeluaran */}
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <h2 className="text-base font-semibold">Audit Pengeluaran — {period}</h2>
          <span className="text-xs text-slate-400">{expenseAudit.length} catatan</span>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50">
              {["Tanggal","Tipe","Kategori","Keterangan","Jumlah","User"].map(h => <th key={h} className="text-left px-3 py-2 font-medium text-slate-500 text-xs">{h}</th>)}
            </tr></thead>
            <tbody>
              {expenseAudit.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-slate-400">Belum ada pengeluaran di periode ini</td></tr>
              ) : (
                (() => {
                  // Normalize descriptions for consistent display
                  function normalizeDescription(desc: string, type: string): string {
                    if (type === "Gaji" || type === "Payroll") {
                      // "Pembayaran gaji ..." -> "Pembayaran Gaji ..."
                      if (desc.match(/^Pembayaran gaji\b/i)) {
                        return desc.replace(/^Pembayaran gaji/i, "Pembayaran Gaji");
                      }
                      // "Gaji Nama — ..." -> "Pembayaran Gaji Nama — ..."
                      if (desc.match(/^Gaji\s+\w+/i) && !desc.startsWith("Pembayaran")) {
                        return desc.replace(/^Gaji/i, "Pembayaran Gaji");
                      }
                    }
                    return desc;
                  }

                  const normalizedAudit = expenseAudit.map(e => ({
                    ...e,
                    description: normalizeDescription(e.description, e.type)
                  }));

                  // Group by type
                  const groups: Record<string, ExpenseAuditEntry[]> = {};
                  normalizedAudit.forEach(e => {
                    const key = e.type || "Lainnya";
                    if (!groups[key]) groups[key] = [];
                    groups[key].push(e);
                  });
                  // Desired order
                  const order = ["Gaji","Reimbursement","Vendor","Pengajuan Dana","Pajak"];
                  const sortedKeys = Object.keys(groups).sort((a,b) => {
                    const ia = order.indexOf(a);
                    const ib = order.indexOf(b);
                    if (ia !== -1 && ib !== -1) return ia - ib;
                    if (ia !== -1) return -1;
                    if (ib !== -1) return 1;
                    return a.localeCompare(b);
                  });
                  return sortedKeys.map(type => {
                    const items = groups[type];
                    const subtotal = items.reduce((sum, i) => sum + i.amount, 0);
                    return (
                      <Fragment key={type}>
                        {/* Group header */}
                        <tr className="bg-slate-100/70">
                          <td colSpan={6} className="px-3 py-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">{type}</span>
                              <span className="text-xs font-semibold text-red-600">-{formatRp(subtotal)}</span>
                            </div>
                          </td>
                        </tr>
                        {/* Items */}
                        {items.map((e: ExpenseAuditEntry) => (
                          <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                            <td className="px-3 py-2 text-xs text-slate-400 whitespace-nowrap">{new Date(e.date).toLocaleDateString("id-ID")}</td>
                            <td className="px-3 py-2">
                              <span className="text-[10px] font-medium text-black">{e.type}</span>
                            </td>
                            <td className="px-3 py-2 text-xs text-slate-600">{e.category}</td>
                            <td className="px-3 py-2 text-xs text-slate-500 max-w-[200px] truncate">{e.description}</td>
                            <td className="px-3 py-2 text-xs font-medium text-red-500">-{formatRp(e.amount)}</td>
                            <td className="px-3 py-2 text-xs text-slate-400">{e.user_name}</td>
                          </tr>
                        ))}
                      </Fragment>
                    );
                  });
                })()
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
