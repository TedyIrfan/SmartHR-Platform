"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Loader2, Calculator, Download, FileText, ChevronLeft, ChevronRight,
  AlertCircle, TrendingUp, Wallet, DollarSign, Send, X,
  Edit3,
} from "lucide-react";
import { toast } from "@/components/ui/toast";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

function formatRp(n: number): string { return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n); }

interface Payroll {
  id: string; employee_name: string; nip: string; department: string; period: string;
  base_salary: number; fixed_allowance: number; variable_allowance: number;
  overtime_hours: number; overtime_pay: number;
  bpjs_jht: number; bpjs_jp: number; bpjs_kesehatan: number;
  pph21: number; deductions: number; nett_salary: number;
  payslip_url: string; status: string;
}

const statusBadge: Record<string, { label: string; className: string }> = {
  draft: { label: "Draft", className: "text-black" },
  final: { label: "Final", className: "text-black" },
  paid: { label: "Dibayar", className: "text-black" },
};

const statusPriority: Record<string, number> = {
  paid: 0,
  final: 1,
  draft: 2,
};

const DEPTS = ["IT","Finance","Human Resources","Management"];
const MONTHS = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];

interface Props { periodFilter: string; onPeriodChange: (v: string) => void; }

export default function PayrollTable({ periodFilter, onPeriodChange }: Props) {
  const [payrolls, setPayrolls] = useState<Payroll[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [deptFilter, setDeptFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [summary, setSummary] = useState({ total_nett: 0, draft: 0, final: 0, paid: 0 });
  const [bulkLoading, setBulkLoading] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [slipOpen, setSlipOpen] = useState(false);
  const [slipHtml, setSlipHtml] = useState("");
  const [slipLoading, setSlipLoading] = useState(false);
  const [slipPayrollId, setSlipPayrollId] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const limit = 10;

  const periodLabel = `${MONTHS[parseInt(periodFilter.split("-")[1] || "1") - 1]} ${periodFilter.split("-")[0]}`;

  const fetchPayrolls = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (deptFilter) params.set("department", deptFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (periodFilter) params.set("period", periodFilter);
      const data = await api<{ data: Payroll[]; total: number; total_nett: number }>(`/api/payroll?${params}`);
      const list = (data.data || []).sort((a, b) => statusPriority[a.status] - statusPriority[b.status]);
      setPayrolls(list); setTotal(data.total || 0);
      const s = { total_nett: data.total_nett || 0, draft: 0, final: 0, paid: 0 };
      list.forEach(p => { if (s[p.status as keyof typeof s] !== undefined) (s as Record<string,number>)[p.status]++; });
      setSummary(s);
    } catch {} finally { setLoading(false); }
  }, [page, deptFilter, statusFilter, periodFilter]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (deptFilter) params.set("department", deptFilter);
        if (statusFilter) params.set("status", statusFilter);
        if (periodFilter) params.set("period", periodFilter);
        const data = await api<{ data: Payroll[]; total: number; total_nett: number }>(`/api/payroll?${params}`);
        const list = (data.data || []).sort((a, b) => statusPriority[a.status] - statusPriority[b.status]);
        setPayrolls(list); setTotal(data.total || 0);
        const s = { total_nett: data.total_nett || 0, draft: 0, final: 0, paid: 0 };
        list.forEach(p => { if (s[p.status as keyof typeof s] !== undefined) (s as Record<string,number>)[p.status]++; });
        setSummary(s);
      } catch {} finally { setLoading(false); }
    })();
  }, [page, deptFilter, statusFilter, periodFilter]);

  async function handleBulk() {
    setBulkLoading(true);
    try {
      const r = await api<{ message?: string }>("/api/payroll/calculate-bulk", { method: "POST", body: JSON.stringify({ period: periodFilter }) });
      toast(r.message || "Kalkulasi selesai", "success"); fetchPayrolls();
    } catch (e) { toast(e instanceof Error ? e.message : "Gagal", "error"); }
    finally { setBulkLoading(false); }
  }

  const [statusLoading, setStatusLoading] = useState<string | null>(null);

  // ── Edit Potongan Modal ──
  const [editOpen, setEditOpen] = useState(false);
  const [editPayroll, setEditPayroll] = useState<Payroll | null>(null);
  const [editDeductions, setEditDeductions] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  function formatNumberId(n: number): string {
    return new Intl.NumberFormat("id-ID").format(n);
  }

  function parseNumberId(s: string): number {
    // Remove all dots (thousand separators in ID) and parse
    const cleaned = s.replace(/\./g, "").replace(/,/g, ".");
    return parseFloat(cleaned) || 0;
  }

  function openEdit(p: Payroll) {
    setEditPayroll(p);
    setEditDeductions(formatNumberId(p.deductions || 0));
    setEditNotes("");
    setEditOpen(true);
  }

  async function handleEditSave() {
    if (!editPayroll) return;
    setEditLoading(true);
    try {
      const payload = {
        deductions: parseNumberId(editDeductions),
        notes: editNotes || null,
      };
      await api(`/api/payroll/${editPayroll.id}`, { method: "PUT", body: JSON.stringify(payload) });
      setEditOpen(false);
      toast("Potongan berhasil diupdate", "success");
      fetchPayrolls();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal update potongan", "error");
    } finally { setEditLoading(false); }
  }

  async function handleStatus(id: string, status: string) {
    setStatusLoading(id);
    try {
      await api(`/api/payroll/${id}`, { method: "PUT", body: JSON.stringify({ status }) });
      if (status === "final") toast("Status berhasil diubah ke Final", "success");
      if (status === "paid") toast("Pembayaran berhasil", "success");
      setConfirmId(null); fetchPayrolls();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal mengubah status", "error");
    } finally { setStatusLoading(null); }
  }

  async function handleViewSlip(id: string) {
    setSlipLoading(true); setSlipPayrollId(id);
    try { const data = await api<{ html: string }>(`/api/payroll/${id}/slip`); setSlipHtml(data.html || ""); setSlipOpen(true); } catch {} finally { setSlipLoading(false); }
  }

  async function handleDownloadPdf() {
    if (!slipPayrollId) return;
    setPdfLoading(true);
    try {
      const data = await api<{ pdf_base64: string }>(`/api/payroll/${slipPayrollId}/slip?format=pdf`);
      const byteChars = atob(data.pdf_base64);
      const byteArr = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
      const blob = new Blob([byteArr], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `slip-gaji-${periodLabel.replace(" ", "-")}.pdf`;
      a.click(); URL.revokeObjectURL(url);
    } catch {} finally { setPdfLoading(false); }
  }

  async function handleGenerateSlip(id: string) {
    try { await api(`/api/payroll/${id}/generate-slip`, { method: "POST" }); fetchPayrolls(); } catch {}
  }

  async function handleDelete(id: string) {
    try { await api(`/api/payroll/${id}`, { method: "DELETE" }); fetchPayrolls(); } catch {}
  }

  // ── Bulk Pay Modal ──
  const [bulkPayOpen, setBulkPayOpen] = useState(false);
  const [bulkPayLoading, setBulkPayLoading] = useState(false);
  const [bulkPaySummary, setBulkPaySummary] = useState({ total_employees: 0, total_amount: 0, balance: 0, balance_after: 0 });
  const [bulkPayNotes, setBulkPayNotes] = useState("");
  const [bulkPayMsg, setBulkPayMsg] = useState("");
  const [_bulkPayError, setBulkPayError] = useState(false);
  const [bulkPaySuccess, setBulkPaySuccess] = useState(false);

  async function openBulkPay() {
    setBulkPayNotes(`Pembayaran gaji ${periodLabel}`);
    setBulkPayMsg(""); setBulkPayError(false); setBulkPaySuccess(false);
    try {
      const [payrollData, financeData] = await Promise.all([
        api<{ data: Payroll[] }>(`/api/payroll?period=${periodFilter}&status=final&limit=100`),
        api<{ balance: number }>(`/api/finance/summary?month=${periodFilter}`),
      ]);
      const items = payrollData.data || [];
      const totalAmount = items.reduce((sum, p) => sum + p.nett_salary, 0);
      setBulkPaySummary({ total_employees: items.length, total_amount: totalAmount, balance: financeData.balance || 0, balance_after: (financeData.balance || 0) - totalAmount });
      setBulkPayOpen(true);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal memuat data pencairan", "error");
    }
  }

  async function handleBulkPay() {
    setBulkPayLoading(true); setBulkPayMsg(""); setBulkPayError(false);
    try {
      const res = await api<{ message: string; paid_count: number; total_amount: number; balance_after: number }>(
        "/api/payroll/bulk-pay", { method: "POST", body: JSON.stringify({ period: periodFilter, notes: bulkPayNotes }) }
      );
      setBulkPayMsg(res.message); setBulkPaySuccess(true);
      setBulkPaySummary(prev => ({ ...prev, balance_after: res.balance_after }));
      fetchPayrolls();
    } catch (e) { setBulkPayMsg(e instanceof Error ? e.message : "Gagal melakukan pembayaran"); setBulkPayError(true); }
    finally { setBulkPayLoading(false); }
  }

  return (
    <TooltipProvider>
    <div className="space-y-6">
      {/* Period */}
      <div className="flex items-center gap-3">
        <Badge className="bg-teal-50 text-teal-700 border-teal-200 text-xs px-3 py-1">{periodLabel}</Badge>
        <Input type="month" value={periodFilter} onChange={e => { onPeriodChange(e.target.value); setPage(1); }} className="h-8 w-40 rounded-lg border-slate-300 text-xs"/>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-4 gap-3">
        {[
          {label:"Total Gaji",value:formatRp(summary.total_nett),icon:Wallet,color:"text-black"},
          {label:"Draft",value:summary.draft,icon:AlertCircle,color:"text-black"},
          {label:"Final",value:summary.final,icon:TrendingUp,color:"text-black"},
          {label:"Dibayar",value:summary.paid,icon:DollarSign,color:"text-black"},
        ].map((s,i)=>(
          <div key={i} className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm">
            <div className="text-xs text-slate-500 mb-1">{s.label}</div>
            <div className={`text-sm font-bold ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Bulk Calculate */}
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Kalkulasi Massal</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <Button onClick={handleBulk} disabled={bulkLoading} className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700">
              {bulkLoading?<Loader2 className="w-4 h-4 mr-2 animate-spin"/>:<Calculator className="w-4 h-4 mr-2"/>}
              Hitung Semua {periodLabel}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Filters + Table */}
      <Card className="shadow-sm border-slate-200 overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2 items-center justify-between">
          <div className="flex gap-2">
            <select value={deptFilter} onChange={e=>{setDeptFilter(e.target.value);setPage(1);}} className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs">
              <option value="">Semua Dept</option>
              {DEPTS.map(d=><option key={d} value={d}>{d}</option>)}
            </select>
            <select value={statusFilter} onChange={e=>{setStatusFilter(e.target.value);setPage(1);}} className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs">
              <option value="">Semua Status</option>
              <option value="draft">Draft</option><option value="final">Final</option><option value="paid">Dibayar</option>
            </select>
          </div>
          {summary.final > 0 && (
            <Button onClick={openBulkPay} className="h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs px-3">
              <Send className="w-3 h-3 mr-1"/>Bayar Semua ({summary.final})
            </Button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50">
              {["Nama","Dept","Gaji Pokok","Tunjangan","Lembur","BPJS","PPh21","Potongan","Bersih","Status","Aksi"].map(h=>(
                <th key={h} className="text-left px-2.5 py-3 font-medium text-slate-500 text-[11px] uppercase tracking-wider whitespace-nowrap">{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={11} className="px-4 py-16 text-center"><Loader2 className="w-5 h-5 animate-spin text-slate-400 mx-auto"/><p className="text-sm text-slate-400 mt-2">Memuat...</p></td></tr>
              ) : payrolls.length===0 ? (
                <tr><td colSpan={11} className="px-4 py-16 text-center text-slate-500">Belum ada data. Klik &quot;Hitung Semua&quot; untuk mulai.</td></tr>
              ) : payrolls.map(p => (
                <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-2.5 py-3 font-medium text-slate-900 text-xs whitespace-nowrap">{p.employee_name}</td>
                  <td className="px-2.5 py-3 text-slate-400 text-[11px]">{p.department}</td>
                  <td className="px-2.5 py-3 text-slate-600 text-xs">{formatRp(p.base_salary)}</td>
                  <td className="px-2.5 py-3 text-slate-600 text-xs">{formatRp(p.fixed_allowance + p.variable_allowance)}</td>
                  <td className="px-2.5 py-3 text-xs">
                      {p.overtime_pay > 0 ? (
                      <Tooltip>
                        <TooltipTrigger className="font-bold text-black cursor-help border-b border-dotted border-slate-400">{formatRp(p.overtime_pay)}</TooltipTrigger>
                        <TooltipContent className="text-xs">{p.overtime_hours} jam</TooltipContent>
                      </Tooltip>
                    ) : <span className="text-slate-300">—</span>}
                  </td>
                  <td className="px-2.5 py-3 text-xs">
                    <Tooltip>
                      <TooltipTrigger className="text-slate-500 cursor-help border-b border-dotted border-slate-300">{formatRp(p.bpjs_jht + p.bpjs_jp + p.bpjs_kesehatan)}</TooltipTrigger>
                      <TooltipContent className="text-xs space-y-0.5"><div>JHT (2%): {formatRp(p.bpjs_jht)}</div><div>JP (1%): {formatRp(p.bpjs_jp)}</div><div>Kesehatan (1%): {formatRp(p.bpjs_kesehatan)}</div></TooltipContent>
                    </Tooltip>
                  </td>
                  <td className="px-2.5 py-3 text-xs text-slate-600">{p.pph21 > 0 ? formatRp(p.pph21) : "—"}</td>
                  <td className="px-2.5 py-3 text-xs">{p.deductions > 0 ? <span className="text-red-500">{formatRp(p.deductions)}</span> : <span className="text-slate-300">—</span>}</td>
                  <td className="px-2.5 py-3 text-sm font-bold text-black">{formatRp(p.nett_salary)}</td>
                  <td className="px-2.5 py-3"><span className={cn("text-[10px] font-medium",statusBadge[p.status]?.className)}>{statusBadge[p.status]?.label}</span></td>
                  <td className="px-2.5 py-3">
                    <div className="flex items-center gap-1">
                      {p.status==="draft" && (
                        <>
                          <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={statusLoading===p.id} onClick={()=>handleStatus(p.id,"final")}>{statusLoading===p.id?<Loader2 className="w-3 h-3 mr-1 animate-spin"/>:null}Final</Button>
                          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={()=>openEdit(p)}><Edit3 className="w-3 h-3 mr-1"/>Edit</Button>
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500" onClick={()=>handleDelete(p.id)}>Hapus</Button>
                        </>
                      )}
                      {p.status==="final" && (
                        <>
                          {confirmId === p.id ? (
                            <div className="flex items-center gap-1 bg-white rounded-lg border border-teal-200 px-2 py-1">
                              <span className="text-[11px] text-slate-600">Yakin?</span>
                              <Button size="sm" className="h-6 text-[10px] bg-teal-600 hover:bg-teal-700" onClick={()=>handleStatus(p.id,"paid")}>Ya</Button>
                              <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={()=>setConfirmId(null)}>Batal</Button>
                            </div>
                          ) : (
                            <>
                              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={()=>setConfirmId(p.id)}>Bayar</Button>
                              {p.payslip_url ? (
                                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={()=>handleViewSlip(p.id)}><FileText className="w-3 h-3 mr-1"/>Slip</Button>
                              ) : (
                                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={()=>handleGenerateSlip(p.id)}><Download className="w-3 h-3 mr-1"/>Slip</Button>
                              )}
                            </>
                          )}
                        </>
                      )}
                      {p.status==="paid" && p.payslip_url && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={()=>handleViewSlip(p.id)}><FileText className="w-3 h-3 mr-1"/>Slip</Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
          <p className="text-xs text-slate-500">{total} data · Hal {page}/{Math.ceil(total/limit)||1}</p>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" disabled={page<=1} onClick={()=>setPage(p=>p-1)} className="h-8 w-8 p-0 rounded-lg"><ChevronLeft className="w-4 h-4"/></Button>
            <Button variant="outline" size="sm" disabled={page>=Math.ceil(total/limit)} onClick={()=>setPage(p=>p+1)} className="h-8 w-8 p-0 rounded-lg"><ChevronRight className="w-4 h-4"/></Button>
          </div>
        </div>
      </Card>

      {/* Slip Modal */}
      {slipOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSlipOpen(false)} />
          <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="font-semibold text-slate-900">Slip Gaji</h3>
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={handleDownloadPdf} disabled={pdfLoading} className="h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs px-3">
                  {pdfLoading ? <Loader2 className="w-3 h-3 mr-1 animate-spin"/> : <Download className="w-3 h-3 mr-1"/>}Download PDF
                </Button>
                <button onClick={() => setSlipOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
              </div>
            </div>
            <div className="overflow-auto max-h-[calc(90vh-65px)]">
              {slipLoading ? <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-slate-400"/></div>
              : <iframe srcDoc={slipHtml} className="w-full min-h-[600px] border-0" title="Slip Gaji" />}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Pay Modal */}
      {bulkPayOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setBulkPayOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-white shadow-lg p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-semibold text-base text-black">Konfirmasi Pencairan Gaji</h3>
              <button onClick={() => setBulkPayOpen(false)} className="p-1 text-black hover:opacity-60"><X className="w-5 h-5"/></button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center">
                  <p className="text-xs text-black/60 mb-1">Karyawan</p>
                  <p className="text-xl font-bold text-black">{bulkPaySummary.total_employees}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-black/60 mb-1">Total Pencairan</p>
                  <p className="text-xl font-bold text-black">{formatRp(bulkPaySummary.total_amount)}</p>
                </div>
              </div>
              <div className="space-y-2 py-3 border-t border-b border-slate-200">
                <div className="flex justify-between text-sm"><span className="text-black/60">Saldo perusahaan</span><span className="font-medium text-black">{formatRp(bulkPaySummary.balance)}</span></div>
                <div className="flex justify-between text-sm"><span className="text-black/60">Pencairan</span><span className="font-medium text-black">-{formatRp(bulkPaySummary.total_amount)}</span></div>
                <div className="flex justify-between text-sm font-semibold pt-1 border-t border-slate-100"><span className="text-black">Saldo setelah bayar</span><span className="text-black">{formatRp(bulkPaySummary.balance_after)}</span></div>
              </div>
              {bulkPaySummary.balance_after < 0 && (
                <div className="text-sm text-black">Saldo tidak mencukupi. Kurang {formatRp(Math.abs(bulkPaySummary.balance_after))}.</div>
              )}
              <div>
                <label className="text-xs font-medium text-black/60 mb-1 block">Catatan</label>
                <Input value={bulkPayNotes} onChange={e => setBulkPayNotes(e.target.value)} className="h-9 border-slate-300 text-sm rounded-none"/>
              </div>
              {!bulkPaySuccess && <div className="text-xs text-black/50">Tindakan ini tidak dapat dibatalkan.</div>}
              {bulkPayMsg && <div className="text-sm text-black">{bulkPayMsg}</div>}
              <div className="flex gap-2 pt-2">
                <Button variant="outline" onClick={() => setBulkPayOpen(false)} className="flex-1 h-9 rounded-none border-black text-black hover:bg-black hover:text-white">{bulkPaySuccess ? "Tutup" : "Batal"}</Button>
                {!bulkPaySuccess && (
                  <Button onClick={handleBulkPay} disabled={bulkPayLoading || bulkPaySummary.balance_after < 0 || bulkPaySummary.total_employees === 0} className="flex-1 h-9 rounded-none bg-teal-500 text-white hover:bg-teal-600">
                    {bulkPayLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin"/> : null}Bayar
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Potongan Modal */}
      {editOpen && editPayroll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setEditOpen(false)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-lg text-slate-900">Edit Potongan</h3>
                <p className="text-sm text-slate-500">{editPayroll.employee_name} · {editPayroll.period}</p>
              </div>
              <button onClick={() => setEditOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"><X className="w-5 h-5"/></button>
            </div>
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                <div className="flex justify-between"><span className="text-slate-500">Gaji Pokok</span><span>{formatRp(editPayroll.base_salary)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Tunjangan</span><span>{formatRp(editPayroll.fixed_allowance + editPayroll.variable_allowance)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Lembur</span><span>{formatRp(editPayroll.overtime_pay)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">BPJS</span><span className="text-red-500">-{formatRp(editPayroll.bpjs_jht + editPayroll.bpjs_jp + editPayroll.bpjs_kesehatan)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">PPh21</span><span className="text-red-500">-{formatRp(editPayroll.pph21)}</span></div>
                <Separator />
                <div className="flex justify-between font-semibold"><span className="text-slate-700">Bersih Saat Ini</span><span>{formatRp(editPayroll.nett_salary)}</span></div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Potongan (Rp)</label>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={editDeductions}
                  onChange={e => {
                    const raw = e.target.value.replace(/[^0-9]/g, "");
                    const num = parseFloat(raw) || 0;
                    setEditDeductions(formatNumberId(num));
                  }}
                  placeholder="0"
                  className="h-10 rounded-xl border-slate-300 text-sm"
                />
                <p className="text-[10px] text-slate-400 mt-1">Masukkan jumlah potongan, contoh: 100.000 atau 1.000.000</p>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Keterangan</label>
                <Input
                  value={editNotes}
                  onChange={e => setEditNotes(e.target.value)}
                  placeholder="Contoh: Pinjaman karyawan bulan Juni"
                  className="h-10 rounded-xl border-slate-300 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setEditOpen(false)} className="flex-1 h-10 rounded-xl border-slate-300">Batal</Button>
                <Button onClick={handleEditSave} disabled={editLoading} className="flex-1 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-white">
                  {editLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin"/> : <Edit3 className="w-4 h-4 mr-2"/>}
                  Simpan
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </TooltipProvider>
  );
}
