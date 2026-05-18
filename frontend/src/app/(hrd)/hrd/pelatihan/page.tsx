"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Calendar, ChevronDown, ChevronRight, GraduationCap } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function post(ep: string, body: FormData) {
  const r = await fetch(`${API_URL}${ep}`, { method: "POST", body, headers: { Authorization: `Bearer ${getToken()}` } });
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

interface Training { id: string; title: string; description: string; trainer: string; date_start: string; date_end: string; status: string; created_at: string; }

const statusBadge: Record<string, { label: string; className: string }> = {
  planned: { label: "Direncanakan", className: "text-amber-600" },
  ongoing: { label: "Berlangsung", className: "text-blue-600" },
  completed: { label: "Selesai", className: "text-emerald-600" },
};

export default function PelatihanPage() {
  const [trainings, setTrainings] = useState<Training[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ title: "", description: "", trainer: "", date_start: "", date_end: "" });
  const [openId, setOpenId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/training`, { headers: { Authorization: `Bearer ${getToken()}` } });
      const data = await r.json();
      setTrainings(data.data || []);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const r = await fetch(`${API_URL}/api/training`, { headers: { Authorization: `Bearer ${getToken()}` } });
        const data = await r.json();
        setTrainings(data.data || []);
      } catch {} finally { setLoading(false); }
    })();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); if (!form.title) return;
    setSaving(true); setMsg("");
    try {
      const body = new FormData();
      Object.entries(form).forEach(([k, v]) => body.append(k, v));
      await post("/api/training", body);
      setForm({ title: "", description: "", trainer: "", date_start: "", date_end: "" }); setShowForm(false);
      setMsg("Program berhasil dibuat"); setTimeout(() => setMsg(""), 3000);
      fetchAll();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  async function toggleStatus(t: Training, status: string) {
    try {
      const body = new FormData(); body.append("status", status);
      await fetch(`${API_URL}/api/training/${t.id}`, { method: "PUT", body, headers: { Authorization: `Bearer ${getToken()}` } });
      fetchAll();
    } catch {}
  }

  async function deleteItem(id: string) {
    try { await fetch(`${API_URL}/api/training/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${getToken()}` } }); fetchAll(); } catch {}
  }

  function fmtDate(d: string) { return d ? new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "—"; }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Pelatihan</h1><p className="text-sm text-slate-500 mt-1">Program training & pengembangan karyawan</p></div>
        <Button onClick={() => setShowForm(!showForm)} className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700"><Plus className="w-4 h-4 mr-2"/>{showForm ? "Tutup" : "Tambah Program"}</Button>
      </div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      {showForm && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Program Baru</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <Input placeholder="Judul program" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="h-10 rounded-xl border-slate-300" required />
              <div className="grid grid-cols-3 gap-3">
                <Input placeholder="Trainer / pemateri" value={form.trainer} onChange={e => setForm(f => ({ ...f, trainer: e.target.value }))} className="h-10 rounded-xl border-slate-300" />
                <Input type="date" value={form.date_start} onChange={e => setForm(f => ({ ...f, date_start: e.target.value }))} className="h-10 rounded-xl border-slate-300" />
                <Input type="date" value={form.date_end} onChange={e => setForm(f => ({ ...f, date_end: e.target.value }))} className="h-10 rounded-xl border-slate-300" />
              </div>
              <textarea placeholder="Deskripsi program" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="w-full h-20 rounded-xl border border-slate-300 px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-slate-400" />
              <Button type="submit" disabled={saving} className="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700">{saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : "Simpan"}</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Daftar Program ({trainings.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
          : trainings.length === 0 ? <div className="text-center py-12"><GraduationCap className="w-12 h-12 text-slate-300 mx-auto mb-3"/><p className="font-medium text-slate-500">Belum ada program</p></div>
          : <div className="space-y-2">
            {trainings.map(t => (
              <div key={t.id} className="rounded-xl border border-slate-100 overflow-hidden">
                <button onClick={() => setOpenId(openId === t.id ? null : t.id)} className="w-full flex items-center gap-3 p-4 text-left hover:bg-slate-50">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                    <div className="flex items-center gap-3 text-[10px] text-slate-400 mt-0.5">
                      {t.trainer && <span>{t.trainer}</span>}
                      {t.date_start && <span className="flex items-center gap-1"><Calendar className="w-3 h-3"/>{fmtDate(t.date_start)} — {fmtDate(t.date_end)}</span>}
                    </div>
                  </div>
                  <Badge className={cn("text-[10px] border-0 bg-transparent", statusBadge[t.status]?.className)}>{statusBadge[t.status]?.label}</Badge>
                  {openId === t.id ? <ChevronDown className="w-4 h-4 text-slate-400"/> : <ChevronRight className="w-4 h-4 text-slate-400"/>}
                </button>
                {openId === t.id && (
                  <div className="px-4 pb-4 border-t border-slate-100 pt-3">
                    {t.description && <p className="text-sm text-slate-600 whitespace-pre-wrap mb-3">{t.description}</p>}
                    <p className="text-[10px] text-slate-400 mb-3">Dibuat {new Date(t.created_at).toLocaleDateString("id-ID")}</p>
                    <div className="flex gap-2">
                      {t.status === "planned" && <Button size="sm" variant="outline" onClick={() => toggleStatus(t, "ongoing")} className="h-8 text-xs rounded-lg">Mulai</Button>}
                      {t.status === "ongoing" && <Button size="sm" variant="outline" onClick={() => toggleStatus(t, "completed")} className="h-8 text-xs rounded-lg">Selesai</Button>}
                      <Button size="sm" variant="outline" onClick={() => deleteItem(t.id)} className="h-8 text-xs rounded-lg border-red-200 text-red-500 hover:bg-red-50">Hapus</Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>}
        </CardContent>
      </Card>
    </div>
  );
}