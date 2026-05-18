"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, FileText, Umbrella, Heart, Baby, ClipboardCheck, Stethoscope, AlarmClock, Upload, Image as ImageIcon, Receipt, ShoppingCart, List } from "lucide-react";
import PurchaseSection from "./purchase-section";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}` } });
  if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

interface Leave {
  id: string; type: string; type_label: string; start_date: string; end_date: string | null;
  reason: string; amount: number; attachment: string; status: string; notes: string | null; created_at: string; employee_name: string;
}

const LEAVE_TYPES = [
  { value: "cuti_tahunan", label: "Cuti Tahunan", icon: <Umbrella className="w-5 h-5" />, desc: "Cuti tahunan reguler", color: "text-sky-500 bg-sky-50" },
  { value: "cuti_menikah", label: "Cuti Menikah", icon: <Heart className="w-5 h-5" />, desc: "Cuti pernikahan", color: "text-pink-500 bg-pink-50" },
  { value: "cuti_melahirkan", label: "Cuti Melahirkan", icon: <Baby className="w-5 h-5" />, desc: "Cuti melahirkan", color: "text-rose-500 bg-rose-50" },
  { value: "izin", label: "Izin", icon: <ClipboardCheck className="w-5 h-5" />, desc: "Izin tidak masuk", color: "text-amber-500 bg-amber-50" },
  { value: "sakit", label: "Sakit", icon: <Stethoscope className="w-5 h-5" />, desc: "Keterangan sakit", color: "text-red-500 bg-red-50" },
  { value: "lembur", label: "Lembur", icon: <AlarmClock className="w-5 h-5" />, desc: "Pengajuan overtime", color: "text-indigo-500 bg-indigo-50" },
  { value: "reimbursement", label: "Reimbursement", icon: <Receipt className="w-5 h-5" />, desc: "Klaim dana operasional", color: "text-orange-500 bg-orange-50" },
];

const statusBadge: Record<string, { label: string; className: string }> = {
  pending: { label: "Menunggu", className: "text-amber-700" },
  approved: { label: "Disetujui", className: "text-emerald-700" },
  rejected: { label: "Ditolak", className: "text-red-700" },
};

export default function PengajuanPage() {
  const [reqTab, setReqTab] = useState<"leave" | "semua" | "purchase">("semua");
  const [semuaLoading, setSemuaLoading] = useState(false);
  const [semuaItems, setSemuaItems] = useState<Array<{ id: string; type: string; label: string; date: string; status: string; detail: string; amount?: number; icon: React.ReactNode; color: string }>>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ type: "cuti_tahunan", start: "", end: "", reason: "", amount: "" });
  const [file, setFile] = useState<File | null>(null);
  const [quota, setQuota] = useState({ total: 12, used: 0, remaining: 12, pending: 0, recent: [] as Array<{ id: string; type: string; start_date: string; end_date: string | null; status: string; created_at: string }> });

  const fetchLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ data: Leave[] }>("/api/leaves?limit=20");
      setLeaves(data.data || []);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await api<{ data: Leave[] }>("/api/leaves?limit=20");
        setLeaves(data.data || []);
      } catch {} finally { setLoading(false); }
      try {
        const data = await api<{ total_cuti: number; used_cuti: number; remaining_cuti: number; pending_count: number; recent: Array<{ id: string; type: string; start_date: string; end_date: string | null; status: string; created_at: string }> }>("/api/leaves/quota");
        setQuota({ total: data.total_cuti, used: data.used_cuti, remaining: data.remaining_cuti, pending: data.pending_count, recent: data.recent || [] });
      } catch {}
    })();
  }, []);



  useEffect(() => {
    (async () => {
      if (reqTab !== "semua") return;
      setSemuaLoading(true);
      try {
        const [leavesData, purchasesData] = await Promise.all([
          api<{ data: Leave[] }>("/api/leaves?limit=30"),
          api<{ data: Array<{ id: string; title: string; amount: number; description: string; status: string; category_label: string; urgency: string; created_at: string; finance_notes: string }> }>("/api/purchases?limit=30"),
        ]);
        const combined: Array<{ id: string; type: string; label: string; date: string; status: string; detail: string; amount?: number; icon: React.ReactNode; color: string }> = [];
        (leavesData.data || []).forEach(l => {
          const t = LEAVE_TYPES.find(tt => tt.value === l.type);
          combined.push({
            id: l.id, type: "leave", label: l.type_label || l.type, date: l.start_date,
            status: l.status, detail: l.reason, amount: l.amount,
            icon: t?.icon || <FileText className="w-4 h-4"/>, color: t?.color || "text-slate-500 bg-slate-50",
          });
        });
        (purchasesData.data || []).forEach(p => {
          combined.push({
            id: p.id, type: "purchase", label: p.title, date: p.created_at.slice(0,10),
            status: p.status, detail: p.description, amount: p.amount,
            icon: <ShoppingCart className="w-4 h-4"/>, color: "text-violet-500 bg-violet-50",
          });
        });
        combined.sort((a,b) => b.date.localeCompare(a.date));
        setSemuaItems(combined);
      } catch {} finally { setSemuaLoading(false); }
    })();
  }, [reqTab]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.start || !form.reason) return;
    setSaving(true); setError(""); setMsg("");
    try {
      const body = new FormData();
      body.append("type", form.type);
      body.append("start_date", form.start);
      if (form.end) body.append("end_date", form.end);
      body.append("reason", form.reason);
      if (form.type === "reimbursement" && form.amount) body.append("amount", form.amount);
      if (file) body.append("file", file);
      await api("/api/leaves", { method: "POST", body, headers: {} });
      setForm({ type: "cuti_tahunan", start: "", end: "", reason: "", amount: "" });
      setFile(null);
      setShowForm(false);
      setMsg("Pengajuan berhasil dikirim");
      setTimeout(() => setMsg(""), 3000);
      fetchLeaves();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal");
    } finally { setSaving(false); }
  }

  function fmtDate(d: string) { return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }); }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Pengajuan</h1>
          <p className="text-sm text-slate-500 mt-1">Ajukan cuti, izin, sakit, atau lembur</p>
        </div>
        {reqTab !== "semua" && reqTab !== "purchase" && (
          <Button onClick={() => setShowForm(!showForm)} className="h-10 rounded-xl bg-teal-500 hover:bg-teal-600">
            <Plus className="w-4 h-4 mr-2" />{showForm ? "Tutup" : "Ajukan"}
          </Button>
        )}
      </div>

      {msg && <div className="bg-emerald-50 text-emerald-700 text-sm rounded-xl px-4 py-3 border border-emerald-200">{msg}</div>}
      {error && <div className="bg-red-50 text-red-700 text-sm rounded-xl px-4 py-3 border border-red-200">{error}</div>}

      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 w-fit">
        {[
          { key: "semua" as const, label: "Semua", icon: <List className="w-4 h-4"/> },
          { key: "leave" as const, label: "Cuti & Izin", icon: <FileText className="w-4 h-4"/> },
          { key: "purchase" as const, label: "Dana", icon: <ShoppingCart className="w-4 h-4"/> },
        ].map(t => (
          <button key={t.key} onClick={() => setReqTab(t.key)}
            className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
              reqTab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700")}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {reqTab === "leave" && (
      <>
      {/* Quota Info */}
      <div className="flex items-center gap-6 px-1">
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold text-slate-900">{quota.remaining}</span>
          <span className="text-sm text-slate-400">/ {quota.total} hari tersisa</span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-500 ml-auto">
          <span>{quota.used} terpakai</span>
          <span className="w-px h-3 bg-slate-200" />
          <span>{quota.pending} menunggu</span>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Buat Pengajuan Baru</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {LEAVE_TYPES.map(t => (
                  <button key={t.value} type="button" onClick={() => setForm(f => ({ ...f, type: t.value }))}
                    className={cn("flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all",
                      form.type === t.value ? "border-teal-500 bg-teal-50 ring-1 ring-teal-500" : "border-slate-200 hover:border-slate-300")}>
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0">{t.icon}</div>
                    <div><div className="text-xs font-semibold text-slate-900">{t.label}</div><div className="text-[10px] text-slate-400">{t.desc}</div></div>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 mb-1 block">Tanggal Mulai</label>
                  <Input type="date" value={form.start} onChange={e => setForm(f => ({ ...f, start: e.target.value }))} className="h-10 rounded-xl border-slate-300" required />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600 mb-1 block">Tanggal Selesai (opsional)</label>
                  <Input type="date" value={form.end} onChange={e => setForm(f => ({ ...f, end: e.target.value }))} className="h-10 rounded-xl border-slate-300" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Alasan</label>
                <textarea value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} placeholder="Jelaskan alasan pengajuan..." className="w-full h-24 rounded-xl border border-slate-300 px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-slate-400" required />
              </div>
              {form.type === "reimbursement" && (
                <div>
                  <label className="text-xs font-medium text-slate-600 mb-1 block">Jumlah (Rp)</label>
                  <Input type="number" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="Contoh: 500000" className="h-10 rounded-xl border-slate-300" required />
                </div>
              )}
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="text-xs font-medium text-slate-600 mb-1 block">Lampiran (foto/surat)</label>
                  <label className={cn("flex items-center gap-2 h-10 rounded-xl border-2 border-dashed px-4 cursor-pointer transition-colors", file ? "border-emerald-300 bg-emerald-50" : "border-slate-300 hover:border-teal-400 bg-slate-50")}>
                    {file ? <ImageIcon className="w-4 h-4 text-emerald-500" aria-hidden="true" /> : <Upload className="w-4 h-4 text-slate-400" />}
                    <span className="text-sm text-slate-500 truncate">{file ? file.name : "Upload JPG/PNG/PDF (opsional)"}</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.pdf" className="hidden" onChange={e => setFile(e.target.files?.[0] || null)} />
                  </label>
                </div>
                <Button type="submit" disabled={saving} className="h-10 rounded-xl bg-teal-500 hover:bg-teal-600 flex-shrink-0">
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Kirim Pengajuan
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* List */}
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Riwayat Pengajuan ({leaves.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400" /></div>
          ) : leaves.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="font-medium text-slate-500">Belum ada pengajuan</p>
              <p className="text-xs text-slate-400 mt-1">Klik &quot;Ajukan&quot; untuk membuat pengajuan baru</p>
            </div>
          ) : (
            <div className="space-y-2">
              {leaves.map(l => (
                <div key={l.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0">
                    {LEAVE_TYPES.find(t => t.value === l.type)?.icon || <FileText className="w-5 h-5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-slate-900">{l.type_label}</p>
                      <Badge variant="ghost" className={cn("text-[10px]", statusBadge[l.status]?.className)}>
                        {statusBadge[l.status]?.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {fmtDate(l.start_date)}{l.end_date ? ` — ${fmtDate(l.end_date)}` : ""} · {l.reason.slice(0, 60)}{l.reason.length > 60 ? "..." : ""}
                      {l.type === "reimbursement" && l.amount > 0 && <span className="text-teal-600 font-medium ml-1">· Rp {l.amount.toLocaleString("id-ID")}</span>}
                    </p>
                    {l.attachment && (
                      <a href={`${API_URL}${l.attachment}`} target="_blank" className="inline-flex items-center gap-1 mt-1 text-[10px] text-teal-600 hover:text-teal-700 font-medium">
                        <ImageIcon className="w-3 h-3" aria-hidden="true" />Lihat lampiran
                      </a>
                    )}
                    {l.notes && (
                      <p className="text-xs text-slate-500 mt-1 italic">
                        Catatan: &quot;{l.notes}&quot;
                      </p>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400">{new Date(l.created_at).toLocaleDateString("id-ID")}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      </>
      )}

      {reqTab === "semua" && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Semua Pengajuan ({semuaItems.length})</CardTitle></CardHeader>
          <CardContent>
            {semuaLoading ? <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
            : semuaItems.length===0 ? <div className="text-center py-12"><List className="w-12 h-12 text-slate-300 mx-auto mb-3"/><p className="font-medium text-slate-500">Belum ada pengajuan</p></div>
            : <div className="space-y-2">
              {semuaItems.map(item => (
                <div key={`${item.type}-${item.id}`} className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0">{item.icon}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-slate-900">{item.label}</p>
                      <Badge variant="ghost" className={cn("text-[10px]",
                        item.status==="pending"?"text-amber-600":
                        item.status==="approved"?"text-emerald-600":
                        item.status==="revised"?"text-purple-600":
                        item.status==="rejected"?"text-red-600":
                        "text-emerald-600"
                      )}>
                        {item.status==="pending"?"Menunggu":item.status==="approved"?"Disetujui":item.status==="revised"?"Revisi":item.status==="rejected"?"Ditolak":"Dibayar"}
                      </Badge>
                      <Badge className="bg-slate-50 text-slate-500 border-slate-200 text-[10px]">{item.type==="leave"?"Cuti/Izin":"Dana"}</Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {new Date(item.date).toLocaleDateString("id-ID", {day:"numeric",month:"short"})} · {item.detail.slice(0,60)}{item.detail.length>60?"...":""}
                      {item.amount ? <span className="text-teal-600 font-medium ml-1">· Rp {item.amount.toLocaleString("id-ID")}</span> : null}
                    </p>
                  </div>
                </div>
              ))}
            </div>}
          </CardContent>
        </Card>
      )}

      {reqTab === "purchase" && <PurchaseSection />}
    </div>
  );
}