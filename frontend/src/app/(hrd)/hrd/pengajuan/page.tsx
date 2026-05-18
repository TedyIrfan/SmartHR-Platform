"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Loader2, CheckCircle2, XCircle, ChevronLeft, ChevronRight, Paperclip } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }
async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

interface Leave {
  id: string; employee_name: string; nip: string; department: string; type: string; type_label: string;
  start_date: string; end_date: string | null; reason: string; status: string; notes: string | null;
  created_at: string; attachment: string; employee_id: string;
}


const statusBadge: Record<string, { label: string; className: string }> = {
  pending: { label: "Menunggu", className: "text-amber-600" },
  approved: { label: "Disetujui", className: "text-emerald-600" },
  rejected: { label: "Ditolak", className: "text-red-600" },
};

export default function HRDPengajuanPage() {
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFil, setStatusFil] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [quotas, setQuotas] = useState<Record<string, { remaining: number; used: number }>>({});
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const limit = 15;

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (statusFil) p.set("status", statusFil);
      const data = await api<{ data: Leave[]; total: number }>(`/api/leaves/all?${p}`);
      setLeaves(data.data || []); setTotal(data.total || 0);
    } catch {} finally { setLoading(false); }
  }, [page, statusFil]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const p = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (statusFil) p.set("status", statusFil);
        const data = await api<{ data: Leave[]; total: number }>(`/api/leaves/all?${p}`);
        setLeaves(data.data || []); setTotal(data.total || 0);
      } catch {} finally { setLoading(false); }
    })();
  }, [page, statusFil]);

  // Fetch quotas for pending cuti_tahunan
  useEffect(() => {
    const pendingCuti = leaves.filter(l => l.type === "cuti_tahunan" && l.status === "pending");
    pendingCuti.forEach(async (l) => {
      try {
        const data = await api<{ remaining: number; used: number }>(`/api/leaves/quota?employee_id=${l.employee_id}`);
        setQuotas(q => ({ ...q, [l.employee_id]: { remaining: data.remaining, used: data.used } }));
      } catch {}
    });
  }, [leaves]);

  async function handleApprove(id: string) {
    try {
      const body = new FormData();
      body.append("status", "approved");
      if (notes[id]) body.append("notes", notes[id]);
      await fetch(`${API_URL}/api/leaves/${id}`, { method: "PUT", body, headers: { Authorization: `Bearer ${getToken()}` } });
      setMsg({ text: "Pengajuan disetujui", ok: true }); setTimeout(() => setMsg(null), 3000);
      fetchAll();
    } catch {}
  }
  async function handleReject(id: string) {
    try {
      const body = new FormData();
      body.append("status", "rejected");
      if (notes[id]) body.append("notes", notes[id]);
      await fetch(`${API_URL}/api/leaves/${id}`, { method: "PUT", body, headers: { Authorization: `Bearer ${getToken()}` } });
      setMsg({ text: "Pengajuan ditolak", ok: true }); setTimeout(() => setMsg(null), 3000);
      fetchAll();
    } catch {}
  }

  function fmtDate(d: string) { return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short" }); }

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Pengajuan</h1><p className="text-sm text-slate-500 mt-1">Approve / reject pengajuan dari pegawai</p></div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.ok ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg.text}</div>}

      <Card className="shadow-sm border-slate-200">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex gap-2">
          <select value={statusFil} onChange={e=>{setStatusFil(e.target.value);setPage(1);}} className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs">
            <option value="">Semua Status</option><option value="pending">Menunggu</option><option value="approved">Disetujui</option><option value="rejected">Ditolak</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50">
              {["Nama","Dept","Tipe","Tanggal","Alasan","Lampiran","Status","Catatan","Aksi"].map(h=><th key={h} className="text-left px-3 py-3 font-medium text-slate-500 text-xs uppercase tracking-wider">{h}</th>)}
            </tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={9} className="px-4 py-16 text-center"><Loader2 className="w-5 h-5 animate-spin text-slate-400 mx-auto"/><p className="text-sm text-slate-400 mt-2">Memuat...</p></td></tr>
              : leaves.length===0 ? <tr><td colSpan={9} className="px-4 py-16 text-center text-slate-500">Tidak ada pengajuan</td></tr>
              : leaves.map(l => (
                <tr key={l.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-3 py-3 font-medium text-slate-900 text-xs">
                    {l.employee_name}
                    <div className="text-[10px] text-slate-400">{l.nip}</div>
                    {l.type === "cuti_tahunan" && quotas[l.employee_id] !== undefined && (
                      <Badge className="text-[9px] mt-1 border-0 bg-transparent text-slate-900">
                        Sisa cuti: {quotas[l.employee_id].remaining} hari
                      </Badge>
                    )}
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-500">{l.department}</td>
                  <td className="px-3 py-3"><span className="text-[11px] font-medium text-slate-900">{l.type_label}</span></td>
                  <td className="px-3 py-3 text-xs text-slate-600">{fmtDate(l.start_date)}{l.end_date?` — ${fmtDate(l.end_date)}`:""}</td>
                  <td className="px-3 py-3 text-xs text-slate-500 max-w-[180px] truncate">{l.reason}</td>
                  <td className="px-3 py-3">
                    {l.attachment ? (
                      <a href={`${API_URL}${l.attachment}`} target="_blank" className="inline-flex items-center gap-1 text-xs text-teal-600 hover:text-teal-700 font-medium">
                        <Paperclip className="w-3 h-3"/>Lihat
                      </a>
                    ) : <span className="text-xs text-slate-300">—</span>}
                  </td>
                  <td className="px-3 py-3"><Badge className={cn("text-[10px] border-0 bg-transparent",statusBadge[l.status]?.className)}>{statusBadge[l.status]?.label}</Badge></td>
                  <td className="px-3 py-3 max-w-[120px]">
                    {l.status === "pending" ? (
                      <Input value={notes[l.id]||""} onChange={e=>setNotes(p=>({...p,[l.id]:e.target.value}))} placeholder="Catatan..." className="h-7 text-xs rounded-lg border-slate-300 w-28"/>
                    ) : <span className="text-xs text-slate-400">{l.notes||"—"}</span>}
                  </td>
                  <td className="px-3 py-3">
                    {l.status === "pending" && (
                      <div className="flex gap-1">
                        <button onClick={()=>handleApprove(l.id)} className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-500" title="Setuju"><CheckCircle2 className="w-4 h-4"/></button>
                        <button onClick={()=>handleReject(l.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500" title="Tolak"><XCircle className="w-4 h-4"/></button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
          <p className="text-xs text-slate-500">{total} data · Hal {page}/{Math.ceil(total/limit)||1}</p>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" disabled={page<=1} onClick={()=>setPage(p=>p-1)} className="h-8 w-8 p-0 rounded-lg"><ChevronLeft className="w-4 h-4"/></Button>
            <Button variant="outline" size="sm" disabled={page>=Math.ceil(total/limit)} onClick={()=>setPage(p=>p+1)} className="h-8 w-8 p-0 rounded-lg"><ChevronRight className="w-4 h-4"/></Button>
          </div>
        </div>
      </Card>
    </div>
  );
}