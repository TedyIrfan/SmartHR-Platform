"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Plus } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

function formatRp(n: number): string { return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n); }

interface BudgetSummary {
  id: string; department: string; period: string;
  budget: number; spent: number; remaining: number;
  percentage: number; status: string; notes: string;
}

interface PeriodDef {
  label: string;
  months: string[];
}

const DEPARTMENTS = ["IT", "Finance", "Human Resources", "Management", "Marketing", "Operations"];

interface Props {
  period: PeriodDef;
  periodIdx: number;
  onPeriodChange: (idx: number) => void;
  periods: PeriodDef[];
}

export default function BudgetList({ period, periodIdx, onPeriodChange, periods }: Props) {
  // Aggregate per department across all months in the period
  const [deptData, setDeptData] = useState<Record<string, { budget: number; spent: number; ids: string[] }>>({});
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [amountDisplay, setAmountDisplay] = useState("");
  const [form, setForm] = useState({ department: "IT", budget: "", notes: "" });

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const results = await Promise.all(
        period.months.map(m => api<{ data: BudgetSummary[] }>(`/api/finance/budgets/summary?period=${m}`))
      );
      const agg: Record<string, { budget: number; spent: number; ids: string[] }> = {};
      for (const res of results) {
        for (const b of res.data) {
          if (!agg[b.department]) agg[b.department] = { budget: 0, spent: 0, ids: [] };
          agg[b.department].budget += b.budget;
          agg[b.department].spent += b.spent;
          agg[b.department].ids.push(b.id);
        }
      }
      setDeptData(agg);
    } catch { } finally { setLoading(false); }
  }, [period]);

  useEffect(() => { (async () => { await fetchItems(); })(); }, [fetchItems]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.budget) return;
    setSaving(true); setMsg("");
    try {
      // Save for all months in the period
      await Promise.all(
        period.months.map(m => api("/api/finance/budgets", {
          method: "POST",
          body: JSON.stringify({ ...form, period: m, budget: parseFloat(form.budget) }),
        }))
      );
      setForm({ department: "IT", budget: "", notes: "" });
      setAmountDisplay(""); setShowForm(false);
      setMsg("Anggaran disimpan"); setTimeout(() => setMsg(""), 3000);
      fetchItems();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  const depts = Object.entries(deptData);
  const totalBudget = depts.reduce((s, [, v]) => s + v.budget, 0);
  const totalSpent = depts.reduce((s, [, v]) => s + v.spent, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Anggaran</h1>
          <p className="text-sm text-slate-500 mt-1">Kelola alokasi anggaran per departemen</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)} className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700">
          <Plus className="w-4 h-4 mr-2" />{showForm ? "Tutup" : "Set Anggaran"}
        </Button>
      </div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("disimpan") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      {/* Period selector */}
      <div className="flex gap-2">
        {periods.map((p, i) => (
          <button key={i} onClick={() => onPeriodChange(i)}
            className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-colors border",
              i === periodIdx ? "bg-slate-800 text-white border-slate-800" : "bg-white text-slate-600 border-slate-200 hover:border-slate-400")}>
            {p.label}
          </button>
        ))}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500 mb-1">Total Anggaran</div>
          <div className="text-lg font-bold text-slate-900">{formatRp(totalBudget)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500 mb-1">Total Terpakai</div>
          <div className="text-lg font-bold text-slate-900">{formatRp(totalSpent)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500 mb-1">Sisa Anggaran</div>
          <div className={cn("text-lg font-bold", totalBudget - totalSpent < 0 ? "text-red-600" : "text-slate-900")}>{formatRp(totalBudget - totalSpent)}</div>
        </div>
      </div>

      {showForm && (
        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-4">
            <form onSubmit={handleSave} className="flex gap-2 flex-wrap items-end">
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Departemen</label>
                <select value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))}
                  className="h-9 rounded-lg border border-slate-300 px-3 text-sm">
                  {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Nominal per Bulan (Rp)</label>
                <Input type="text" value={amountDisplay} onChange={e => {
                  const raw = e.target.value.replace(/\D/g, "");
                  setForm(f => ({ ...f, budget: raw }));
                  setAmountDisplay(raw ? parseInt(raw).toLocaleString("id-ID") : "");
                }} placeholder="0" className="h-9 w-40 rounded-lg border-slate-300 text-sm" required />
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Catatan</label>
                <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  placeholder="Opsional" className="h-9 w-40 rounded-lg border-slate-300 text-sm" />
              </div>
              <Button type="submit" disabled={saving} className="h-9 rounded-lg bg-slate-800 text-sm mt-5">
                {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : "Simpan"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-sm border-slate-200">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400" /></div>
          ) : depts.length === 0 ? (
            <div className="text-center py-12">
              <p className="font-medium text-slate-500">Belum ada anggaran untuk periode ini</p>
              <p className="text-sm text-slate-400 mt-1">Klik &quot;Set Anggaran&quot; untuk menambahkan</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {depts.map(([dept, v]) => {
                const pct = v.budget > 0 ? Math.round((v.spent / v.budget) * 100 * 10) / 10 : 0;
                const remaining = v.budget - v.spent;
                return (
                  <div key={dept} className="p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <p className="text-sm font-semibold text-slate-900">{dept}</p>
                      {remaining < 0 && <span className="text-[11px] text-red-500">Melebihi anggaran</span>}
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-2">
                      <div className={cn("h-full rounded-full transition-all", pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-400" : "bg-emerald-500")}
                        style={{ width: `${Math.min(pct, 100)}%` }} />
                    </div>
                    <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                      <span>Anggaran: <span className="font-medium text-slate-900">{formatRp(v.budget)}</span></span>
                      <span>Terpakai: <span className="font-medium text-slate-900">{formatRp(v.spent)}</span></span>
                      <span>Sisa: <span className={cn("font-medium", remaining < 0 ? "text-red-600" : "text-slate-900")}>{formatRp(remaining)}</span></span>
                      <span className={cn("font-medium", pct >= 100 ? "text-red-500" : pct >= 80 ? "text-amber-500" : "text-slate-500")}>{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
