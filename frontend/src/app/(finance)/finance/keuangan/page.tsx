"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Trash2 } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

interface Transaction {
  id: string; type: string; category: string; amount: number; description: string; transaction_date: string;
}

function formatRp(n: number): string { return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n); }

export default function KeuanganPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({ total_income: 0, total_expense: 0, total_payroll: 0, balance: 0 });
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ type: "income", category: "", amount: "", description: "", date: new Date().toISOString().slice(0, 10) });
  const [amountDisplay, setAmountDisplay] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const month = new Date().toISOString().slice(0, 7);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tx, sum] = await Promise.all([
        api<{ data: Transaction[] }>(`/api/finance/transactions?limit=50`).catch(() => ({ data: [] })),
        api<{ total_income: number; total_expense: number; total_payroll: number; balance: number }>(`/api/finance/summary?month=${month}`).catch(() => ({ total_income: 0, total_expense: 0, total_payroll: 0, balance: 0 })),
      ]);
      setTransactions(tx.data || []);
      setSummary(sum);
    } catch { } finally { setLoading(false); }
  }, [month]);

  useEffect(() => { (async () => { await fetchAll(); })(); }, [fetchAll]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.category || !form.amount) return;
    setSaving(true); setMsg("");
    try {
      await api("/api/finance/transactions", {
        method: "POST",
        body: JSON.stringify({ type: form.type, category: form.category, amount: parseFloat(form.amount), description: form.description, transaction_date: form.date }),
      });
      setForm({ type: "income", category: "", amount: "", description: "", date: new Date().toISOString().slice(0, 10) });
      setAmountDisplay("");
      setShowForm(false); setMsg("Transaksi berhasil disimpan"); setTimeout(() => setMsg(""), 3000);
      fetchAll();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  async function handleDelete(id: string) {
    try { await api(`/api/finance/transactions/${id}`, { method: "DELETE" }); fetchAll(); } catch { }
  }

  async function handleExport() {
    try {
      const data = await api<{ file_base64: string; filename: string }>(`/api/finance/export?month=${month}`);
      const link = document.createElement("a");
      link.href = `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${data.file_base64}`;
      link.download = data.filename;
      link.click();
      setMsg("Export berhasil"); setTimeout(() => setMsg(""), 3000);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal export"); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Keuangan</h1>
          <p className="text-sm text-slate-500 mt-1">Pemasukan, pengeluaran, dan laporan</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleExport} variant="outline" className="h-10 rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 hover:scale-105 active:scale-95 transition-all duration-150">
            Export Excel
          </Button>
          <Button onClick={() => setShowForm(!showForm)} className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700 hover:scale-105 active:scale-95 transition-all duration-150">
            {showForm ? "Tutup" : "Tambah"}
          </Button>
        </div>
      </div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      {/* Summary */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Pemasukan", value: formatRp(summary.total_income) },
          { label: "Pengeluaran", value: formatRp(summary.total_expense) },
          { label: "Gaji", value: formatRp(summary.total_payroll) },
          { label: "Saldo", value: formatRp(summary.balance) },
        ].map((s, i) => (
          <div key={i} className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm">
            <div className="text-xs text-slate-500 mb-1">{s.label}</div>
            <div className="text-sm font-bold text-slate-900">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Add form */}
      {showForm && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Transaksi Baru</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="flex gap-3 flex-wrap">
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Tipe</label>
                  <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))} className="h-9 rounded-lg border border-slate-300 px-3 text-sm">
                    <option value="income">Pemasukan</option>
                    <option value="expense">Pengeluaran</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Kategori</label>
                  <Input placeholder="Kategori" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))} className="h-9 rounded-lg border-slate-300 w-40" required />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Jumlah (Rp)</label>
                  <Input
                    type="text"
                    placeholder="0"
                    value={amountDisplay}
                    onChange={e => {
                      const raw = e.target.value.replace(/\D/g, "");
                      setForm(p => ({ ...p, amount: raw }));
                      setAmountDisplay(raw ? parseInt(raw).toLocaleString("id-ID") : "");
                    }}
                    className="h-9 rounded-lg border-slate-300 w-44"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Tanggal</label>
                  <Input type="date" value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} className="h-9 rounded-lg border-slate-300 w-40" />
                </div>
              </div>
              <div className="flex gap-3 items-end">
                <div className="flex-1">
                  <label className="text-xs text-slate-500 mb-1 block">Keterangan</label>
                  <Input value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Opsional" className="h-9 rounded-lg border-slate-300" />
                </div>
                <Button type="submit" disabled={saving} className="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm">
                  {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : "Simpan"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* List */}
      <Card className="shadow-sm border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                {["Tanggal", "Tipe", "Kategori", "Jumlah", "Keterangan", ""].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-medium text-slate-500 text-xs uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-16 text-center"><Loader2 className="w-5 h-5 animate-spin text-slate-400 mx-auto" /><p className="text-sm text-slate-400 mt-2">Memuat...</p></td></tr>
              ) : transactions.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-16 text-center text-slate-500">Belum ada transaksi</td></tr>
              ) : transactions.map(t => (
                <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 text-slate-600 text-xs">{t.transaction_date}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs text-slate-600">{t.type === "income" ? "Masuk" : "Keluar"}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{t.category}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{formatRp(t.amount)}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs max-w-[200px] truncate">{t.description}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => handleDelete(t.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
