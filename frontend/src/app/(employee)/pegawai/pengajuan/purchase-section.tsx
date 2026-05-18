"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, ShoppingCart, Upload, Image as ImageIcon, FileText, Plus } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}` } });
  if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

function formatRp(n: number): string { return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n); }

interface Purchase {
  id: string; title: string; amount: number; description: string;
  urgency: string; category: string; category_label: string;
  attachment: string; status: string; finance_notes: string; created_at: string;
}

const statusBadge: Record<string, { label: string; className: string }> = {
  pending: { label: "Menunggu", className: "text-amber-600" },
  approved: { label: "Disetujui", className: "text-emerald-600" },
  revised: { label: "Revisi", className: "text-purple-600" },
  rejected: { label: "Ditolak", className: "text-red-600" },
  paid: { label: "Dibayar", className: "text-emerald-600" },
};

const CATEGORIES = [
  { value: "software", label: "Software/Tools" },
  { value: "hardware", label: "Hardware/Server" },
  { value: "event", label: "Event/Gathering" },
  { value: "office", label: "Peralatan Kantor" },
  { value: "other", label: "Lainnya" },
];

export default function PurchaseSection() {
  const [items, setItems] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ title: "", amount: "", description: "", urgency: "medium", category: "other" });
  const [amountDisplay, setAmountDisplay] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api<{ data: Purchase[] }>("/api/purchases?limit=30");
      setItems(d.data || []);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const d = await api<{ data: Purchase[] }>("/api/purchases?limit=30");
        setItems(d.data || []);
      } catch {} finally { setLoading(false); }
    })();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || !form.amount) return;
    setSaving(true); setMsg("");
    try {
      const body = new FormData();
      body.append("title", form.title);
      body.append("amount", form.amount);
      body.append("description", form.description);
      body.append("urgency", form.urgency);
      body.append("category", form.category);
      if (file) body.append("file", file);
      await api("/api/purchases", { method: "POST", body, headers: {} });
      setForm({ title: "", amount: "", description: "", urgency: "medium", category: "other" });
      setFile(null); setShowForm(false);
      setMsg("Pengajuan dana berhasil dikirim ke Finance");
      setTimeout(() => setMsg(""), 3000);
      fetchItems();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); setTimeout(() => setMsg(""), 3000); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Pengajuan Dana Operasional</h2>
          <p className="text-sm text-slate-500">Ajukan dana untuk software, hardware, event, atau kebutuhan kantor</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)} className="h-10 rounded-xl bg-teal-500 hover:bg-teal-600">
          <Plus className="w-4 h-4 mr-2"/>{showForm ? "Tutup" : "Ajukan Dana"}
        </Button>
      </div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      {showForm && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Ajukan Dana Baru</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Judul Pengajuan</label>
                <Input value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))}
                  placeholder="Contoh: Langganan GitHub Copilot, Server Baru, Gathering Kantor"
                  className="h-10 rounded-xl border-slate-300 text-sm" required/>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 mb-1 block">Jumlah (Rp)</label>
                  <Input type="text" value={amountDisplay} onChange={e => {
                    const raw = e.target.value.replace(/\D/g, "");
                    setForm(f => ({...f, amount: raw}));
                    setAmountDisplay(raw ? parseInt(raw).toLocaleString("id-ID") : "");
                  }} placeholder="500.000" className="h-10 rounded-xl border-slate-300 text-sm" required/>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600 mb-1 block">Kategori</label>
                  <select value={form.category} onChange={e => setForm(f => ({...f, category: e.target.value}))}
                    className="h-10 rounded-xl border border-slate-300 px-3 text-sm w-full">
                    {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-xs font-medium text-slate-600 mb-1 block">Deskripsi</label>
                  <textarea value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))}
                    placeholder="Kenapa butuh dana ini? Untuk apa?" className="w-full h-20 rounded-xl border border-slate-300 px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-slate-400" required />
                </div>
              </div>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="text-xs font-medium text-slate-600 mb-1 block">Lampiran (proposal/invoice)</label>
                  <label className={cn("flex items-center gap-2 h-10 rounded-xl border-2 border-dashed px-4 cursor-pointer transition-colors", file ? "border-violet-300 bg-violet-50" : "border-slate-300 hover:border-violet-400 bg-slate-50")}>
                    {file ? <ImageIcon className="w-4 h-4 text-violet-500" aria-hidden="true"/> : <Upload className="w-4 h-4 text-slate-400"/>}
                    <span className="text-sm text-slate-500 truncate">{file ? file.name : "Upload JPG/PNG/PDF (opsional)"}</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.pdf" className="hidden" onChange={e => setFile(e.target.files?.[0] || null)}/>
                  </label>
                </div>
                <Button type="submit" disabled={saving} className="h-10 rounded-xl bg-teal-500 hover:bg-teal-600 flex-shrink-0">
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin"/> : null}Kirim Pengajuan Dana
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Riwayat Pengajuan Dana ({items.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
          ) : items.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingCart className="w-12 h-12 text-slate-300 mx-auto mb-3"/>
              <p className="font-medium text-slate-500">Belum ada pengajuan dana</p>
            </div>
          ) : (
            <div className="space-y-2">
              {items.map(p => (
                <div key={p.id} className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0">
                    <ShoppingCart className="w-5 h-5"/>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-slate-900">{p.title}</p>
                      <Badge variant="ghost" className={cn("text-[10px]", statusBadge[p.status]?.className)}>
                        {statusBadge[p.status]?.label}
                      </Badge>
                      <Badge className="bg-slate-50 text-slate-500 border-slate-200 text-[10px]">{p.category_label}</Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {p.description.slice(0, 80)}{p.description.length > 80 ? "..." : ""}
                      <span className="text-slate-900 font-semibold ml-1">· {formatRp(p.amount)}</span>
                    </p>
                    {p.finance_notes && <p className="text-xs text-slate-500 mt-0.5 italic">Finance: &quot;{p.finance_notes}&quot;</p>}
                    {p.attachment && (
                      <a href={`${API_URL}${p.attachment}`} target="_blank" className="inline-flex items-center gap-1 mt-1 text-[10px] text-teal-600 hover:text-teal-700 font-medium">
                        <FileText className="w-3 h-3"/>Lihat lampiran
                      </a>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400">{new Date(p.created_at).toLocaleDateString("id-ID")}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
