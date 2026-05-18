"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Trash2, Briefcase, MapPin, ChevronDown, ChevronRight } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function post(ep: string, body: FormData) {
  const r = await fetch(`${API_URL}${ep}`, { method: "POST", body, headers: { Authorization: `Bearer ${getToken()}` } });
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

interface Job { id: string; title: string; department: string; description: string; requirements: string; status: string; created_at: string; }

export default function RekrutmenPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ title: "", department: "", description: "", requirements: "" });
  const [openId, setOpenId] = useState<string | null>(null);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/jobs`, { headers: { Authorization: `Bearer ${getToken()}` } });
      const data = await r.json();
      setJobs(data.data || []);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const r = await fetch(`${API_URL}/api/jobs`, { headers: { Authorization: `Bearer ${getToken()}` } });
        const data = await r.json();
        setJobs(data.data || []);
      } catch {} finally { setLoading(false); }
    })();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); if (!form.title || !form.department || !form.description) return;
    setSaving(true); setMsg("");
    try {
      const body = new FormData();
      body.append("title", form.title); body.append("department", form.department);
      body.append("description", form.description); body.append("requirements", form.requirements);
      await post("/api/jobs", body);
      setForm({ title: "", department: "", description: "", requirements: "" }); setShowForm(false);
      setMsg("Lowongan berhasil dibuat"); setTimeout(() => setMsg(""), 3000);
      fetchJobs();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  async function toggleStatus(job: Job) {
    try {
      const body = new FormData();
      body.append("status", job.status === "open" ? "closed" : "open");
      await fetch(`${API_URL}/api/jobs/${job.id}`, { method: "PUT", body, headers: { Authorization: `Bearer ${getToken()}` } });
      fetchJobs();
    } catch {}
  }

  async function deleteJob(id: string) {
    try {
      await fetch(`${API_URL}/api/jobs/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${getToken()}` } });
      fetchJobs();
    } catch {}
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Rekrutmen</h1><p className="text-sm text-slate-500 mt-1">Kelola lowongan pekerjaan</p></div>
        <Button onClick={() => setShowForm(!showForm)} className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700"><Plus className="w-4 h-4 mr-2"/>{showForm ? "Tutup" : "Buat Lowongan"}</Button>
      </div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      {showForm && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Buat Lowongan Baru</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Input placeholder="Judul posisi" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="h-10 rounded-xl border-slate-300" required />
                <Input placeholder="Departemen" value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} className="h-10 rounded-xl border-slate-300" required />
              </div>
              <textarea placeholder="Deskripsi pekerjaan" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="w-full h-24 rounded-xl border border-slate-300 px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-slate-400" required />
              <Input placeholder="Persyaratan (opsional)" value={form.requirements} onChange={e => setForm(f => ({ ...f, requirements: e.target.value }))} className="h-10 rounded-xl border-slate-300" />
              <Button type="submit" disabled={saving} className="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700">{saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : "Buat Lowongan"}</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Daftar Lowongan ({jobs.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
          : jobs.length === 0 ? <div className="text-center py-12"><Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-3"/><p className="font-medium text-slate-500">Belum ada lowongan</p></div>
          : <div className="space-y-2">
            {jobs.map(j => (
              <div key={j.id} className="rounded-xl border border-slate-100 overflow-hidden">
                <button onClick={() => setOpenId(openId === j.id ? null : j.id)} className="w-full flex items-center gap-3 p-4 text-left hover:bg-slate-50">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center"><Briefcase className="w-5 h-5 text-teal-400"/></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{j.title}</p>
                    <p className="text-xs text-slate-400 flex items-center gap-1"><MapPin className="w-3 h-3"/>{j.department}</p>
                  </div>
                  <Badge className={cn("text-[10px] border", j.status === "open" ? "bg-emerald-50 text-emerald-600 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-200")}>{j.status === "open" ? "Buka" : "Tutup"}</Badge>
                  {openId === j.id ? <ChevronDown className="w-4 h-4 text-slate-400"/> : <ChevronRight className="w-4 h-4 text-slate-400"/>}
                </button>
                {openId === j.id && (
                  <div className="px-4 pb-4 border-t border-slate-100 pt-3">
                    <p className="text-sm text-slate-600 whitespace-pre-wrap mb-2">{j.description}</p>
                    {j.requirements && <div className="mb-3"><p className="text-xs font-medium text-slate-500 mb-1">Persyaratan:</p><p className="text-sm text-slate-600 whitespace-pre-wrap">{j.requirements}</p></div>}
                    <p className="text-[10px] text-slate-400 mb-3">Dibuat {new Date(j.created_at).toLocaleDateString("id-ID")}</p>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => toggleStatus(j)} className="h-8 text-xs rounded-lg">{j.status === "open" ? "Tutup" : "Buka"} Lowongan</Button>
                      <Button size="sm" variant="outline" onClick={() => deleteJob(j.id)} className="h-8 text-xs rounded-lg border-red-200 text-red-500 hover:bg-red-50"><Trash2 className="w-3 h-3 mr-1"/>Hapus</Button>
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