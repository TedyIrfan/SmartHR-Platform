"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ChevronLeft, ChevronRight, Receipt, DollarSign } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

function formatRp(n: number): string { return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n); }

interface Reimb {
  id: string; employee_name: string; department: string;
  reason: string; amount: number; attachment: string; status: string;
  notes: string | null; created_at: string;
}

const statusBadge: Record<string, { label: string; className: string }> = {
  approved: { label: "Disetujui", className: "bg-blue-50 text-blue-600 border-blue-200" },
  paid: { label: "Dibayar", className: "bg-emerald-50 text-emerald-600 border-emerald-200" },
};

export default function ReimbursementList() {
  const [items, setItems] = useState<Reimb[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("approved");
  const [paying, setPaying] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const limit = 10;

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (statusFilter) params.set("status", statusFilter);
      const data = await api<{ data: Reimb[]; total: number }>(`/api/finance/reimbursements?${params}`);
      setItems(data.data || []); setTotal(data.total || 0);
    } catch {} finally { setLoading(false); }
  }, [page, statusFilter]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (statusFilter) params.set("status", statusFilter);
        const data = await api<{ data: Reimb[]; total: number }>(`/api/finance/reimbursements?${params}`);
        setItems(data.data || []); setTotal(data.total || 0);
      } catch {} finally { setLoading(false); }
    })();
  }, [page, statusFilter]);

  async function handlePay(id: string) {
    setPaying(id); setMsg("");
    try {
      await api(`/api/finance/reimbursement/${id}/pay`, { method: "POST" });
      setMsg("Reimbursement berhasil dibayar"); setTimeout(() => setMsg(""), 3000);
      fetchItems();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); setTimeout(() => setMsg(""), 3000); }
    finally { setPaying(null); }
  }

  return (
    <>
    {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

    <Card className="shadow-sm border-slate-200 overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex gap-2">
        <select value={statusFilter} onChange={e=>{setStatusFilter(e.target.value);setPage(1);}} className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs">
          <option value="approved">Menunggu Pembayaran</option>
          <option value="paid">Sudah Dibayar</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
      ) : items.length === 0 ? (
        <div className="text-center py-16">
          <Receipt className="w-12 h-12 text-slate-300 mx-auto mb-3"/>
          <p className="font-medium text-slate-500">Belum ada reimbursement</p>
          <p className="text-sm text-slate-400 mt-1">Karyawan akan mengajukan klaim dari halaman Pengajuan</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map(r => (
            <div key={r.id} className="p-4 hover:bg-slate-50/50 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center flex-shrink-0 mt-1">
                <Receipt className="w-5 h-5 text-white"/>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-sm font-semibold text-slate-900">{r.employee_name}</p>
                  <span className="text-[11px] text-slate-400">{r.department}</span>
                  <Badge className={cn("text-[10px] border", statusBadge[r.status]?.className)}>{statusBadge[r.status]?.label}</Badge>
                </div>
                <p className="text-sm text-slate-600">{r.reason}</p>
                <p className="text-xs font-bold text-teal-600 mt-1">{formatRp(r.amount)}</p>
                {r.attachment && (
                  <a href={`${API_URL}${r.attachment}`} target="_blank" className="inline-flex items-center gap-1 mt-1 text-[10px] text-teal-600 hover:text-teal-700 font-medium">
                    <Receipt className="w-3 h-3"/>Lihat lampiran
                  </a>
                )}
                {r.notes && <p className="text-xs text-slate-400 mt-0.5 italic">HRD: &quot;{r.notes}&quot;</p>}
                <p className="text-[10px] text-slate-400 mt-1">{new Date(r.created_at).toLocaleDateString("id-ID", { day:"numeric", month:"short" })}</p>
              </div>
              {r.status === "approved" && (
                <Button size="sm" onClick={() => handlePay(r.id)} disabled={paying === r.id} className="h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs flex-shrink-0">
                  {paying === r.id ? <Loader2 className="w-3 h-3 mr-1 animate-spin"/> : <DollarSign className="w-3 h-3 mr-1"/>}
                  Bayar
                </Button>
              )}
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
    </>
  );
}
