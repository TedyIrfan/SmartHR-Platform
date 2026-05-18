"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Plus, Trash2, Star } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

interface Review { id: string; employee_id: string; employee_name: string; department?: string; rating: number; notes: string; recommendation: string; created_at: string; }
interface Emp { id: string; full_name: string; department: string; }

const recBadge: Record<string, { label: string }> = {
  promote: { label: "Promosi" },
  demote: { label: "Pembinaan" },
};

const promoStatusLabel: Record<string, { label: string; color: string }> = {
  pending_admin: { label: "Menunggu Admin", color: "text-amber-600" },
  pending_finance: { label: "Di Finance", color: "text-purple-600" },
  approved: { label: "Selesai", color: "text-emerald-600" },
  rejected: { label: "Ditolak", color: "text-red-600" },
  adjusted: { label: "Disesuaikan", color: "text-emerald-600" },
  deferred: { label: "Ditunda", color: "text-slate-500" },
};

export default function PenilaianPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [employees, setEmployees] = useState<Emp[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [empSearch, setEmpSearch] = useState("");
  const [form, setForm] = useState({ employee_id: "", notes: "", recommendation: "maintain" });
  const [promoMap, setPromoMap] = useState<Record<string, string>>({});

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rev, emp, promo] = await Promise.all([
        fetch(`${API_URL}/api/performance`, { headers: { Authorization: `Bearer ${getToken()}` } }).then(r => r.json()),
        fetch(`${API_URL}/api/employees?limit=50&status=active`, { headers: { Authorization: `Bearer ${getToken()}` } }).then(r => r.json()),
        fetch(`${API_URL}/api/promotion-requests?limit=100`, { headers: { Authorization: `Bearer ${getToken()}` } }).then(r => r.json()),
      ]);
      setReviews(rev.data || []);
      setEmployees(emp.data || []);
      const m: Record<string, string> = {};
      (promo.data || []).forEach((pr: { performance_review_id: string; status: string }) => { m[pr.performance_review_id] = pr.status; });
      setPromoMap(m);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { (async () => { await fetchAll(); })(); }, [fetchAll]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); if (!form.employee_id) return;
    setSaving(true); setMsg("");
    try {
      const body = new FormData();
      body.append("employee_id", form.employee_id);
      body.append("notes", form.notes);
      body.append("recommendation", form.recommendation);
      await fetch(`${API_URL}/api/performance`, { method: "POST", body, headers: { Authorization: `Bearer ${getToken()}` } });
      setForm({ employee_id: "", notes: "", recommendation: "maintain" }); setShowForm(false);
      setMsg("Penilaian berhasil disimpan"); setTimeout(() => setMsg(""), 3000);
      fetchAll();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  async function deleteItem(id: string) {
    try { await fetch(`${API_URL}/api/performance/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${getToken()}` } }); fetchAll(); } catch {}
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Penilaian Kinerja</h1><p className="text-sm text-slate-500 mt-1">Review performa & rekomendasi kenaikan jabatan</p></div>
        <Button onClick={() => setShowForm(!showForm)} className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700"><Plus className="w-4 h-4 mr-2"/>{showForm ? "Tutup" : "Beri Penilaian"}</Button>
      </div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      {showForm && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Penilaian Baru</CardTitle></CardHeader>
          <CardContent>
              <form onSubmit={handleSubmit} className="flex gap-3 items-start">
              <div className="w-48 flex-shrink-0 relative pt-1">
                <Input placeholder="Cari nama..." value={empSearch} onChange={e => { setEmpSearch(e.target.value); setForm(f => ({ ...f, employee_id: "" })); }} className="h-10 rounded-xl border-slate-300 text-sm" />
                {empSearch && !form.employee_id && (
                  <div className="absolute z-10 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                    {employees.filter(e => e.full_name.toLowerCase().includes(empSearch.toLowerCase())).map(e => (
                      <button key={e.id} type="button" onClick={() => { setForm(f => ({ ...f, employee_id: e.id })); setEmpSearch(e.full_name); }} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50">
                        {e.full_name} <span className="text-xs text-slate-400">{e.department}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex-1">
                <textarea placeholder="Catatan penilaian..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="w-full h-20 rounded-xl border border-slate-300 bg-transparent px-4 py-3 text-sm resize-none" />
              </div>
              <div className="flex flex-col gap-1 flex-shrink-0">
                {(["promote","demote"] as const).map(r => (
                  <button key={r} type="button" onClick={() => setForm(f => ({ ...f, recommendation: r }))} className={cn("h-9 px-4 rounded-lg text-xs font-medium transition-colors w-full", form.recommendation === r ? r === "promote" ? "bg-blue-50 text-blue-600 font-semibold" : "bg-red-50 text-red-600 font-semibold" : "border border-slate-200 text-slate-500 hover:bg-slate-50")}>
                    {recBadge[r].label}
                  </button>
                ))}
                <Button type="submit" disabled={saving} size="sm" className="h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs w-full">{saving ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : null}Simpan</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Riwayat Penilaian ({reviews.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
          : reviews.length === 0 ? <div className="text-center py-12"><Star className="w-12 h-12 text-slate-300 mx-auto mb-3"/><p className="font-medium text-slate-500">Belum ada penilaian</p></div>
          : <div className="space-y-2">
            {reviews.map(r => (
              <div key={r.id} className="flex items-start gap-3 p-4 rounded-xl border border-slate-100 hover:bg-slate-50 group">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">{r.employee_name}</p>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border-0 bg-transparent">{recBadge[r.recommendation]?.label}</span>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400">{new Date(r.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</p>
                      {promoMap[r.id] && (
                        <span className={cn("text-[10px] font-medium px-2 py-0.5 rounded-full border-0 bg-transparent", promoStatusLabel[promoMap[r.id]]?.color)}>
                          {promoStatusLabel[promoMap[r.id]]?.label || promoMap[r.id]}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{r.notes || "—"}</p>
                </div>
                <button onClick={() => deleteItem(r.id)} className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all"><Trash2 className="w-3.5 h-3.5"/></button>
              </div>
            ))}
          </div>}
        </CardContent>
      </Card>

    </div>
  );
}
