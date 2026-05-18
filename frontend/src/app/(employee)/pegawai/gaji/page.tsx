"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Loader2, DollarSign, Download, ChevronDown, ChevronRight, Receipt, TrendingUp, BarChart3, List } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";

interface PayrollData {
  id: string; employee_name: string; nip: string; department: string; period: string;
  base_salary: number; fixed_allowance: number; variable_allowance: number;
  overtime_hours: number; overtime_pay: number;
  bpjs_jht: number; bpjs_jp: number; bpjs_kesehatan: number;
  pph21: number; deductions: number; nett_salary: number;
  payslip_url: string; status: string;
}

function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const token = getToken();
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

function formatRp(n: number) { return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n); }

const statusBadge: Record<string, { label: string; className: string }> = {
  draft: { label: "Draft", className: "bg-slate-100 text-slate-600 border-slate-200" },
  final: { label: "Final", className: "bg-blue-50 text-blue-700 border-blue-200" },
  paid: { label: "Dibayar", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

function PayrollCard({ payroll }: { payroll: PayrollData }) {
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState(false);
  const [slip, setSlip] = useState("");
  const [slipLoading, setSlipLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  async function viewSlip() {
    if (!payroll.payslip_url) return;
    setSlipLoading(true);
    try { const d = await api<{ html: string }>(payroll.payslip_url); setSlip(d.html || ""); setModal(true); } catch {}
    finally { setSlipLoading(false); }
  }

  const [y, m] = payroll.period.split("-");
  const MONTHS = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
  const periodLabel = `${MONTHS[parseInt(m)-1]} ${y}`;

  const lines = [
    { l: "Gaji Pokok", v: payroll.base_salary, t: "in" },
    { l: "Tunjangan Tetap", v: payroll.fixed_allowance, t: "in" },
    { l: "Tunjangan Tidak Tetap", v: payroll.variable_allowance, t: "in" },
    { l: "Uang Lembur", v: payroll.overtime_pay, t: "in", h: payroll.overtime_hours },
    { l: "BPJS JHT (2%)", v: payroll.bpjs_jht, t: "out" },
    { l: "BPJS JP (1%)", v: payroll.bpjs_jp, t: "out" },
    { l: "BPJS Kesehatan (1%)", v: payroll.bpjs_kesehatan, t: "out" },
    { l: "PPh 21", v: payroll.pph21, t: "out" },
    { l: "Potongan / Denda", v: payroll.deductions, t: "out" },
  ];

  return (
    <>
    <Card className={cn("shadow-sm border-slate-200 transition-all duration-200", open && "ring-1 ring-slate-300 shadow-md")}>
      <button onClick={() => setOpen(!open)} className="w-full text-left">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center"><Receipt className="w-5 h-5 text-teal-400"/></div>
              <div><CardTitle className="text-base font-semibold text-slate-900">{periodLabel}</CardTitle><p className="text-xs text-slate-500 mt-0.5">Slip gaji periode {payroll.period}</p></div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right"><div className="text-lg font-bold text-slate-900">{formatRp(payroll.nett_salary)}</div><Badge className={cn("text-[10px] border",statusBadge[payroll.status]?.className)}>{statusBadge[payroll.status]?.label}</Badge></div>
              {open ? <ChevronDown className="w-5 h-5 text-slate-400"/> : <ChevronRight className="w-5 h-5 text-slate-400"/>}
            </div>
          </div>
        </CardHeader>
      </button>
      {open && (
        <CardContent className="pt-0 pb-6">
          <Separator className="mb-4"/>
          <div className="space-y-1.5">
            {lines.map((d,i) => (
              <div key={i} className="flex items-center justify-between text-sm py-1">
                <span className="text-slate-600">{d.l}{d.h && d.h > 0 ? <span className="text-xs text-slate-400 ml-1">({d.h} jam)</span> : null}</span>
                <span className={cn("font-medium", d.t === "in" ? "text-emerald-600" : "text-red-600")}>{d.t === "out" ? "− " : "+ "}{formatRp(d.v)}</span>
              </div>
            ))}
          </div>
          <Separator className="my-3"/>
          <div className="flex items-center justify-between py-2 rounded-xl bg-slate-50 px-4">
            <div><p className="text-sm font-medium text-slate-900">Gaji Bersih</p><p className="text-xs text-slate-500 mt-0.5">Take home pay</p></div>
            <div className="text-right"><div className="text-xl font-bold text-teal-600">{formatRp(payroll.nett_salary)}</div></div>
          </div>
          {payroll.payslip_url && (
            <Button onClick={viewSlip} variant="outline" className="w-full mt-4 h-11 rounded-xl border-slate-300 hover:bg-slate-50 text-slate-700">
              <Download className="w-4 h-4 mr-2"/>Download Slip PDF
            </Button>
          )}
        </CardContent>
      )}
    </Card>

    {modal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setModal(false)}/>
        <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <h3 className="font-semibold text-slate-900">Slip Gaji — {periodLabel}</h3>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={async () => {
                setPdfLoading(true);
                try {
                  const d = await api<{ pdf_base64: string }>(`${payroll.payslip_url}?format=pdf`);
                  const byteChars = atob(d.pdf_base64);
                  const bytes = new Uint8Array(byteChars.length);
                  for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
                  const blob = new Blob([bytes], { type: "application/pdf" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url; a.download = `slip-gaji-${payroll.period.replace("-", "_")}.pdf`;
                  a.click(); URL.revokeObjectURL(url);
                } catch {} finally { setPdfLoading(false); }
              }} className="h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs px-3">
                {pdfLoading ? <Loader2 className="w-3 h-3 mr-1 animate-spin"/> : <Download className="w-3 h-3 mr-1"/>}Simpan PDF
              </Button>
              <button onClick={() => setModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
          </div>
          <div className="overflow-auto max-h-[calc(90vh-65px)]">
            {slipLoading ? <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-slate-400"/></div> : <iframe srcDoc={slip} className="w-full min-h-[600px] border-0" title="Slip Gaji"/>}
          </div>
        </div>
      </div>
    )}
    </>
  );
}

export default function GajiPage() {
  const [payrolls, setPayrolls] = useState<PayrollData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [gajiTab, setGajiTab] = useState<"ringkasan" | "riwayat">("ringkasan");

  useEffect(() => {
    api<{ data: PayrollData[] }>("/api/payroll/mine?limit=12").then(d => setPayrolls(d.data||[])).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, []);

  const total = payrolls.reduce((s,p) => s + p.nett_salary, 0);
  const sorted = [...payrolls].sort((a,b) => b.period.localeCompare(a.period));
  const now = new Date();
  const currentPeriod = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
  const latest = sorted.find(p => p.period === currentPeriod) || null;
  const historyPayrolls = sorted.filter(p => p.period !== currentPeriod);
  const prev = historyPayrolls[0];
  const diff = latest && prev ? latest.nett_salary - prev.nett_salary : 0;
  const diffPct = latest && prev && prev.nett_salary > 0 ? ((diff / prev.nett_salary) * 100) : 0;
  const MONTHS = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];

  return (
    <div className="space-y-8">
      <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Slip Gaji</h1><p className="text-sm text-slate-500 mt-1">Lihat rincian gaji dan download slip PDF</p></div>

      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 w-fit">
        {[
          { key: "ringkasan" as const, label: "Ringkasan", icon: <BarChart3 className="w-4 h-4"/> },
          { key: "riwayat" as const, label: "Riwayat", icon: <List className="w-4 h-4"/> },
        ].map(t => (
          <button key={t.key} onClick={() => setGajiTab(t.key)}
            className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
              gajiTab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700")}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {gajiTab === "ringkasan" && (<>
      {latest ? (
        <PayrollCard payroll={latest} />
      ) : (
        <Card className="shadow-sm border-slate-200"><CardContent className="py-16 text-center"><div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4"><DollarSign className="w-8 h-8 text-slate-300"/></div><h3 className="text-lg font-semibold text-slate-900 mb-1">Belum ada slip gaji bulan ini</h3><p className="text-sm text-slate-500 max-w-sm mx-auto">Data penggajian akan muncul setelah Admin atau Finance menghitung gaji untuk bulan ini.</p></CardContent></Card>
      )}
      </>)}

      {gajiTab === "riwayat" && (<>
      {payrolls.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-slate-800 to-slate-700 p-6 text-white shadow-lg">
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center"><TrendingUp className="w-5 h-5 text-teal-400"/></div><div><p className="text-sm text-slate-400">Total Gaji Diterima</p><p className="text-2xl font-bold">{formatRp(total)}</p></div></div>
        </div>
      )}
      {latest && prev && (
        <div className={cn("rounded-xl border p-4", diff >= 0 ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200")}>
          <p className="text-xs text-slate-500 mb-1">Bulan Lalu vs Sekarang</p>
          <p className={cn("text-lg font-bold", diff >= 0 ? "text-emerald-600" : "text-red-600")}>
            {diff >= 0 ? "+" : ""}{formatRp(diff)}
          </p>
          <p className={cn("text-xs mt-0.5", diff >= 0 ? "text-emerald-500" : "text-red-500")}>
            {diff >= 0 ? "Naik" : "Turun"} {Math.abs(diffPct).toFixed(1)}% dari {MONTHS[parseInt(prev.period.split("-")[1])-1]} {prev.period.split("-")[0]}
          </p>
        </div>
      )}
      {loading ? <div className="flex items-center justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-slate-400"/></div>
      : error ? <Card className="shadow-sm border-red-200 bg-red-50"><CardContent className="py-8 text-center"><p className="text-red-600">{error}</p></CardContent></Card>
      : payrolls.length === 0 ? <Card className="shadow-sm border-slate-200"><CardContent className="py-16 text-center"><div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4"><DollarSign className="w-8 h-8 text-slate-300"/></div><h3 className="text-lg font-semibold text-slate-900 mb-1">Belum ada slip gaji</h3><p className="text-sm text-slate-500 max-w-sm mx-auto">Data penggajian akan muncul setelah Admin atau Finance menghitung gaji untuk periode ini.</p></CardContent></Card>
      : <div className="space-y-3">{historyPayrolls.map(p => <PayrollCard key={p.id} payroll={p}/>)}</div>}
      </>)}
    </div>
  );
}