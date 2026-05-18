"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, ChevronLeft, ChevronRight } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

function formatRp(n: number): string { return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n); }

interface Purchase {
  id: string; employee_name: string; department: string;
  title: string; amount: number; description: string;
  urgency: string; category: string; category_label: string;
  attachment: string; status: string; finance_notes: string;
  created_at: string; reviewed_at: string | null;
}

const statusBadge: Record<string, { label: string }> = {
  pending: { label: "Menunggu" },
  approved: { label: "Disetujui" },
  rejected: { label: "Ditolak" },
  revised: { label: "Revisi" },
  paid: { label: "Dibayar" },
};


export default function PurchaseList() {
  const [items, setItems] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [actionOpen, setActionOpen] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [actionNotes, setActionNotes] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [paying, setPaying] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const limit = 10;

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (statusFilter) params.set("status", statusFilter);
      if (deptFilter) params.set("department", deptFilter);
      const data = await api<{ data: Purchase[]; total: number }>(`/api/purchases?${params}`);
      setItems(data.data || []); setTotal(data.total || 0);
    } catch {} finally { setLoading(false); }
  }, [page, statusFilter, deptFilter]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (statusFilter) params.set("status", statusFilter);
        if (deptFilter) params.set("department", deptFilter);
        const data = await api<{ data: Purchase[]; total: number }>(`/api/purchases?${params}`);
        setItems(data.data || []); setTotal(data.total || 0);
      } catch {} finally { setLoading(false); }
    })();
  }, [page, statusFilter, deptFilter]);

  async function handleAction(status: string) {
    if (!actionId) return;
    setActionLoading(true); setMsg("");
    try {
      await api(`/api/purchases/${actionId}`, { method: "PUT", body: JSON.stringify({ status, finance_notes: actionNotes }) });
      setActionOpen(false);
      setMsg(`Pengajuan ${status === "approved" ? "disetujui" : status === "rejected" ? "ditolak" : "diminta revisi"}`);
      setTimeout(() => setMsg(""), 3000);
      fetchItems();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setActionLoading(false); }
  }

  async function handlePay(id: string) {
    setPaying(id); setMsg("");
    try {
      await api(`/api/purchases/${id}/pay`, { method: "POST" });
      setMsg("Pembayaran berhasil"); setTimeout(() => setMsg(""), 3000);
      fetchItems();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setPaying(null); }
  }

  return (
    <>
    {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil") || msg.includes("disetujui") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

    <Card className="shadow-sm border-slate-200 overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2">
        <select value={statusFilter} onChange={e=>{setStatusFilter(e.target.value);setPage(1);}} className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs">
          <option value="">Semua Status</option>
          <option value="pending">Menunggu</option>
          <option value="approved">Disetujui</option>
          <option value="revised">Revisi</option>
          <option value="rejected">Ditolak</option>
          <option value="paid">Dibayar</option>
        </select>
        <select value={deptFilter} onChange={e=>{setDeptFilter(e.target.value);setPage(1);}} className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs">
          <option value="">Semua Dept</option>
          {["IT","Finance","HR","Management","Marketing","Operations"].map(d=><option key={d} value={d}>{d}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
      ) : items.length === 0 ? (
        <div className="text-center py-16">
          <p className="font-medium text-slate-500">Belum ada pengajuan dana</p>
          <p className="text-sm text-slate-400 mt-1">Karyawan akan mengajukan dana operasional dari halaman Pengajuan</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map(p => (
            <div key={p.id} className="p-4 hover:bg-slate-50/50 flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <p className="text-sm font-semibold text-slate-900">{p.title}</p>
                  <span className="text-[11px] text-slate-400">{p.employee_name} · {p.department}</span>
                  <span className="text-[11px] text-slate-500">{statusBadge[p.status]?.label}</span>
                  <span className="text-[11px] text-slate-400">{p.urgency === "high" ? "Urgent" : p.urgency === "medium" ? "Normal" : "Rendah"}</span>
                  <span className="text-[11px] text-slate-400">{p.category_label}</span>
                  {p.attachment && (
                    <a href={`${API_URL}${p.attachment}`} target="_blank" className="text-[11px] text-slate-500 hover:text-slate-700 font-medium">
                      Lihat proposal
                    </a>
                  )}
                </div>
                <p className="text-sm text-slate-600">{p.description}</p>
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-xs font-bold text-slate-900">{formatRp(p.amount)}</p>
                </div>
                {p.finance_notes && <p className="text-xs text-slate-500 mt-1 italic">Finance: &quot;{p.finance_notes}&quot;</p>}
                {p.reviewed_at && <p className="text-[10px] text-slate-400 mt-1">Direview: {new Date(p.reviewed_at).toLocaleDateString("id-ID", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" })}</p>}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {p.status === "pending" && (
                  <>
                    <Button size="sm" onClick={() => { setActionId(p.id); setActionNotes(""); setActionOpen(true); }}
                      variant="outline" className="h-8 text-xs border-slate-200 text-emerald-600 hover:bg-slate-50 hover:text-emerald-600 hover:scale-105 active:scale-95 transition-all duration-150 rounded-lg">Setujui</Button>
                    <Button size="sm" onClick={() => { setActionId(p.id); setActionNotes(""); setActionOpen(true); }}
                      variant="outline" className="h-8 text-xs border-slate-200 text-red-600 hover:bg-slate-50 hover:text-red-600 hover:scale-105 active:scale-95 transition-all duration-150 rounded-lg">Tolak</Button>
                  </>
                )}
                {p.status === "approved" && (
                  <Button size="sm" onClick={() => handlePay(p.id)} disabled={paying === p.id}
                    variant="outline" className="h-8 text-xs border-slate-200 text-emerald-600 hover:bg-slate-50 hover:text-emerald-600 hover:scale-105 active:scale-95 transition-all duration-150 rounded-lg">
                    {paying === p.id ? <Loader2 className="w-3 h-3 mr-1 animate-spin"/> : null}Bayar
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
        <p className="text-xs text-slate-500">{total} data · Hal {page}/{Math.ceil(total/limit)||1}</p>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" disabled={page<=1} onClick={()=>setPage(p=>p-1)} className="h-8 w-8 p-0 rounded-lg"><ChevronLeft className="w-4 h-4"/></Button>
          <Button variant="outline" size="sm" disabled={page>=Math.ceil(total/limit)} onClick={()=>setPage(p=>p+1)} className="h-8 w-8 p-0 rounded-lg"><ChevronRight className="w-4 h-4"/></Button>
        </div>
      </div>
    </Card>

    {/* Action modal */}
    {actionOpen && actionId && (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setActionOpen(false)} />
        <div className="relative z-10 w-full max-w-md rounded-2xl bg-white shadow-2xl p-6">
          <h3 className="font-semibold text-lg text-slate-900 mb-4">Review Pengajuan Dana</h3>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-500">Catatan Finance</label>
              <textarea value={actionNotes} onChange={e => setActionNotes(e.target.value)}
                placeholder="Alasan keputusan..." className="w-full h-24 rounded-xl border border-slate-300 px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-slate-400 mt-1"/>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => handleAction("approved")} disabled={actionLoading}
                variant="outline" className="flex-1 h-10 rounded-xl border-slate-200 text-emerald-600 hover:bg-slate-50 hover:text-emerald-600">
                {actionLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin"/> : null}Setujui
              </Button>
              <Button onClick={() => handleAction("revised")} disabled={actionLoading}
                variant="outline" className="flex-1 h-10 rounded-xl border-slate-200 text-amber-600 hover:bg-slate-50 hover:text-amber-600">
                Minta Revisi
              </Button>
              <Button onClick={() => handleAction("rejected")} disabled={actionLoading}
                variant="outline" className="flex-1 h-10 rounded-xl border-slate-200 text-red-600 hover:bg-slate-50 hover:text-red-600">
                Tolak
              </Button>
            </div>
            <Button variant="outline" onClick={() => setActionOpen(false)} className="w-full h-10 rounded-xl border-slate-300">Batal</Button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
