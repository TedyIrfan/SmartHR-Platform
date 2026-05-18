"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Loader2, TrendingUp, ChevronLeft, ChevronRight, X,
  ShieldAlert, XCircle, History,
} from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

function formatRp(n: number): string { return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n); }

interface PromoRequest {
  id: string; employee_name: string; nip: string; department: string; position: string;
  current_salary: number; proposed_salary: number; adjusted_salary: number | null;
  reason: string; hrd_notes: string; status: string; finance_notes: string;
  reviewed_at: string | null; created_at: string;
}

const promoStatusBadge: Record<string, { label: string; className: string; plain?: boolean }> = {
  pending_admin: { label: "Menunggu Admin", className: "text-slate-500 font-light border-transparent bg-transparent", plain: true },
  pending_hrd: { label: "Menunggu HRD", className: "text-slate-500 font-light border-transparent bg-transparent", plain: true },
  pending_finance: { label: "Menunggu Finance", className: "text-slate-500 font-light border-transparent bg-transparent", plain: true },
  approved: { label: "Disetujui", className: "bg-emerald-50 text-emerald-600 border-emerald-200" },
  adjusted: { label: "Disesuaikan", className: "bg-blue-50 text-blue-600 border-blue-200" },
  deferred: { label: "Ditunda", className: "bg-slate-50 text-slate-600 border-slate-200" },
  rejected: { label: "Ditolak", className: "bg-red-50 text-red-600 border-red-200" },
};

export default function PromotionList() {
  const [promoRequests, setPromoRequests] = useState<PromoRequest[]>([]);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoPage, setPromoPage] = useState(1);
  const [promoTotal, setPromoTotal] = useState(0);
  const [promoStatusFilter, setPromoStatusFilter] = useState("pending_finance");
  const promoLimit = 10;

  const fetchPromoRequests = useCallback(async () => {
    setPromoLoading(true);
    try {
      const params = new URLSearchParams({ page: String(promoPage), limit: String(promoLimit) });
      if (promoStatusFilter) params.set("status", promoStatusFilter);
      const data = await api<{ data: PromoRequest[]; total: number }>(`/api/promotion-requests?${params}`);
      setPromoRequests(data.data || []); setPromoTotal(data.total || 0);
    } catch {} finally { setPromoLoading(false); }
  }, [promoPage, promoStatusFilter]);

  useEffect(() => { (async () => { await fetchPromoRequests(); })(); }, [fetchPromoRequests]);

  // ── Log ──
  const [logItems, setLogItems] = useState<PromoRequest[]>([]);
  const [logLoading, setLogLoading] = useState(false);

  const fetchLog = useCallback(async () => {
    setLogLoading(true);
    try {
      const statuses = ["approved", "adjusted", "deferred", "rejected"];
      const results = await Promise.all(
        statuses.map(s => api<{ data: PromoRequest[] }>(`/api/promotion-requests?status=${s}&limit=50`))
      );
      const all = results.flatMap(r => r.data || []);
      all.sort((a, b) => new Date(b.reviewed_at || b.created_at).getTime() - new Date(a.reviewed_at || a.created_at).getTime());
      setLogItems(all);
    } catch {} finally { setLogLoading(false); }
  }, []);

  useEffect(() => { (async () => { await fetchLog(); })(); }, [fetchLog]);

  // ── Action Modal ──
  const [actionOpen, setActionOpen] = useState(false);
  const [actionReq, setActionReq] = useState<PromoRequest | null>(null);
  const [actionType, setActionType] = useState<"approved" | "adjusted" | "deferred" | "rejected">("approved");
  const [actionSalary, setActionSalary] = useState("");
  const [actionNotes, setActionNotes] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState("");
  const [actionError, setActionError] = useState(false);

  function openAction(req: PromoRequest, type: "approved" | "adjusted" | "deferred" | "rejected") {
    setActionReq(req); setActionType(type);
    setActionSalary(type === "adjusted" ? "5" : "");
    setActionNotes(""); setActionMsg(""); setActionError(false); setActionOpen(true);
  }

  async function handleAction() {
    if (!actionReq) return;
    setActionLoading(true); setActionMsg(""); setActionError(false);
    try {
      if (actionType === "adjusted") {
        const pct = parseFloat(actionSalary);
        if (isNaN(pct)) throw new Error("Masukkan persentase yang valid");
        const newSalary = Math.round(actionReq.current_salary * (1 + pct / 100));
        const fd = new FormData();
        fd.append("adjusted_salary", String(newSalary));
        await fetch(`${API_URL}/api/promotion-requests/${actionReq.id}/set-salary`, {
          method: "PATCH", body: fd, headers: { Authorization: `Bearer ${getToken()}` },
        }).then(async r => { if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); } });
      } else {
        const body: Record<string, unknown> = { status: actionType, finance_notes: actionNotes };
        await api(`/api/promotion-requests/${actionReq.id}`, { method: "PUT", body: JSON.stringify(body) });
      }
      setActionMsg(actionType === "adjusted" ? "Tersimpan" : "Keputusan berhasil disimpan");
      setTimeout(() => { setActionOpen(false); fetchPromoRequests(); fetchLog(); }, 1500);
    } catch (e) { setActionMsg(e instanceof Error ? e.message : "Gagal"); setActionError(true); }
    finally { setActionLoading(false); }
  }

  return (
    <>
    <Card className="shadow-sm border-slate-200 overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2">
        <select value={promoStatusFilter} onChange={e=>{setPromoStatusFilter(e.target.value);setPromoPage(1);}} className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs">
          <option value="">Semua Status</option>
          <option value="pending_admin">Menunggu Admin</option>
          <option value="pending_hrd">Menunggu HRD</option>
          <option value="pending_finance">Menunggu Finance</option>
          <option value="approved">Disetujui</option>
          <option value="adjusted">Disesuaikan</option>
          <option value="deferred">Ditunda</option>
          <option value="rejected">Ditolak</option>
        </select>
      </div>

      {promoLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
      ) : promoRequests.length === 0 ? (
        <div className="text-center py-16">
          <TrendingUp className="w-12 h-12 text-slate-300 mx-auto mb-3"/>
          <p className="font-medium text-slate-500">Belum ada pengajuan promosi</p>
          <p className="text-sm text-slate-400 mt-1">HRD akan mengajukan promosi dari halaman Penilaian</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {promoRequests.map(pr => (
            <div key={pr.id} className="p-4 hover:bg-slate-50/50">
              <div className="flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-semibold text-slate-900">{pr.employee_name}</p>
                    <span className="text-[11px] text-slate-400">{pr.department} · {pr.position}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-2 gap-2 mt-2">
                    <div className="text-xs"><span className="text-slate-400">Gaji saat ini</span><p className="font-medium text-slate-700">{formatRp(pr.current_salary)}</p></div>
                    {pr.adjusted_salary && <div className="text-xs"><span className="text-slate-400">Disesuaikan Finance</span><p className="font-medium text-amber-600">{formatRp(pr.adjusted_salary)}</p></div>}
                  </div>
                  {pr.hrd_notes && <p className="text-xs text-slate-500 mt-2 italic">HRD: &quot;{pr.hrd_notes}&quot;</p>}
                  {pr.finance_notes && <p className="text-xs text-slate-500 mt-0.5">Finance: &quot;{pr.finance_notes}&quot;</p>}
                  {pr.reviewed_at && <p className="text-[10px] text-slate-400 mt-2">Direview: {new Date(pr.reviewed_at).toLocaleDateString("id-ID", { day:"numeric", month:"long", year:"numeric", hour:"2-digit", minute:"2-digit" })}</p>}
                </div>

                <div className="flex flex-col items-end gap-2 flex-shrink-0">
                  <span className={cn(
                    "text-[11px]",
                    promoStatusBadge[pr.status]?.plain
                      ? promoStatusBadge[pr.status]?.className
                      : cn("px-2 py-0.5 rounded-full border", promoStatusBadge[pr.status]?.className)
                  )}>
                    {promoStatusBadge[pr.status]?.label}
                  </span>
                  {pr.status === "pending_finance" && (
                    <div className="grid grid-cols-2 gap-1">
                      {pr.adjusted_salary && (
                        <Button size="sm" onClick={() => openAction(pr, "approved")} variant="outline" className="h-7 text-xs rounded-lg px-3 border-white hover:border-slate-900 text-emerald-600 col-span-2">Setujui</Button>
                      )}
                      <Button size="sm" onClick={() => openAction(pr, "adjusted")} variant="outline" className="h-7 text-xs rounded-lg px-3 border-white hover:border-slate-900 text-blue-600">Sesuaikan</Button>
                      <Button size="sm" onClick={() => openAction(pr, "rejected")} variant="outline" className="h-7 text-xs rounded-lg px-3 border-white hover:border-slate-900 text-red-600">Tolak</Button>
                      <Button size="sm" onClick={() => openAction(pr, "deferred")} variant="outline" className="h-7 text-xs rounded-lg px-3 border-white hover:border-slate-900 text-slate-900 col-span-2">Tunda</Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
        <p className="text-xs text-slate-500">{promoTotal} data · Hal {promoPage}/{Math.ceil(promoTotal/promoLimit)||1}</p>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" disabled={promoPage<=1} onClick={()=>setPromoPage(p=>p-1)} className="h-8 w-8 p-0 rounded-lg"><ChevronLeft className="w-4 h-4"/></Button>
          <Button variant="outline" size="sm" disabled={promoPage>=Math.ceil(promoTotal/promoLimit)} onClick={()=>setPromoPage(p=>p+1)} className="h-8 w-8 p-0 rounded-lg"><ChevronRight className="w-4 h-4"/></Button>
        </div>
      </div>
    </Card>

    {/* Log Riwayat */}
    <Card className="shadow-sm border-slate-200 overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
        <History className="w-4 h-4 text-slate-400"/>
        <p className="text-sm font-medium text-slate-700">Riwayat Keputusan</p>
        <span className="ml-auto text-xs text-slate-400">{logItems.length} catatan</span>
      </div>
      {logLoading ? (
        <div className="flex items-center justify-center py-10"><Loader2 className="w-4 h-4 animate-spin text-slate-400"/></div>
      ) : logItems.length === 0 ? (
        <div className="text-center py-10 text-slate-400 text-sm">Belum ada riwayat keputusan</div>
      ) : (
        <div className="divide-y divide-slate-100">
          {logItems.map(pr => (
            <div key={pr.id} className="px-4 py-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-slate-900">{pr.employee_name}</p>
                  <span className="text-xs text-slate-400">{pr.department} · {pr.position}</span>
                </div>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="text-xs text-slate-500">{formatRp(pr.current_salary)} → {formatRp(pr.adjusted_salary || pr.proposed_salary)}</span>
                  {pr.finance_notes && <span className="text-xs text-slate-400 italic truncate max-w-[200px]">&quot;{pr.finance_notes}&quot;</span>}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 flex-shrink-0">
                <span className="text-[11px] text-slate-500">{promoStatusBadge[pr.status]?.label}</span>
                {pr.reviewed_at && <span className="text-[10px] text-slate-400">{new Date(pr.reviewed_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>

    {/* Action Modal */}
    {actionOpen && actionReq && (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setActionOpen(false)} />
        <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-lg text-slate-900">
                {actionType === "approved" ? "Setujui Promosi" : actionType === "adjusted" ? "Sesuaikan Nominal" : actionType === "deferred" ? "Tunda Promosi" : "Tolak Promosi"}
              </h3>
              <p className="text-sm text-slate-500">{actionReq.employee_name} · {actionReq.department}</p>
            </div>
            <button onClick={() => setActionOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"><X className="w-5 h-5"/></button>
          </div>

          <div className="space-y-4">
            {actionType !== "adjusted" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50"><p className="text-xs text-slate-400 mb-0.5">Gaji Saat Ini</p><p className="font-bold text-slate-900">{formatRp(actionReq.current_salary)}</p></div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <p className="text-xs text-slate-400 mb-0.5">{actionReq.adjusted_salary ? "Usulan Finance" : "Usulan HRD"}</p>
                  <p className="font-bold text-slate-900">{formatRp(actionReq.adjusted_salary || actionReq.proposed_salary)}</p>
                </div>
              </div>
            )}

            {actionType === "adjusted" && (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-slate-50"><p className="text-xs text-slate-400 mb-0.5">Gaji Saat Ini</p><p className="font-bold text-slate-900">{formatRp(actionReq.current_salary)}</p></div>
                <div>
                  <label className="text-xs font-medium text-slate-600 mb-1 block">Persentase kenaikan/penurunan</label>
                  <div className="flex items-center gap-2">
                    <Input type="number" min="-100" max="100" value={actionSalary} onChange={e => setActionSalary(e.target.value)} className="h-10 rounded-xl border-slate-300 text-sm w-28"/>
                    <span className="text-slate-400 text-sm">%</span>
                    {actionSalary && <span className="text-xs text-slate-500">→ {formatRp(Math.round(actionReq.current_salary * (1 + parseFloat(actionSalary) / 100)))}</span>}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Sekitar 3% hingga 10%</p>
                </div>
              </div>
            )}

            {actionType === "deferred" && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-700"><ShieldAlert className="w-4 h-4 inline mr-1"/>Promosi ditunda karena keterbatasan dana. HRD akan diberi notifikasi.</div>
            )}

            {actionType === "rejected" && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700"><XCircle className="w-4 h-4 inline mr-1"/>Promosi akan ditolak. Karyawan akan diberi notifikasi.</div>
            )}

            {actionType === "adjusted" ? null : (
              <div><label className="text-xs font-medium text-slate-600 mb-1 block">Catatan Finance</label>
                <textarea value={actionNotes} onChange={e => setActionNotes(e.target.value)} placeholder="Alasan keputusan..." className="w-full h-20 rounded-xl border border-slate-300 px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-slate-400"/>
              </div>
            )}

            {actionMsg && <p className={cn("text-sm", actionError ? "text-red-600" : "text-slate-500")}>{actionMsg}</p>}

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setActionOpen(false)} className="flex-1 h-10 rounded-xl border-slate-300">Batal</Button>
              <Button onClick={handleAction} disabled={actionLoading}
                className={cn("flex-1 h-10 rounded-xl text-white",
                  actionType === "approved" ? "bg-emerald-600 hover:bg-emerald-700" : actionType === "adjusted" ? "bg-teal-600 hover:bg-teal-700" : actionType === "deferred" ? "bg-amber-600 hover:bg-amber-700" : "bg-red-600 hover:bg-red-700")}>
                {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin"/>}
                {actionType === "approved" ? "Setujui" : actionType === "adjusted" ? "Simpan" : actionType === "deferred" ? "Tunda" : "Tolak"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
