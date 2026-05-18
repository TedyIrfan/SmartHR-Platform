"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, Clock, FileText, Upload, Image as ImageIcon } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}` } });
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

interface Report {
  id: string; content: string; attachment: string; created_at: string; employee_name: string;
}

export default function KinerjaPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      try { const d = await api<{ data: Report[] }>("/api/work-reports?limit=20"); setReports(d.data || []); } catch {}
      finally { setLoading(false); }
    })();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setSaving(true); setError(""); setMsg("");
    try {
      const body = new FormData();
      body.append("content", content);
      if (file) body.append("file", file);
      await api("/api/work-reports", { method: "POST", body, headers: {} });
      setContent(""); setFile(null); setShowForm(false);
      setMsg("Laporan berhasil dikirim"); setTimeout(() => setMsg(""), 3000);
      api<{ data: Report[] }>("/api/work-reports?limit=20").then(d => setReports(d.data || [])).catch(() => {});
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Kinerja</h1>
          <p className="text-sm text-slate-500 mt-1">Laporan pekerjaan harian / mingguan</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)} className="h-10 rounded-xl bg-teal-500 hover:bg-teal-600">
          <Plus className="w-4 h-4 mr-2" />{showForm ? "Tutup" : "Tulis Laporan"}
        </Button>
      </div>

      {msg && <div className="bg-emerald-50 text-emerald-700 text-sm rounded-xl px-4 py-3 border border-emerald-200">{msg}</div>}
      {error && <div className="bg-red-50 text-red-700 text-sm rounded-xl px-4 py-3 border border-red-200">{error}</div>}

      {showForm && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Tulis Laporan</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Isi Laporan</label>
                <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Tulis apa yang sudah Anda kerjakan hari ini / minggu ini..." className="w-full h-32 rounded-xl border border-slate-300 px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-slate-400" required />
              </div>
              <div className="flex items-end gap-3">
                <label className={cn("flex-1 flex items-center gap-2 h-10 rounded-xl border-2 border-dashed px-4 cursor-pointer transition-colors", file ? "border-emerald-300 bg-emerald-50" : "border-slate-300 hover:border-teal-400 bg-slate-50")}>
                  {file ? <ImageIcon className="w-4 h-4 text-emerald-500" aria-hidden="true" /> : <Upload className="w-4 h-4 text-slate-400" />}
                  <span className="text-sm text-slate-500 truncate">{file ? file.name : "Lampiran foto / file (opsional)"}</span>
                  <input type="file" accept=".jpg,.jpeg,.png,.pdf" className="hidden" onChange={e => setFile(e.target.files?.[0] || null)} />
                </label>
                <Button type="submit" disabled={saving} className="h-10 rounded-xl bg-teal-500 hover:bg-teal-600 flex-shrink-0">
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Kirim Laporan
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Riwayat Laporan ({reports.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400" /></div>
          ) : reports.length === 0 ? (
             <div className="text-center py-12"><FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" /><p className="font-medium text-slate-500">Belum ada laporan</p><p className="text-xs text-slate-400 mt-1">Klik &quot;Tulis Laporan&quot; untuk mulai</p></div>
          ) : (
            <div className="space-y-3">
              {reports.map(r => (
                <div key={r.id} className="rounded-xl border border-slate-100 p-4 hover:bg-slate-50">
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{r.content}</p>
                  <div className="flex items-center gap-3 mt-3">
                    <span className="text-[10px] text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(r.created_at).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                    {r.attachment && <a href={`${API_URL}${r.attachment}`} target="_blank" className="text-[10px] text-teal-600 hover:text-teal-700 font-medium flex items-center gap-1"><ImageIcon className="w-3 h-3" aria-hidden="true" />Lampiran</a>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}