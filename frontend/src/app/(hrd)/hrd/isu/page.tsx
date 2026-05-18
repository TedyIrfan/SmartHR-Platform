"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Bell, ChevronDown, ChevronRight, Trash2 } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

interface Issue { id: string; title: string; description: string; status: string; employee_id?: string; employee_name?: string | null; created_at: string; }

const statusBadge: Record<string, { label: string; className: string }> = {
  open: { label: "Terbuka", className: "text-red-600" },
  in_progress: { label: "Ditangani", className: "text-amber-600" },
  resolved: { label: "Selesai", className: "text-emerald-600" },
};

export default function IsuPage() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ title: "", description: "", employee_id: "" });
  const [openId, setOpenId] = useState<string | null>(null);
  const [employees, setEmployees] = useState<Array<{ id: string; full_name: string }>>([]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [r, e] = await Promise.all([
        fetch(`${API_URL}/api/issues`, { headers: { Authorization: `Bearer ${getToken()}` } }),
        fetch(`${API_URL}/api/employees?limit=100&status=active`, { headers: { Authorization: `Bearer ${getToken()}` } }),
      ]);
      const [d, ed] = await Promise.all([r.json(), e.json().catch(() => ({ data: [] }))]);
      setIssues(d.data || []);
      setEmployees(ed.data || []);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [r, e] = await Promise.all([
          fetch(`${API_URL}/api/issues`, { headers: { Authorization: `Bearer ${getToken()}` } }),
          fetch(`${API_URL}/api/employees?limit=100&status=active`, { headers: { Authorization: `Bearer ${getToken()}` } }),
        ]);
        const [d, ed] = await Promise.all([r.json(), e.json().catch(() => ({ data: [] }))]);
        setIssues(d.data || []);
        setEmployees(ed.data || []);
      } catch {} finally { setLoading(false); }
    })();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); if (!form.title) return;
    setSaving(true); setMsg("");
    try {
      const body = new FormData(); body.append("title", form.title); body.append("description", form.description);
      if (form.employee_id) body.append("employee_id", form.employee_id);
      await fetch(`${API_URL}/api/issues`, { method: "POST", body, headers: { Authorization: `Bearer ${getToken()}` } });
      setForm({ title: "", description: "", employee_id: "" }); setShowForm(false);
      setMsg("Isu berhasil dicatat"); setTimeout(() => setMsg(""), 3000);
      fetchAll();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  async function toggleStatus(i: Issue, status: string) {
    try { const body = new FormData(); body.append("status", status); await fetch(`${API_URL}/api/issues/${i.id}`, { method: "PUT", body, headers: { Authorization: `Bearer ${getToken()}` } }); fetchAll(); } catch {}
  }

  async function deleteItem(id: string) {
    try { await fetch(`${API_URL}/api/issues/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${getToken()}` } }); fetchAll(); } catch {}
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Isu & Kesejahteraan</h1><p className="text-sm text-slate-500 mt-1">Catat dan tangani masalah karyawan</p></div>
        <Button onClick={() => setShowForm(!showForm)} className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700"><Plus className="w-4 h-4 mr-2"/>{showForm ? "Tutup" : "Catat Isu"}</Button>
      </div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      {showForm && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Catat Isu Baru</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <Input placeholder="Judul isu" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="h-10 rounded-xl border-slate-300" required />
              <select value={form.employee_id} onChange={e => setForm(f => ({ ...f, employee_id: e.target.value }))} className="h-10 rounded-xl border border-slate-300 px-3 text-sm w-full">
                <option value="">Karyawan Terkait (opsional)</option>
                {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.full_name}</option>)}
              </select>
              <textarea placeholder="Deskripsi masalah / kronologi..." value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="w-full h-24 rounded-xl border border-slate-300 px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-slate-400" />
              <Button type="submit" disabled={saving} className="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700">{saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : "Simpan"}</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Daftar Isu ({issues.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
          : issues.length === 0 ? <div className="text-center py-12"><Bell className="w-12 h-12 text-slate-300 mx-auto mb-3"/><p className="font-medium text-slate-500">Tidak ada isu tercatat</p></div>
          : <div className="space-y-2">{issues.map(i => (
            <div key={i.id} className="rounded-xl border border-slate-100 overflow-hidden">
              <button onClick={() => setOpenId(openId === i.id ? null : i.id)} className="w-full flex items-center gap-3 p-4 text-left hover:bg-slate-50">
                <Bell className="w-5 h-5 text-red-400 flex-shrink-0"/>
                <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-slate-900">{i.title}{i.employee_name && <span className="text-xs font-normal text-slate-400 ml-2">— {i.employee_name}</span>}</p><p className="text-[10px] text-slate-400">{new Date(i.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</p></div>
                <Badge className={cn("text-[10px] border-0 bg-transparent", statusBadge[i.status]?.className)}>{statusBadge[i.status]?.label}</Badge>
                {openId === i.id ? <ChevronDown className="w-4 h-4 text-slate-400"/> : <ChevronRight className="w-4 h-4 text-slate-400"/>}
              </button>
              {openId === i.id && (
                <div className="px-4 pb-4 border-t border-slate-100 pt-3">
                  <p className="text-sm text-slate-600 whitespace-pre-wrap mb-3">{i.description || "Tidak ada deskripsi"}</p>
                  <div className="flex gap-2">
                    {i.status !== "in_progress" && <Button size="sm" variant="outline" onClick={() => toggleStatus(i, "in_progress")} className="h-8 text-xs rounded-lg border-amber-200 text-amber-600 hover:bg-amber-50">Tangani</Button>}
                    {i.status !== "resolved" && <Button size="sm" variant="outline" onClick={() => toggleStatus(i, "resolved")} className="h-8 text-xs rounded-lg border-emerald-200 text-emerald-600 hover:bg-emerald-50">Selesai</Button>}
                    <Button size="sm" variant="outline" onClick={() => deleteItem(i.id)} className="h-8 text-xs rounded-lg border-red-200 text-red-500 hover:bg-red-50"><Trash2 className="w-3 h-3 mr-1"/>Hapus</Button>
                  </div>
                </div>
              )}
            </div>
          ))}</div>}
        </CardContent>
      </Card>
    </div>
  );
}