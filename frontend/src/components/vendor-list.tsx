"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Building2, FileText } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

function formatRp(n: number): string { return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n); }

interface Vendor { id: string; name: string; category: string; contact: string; phone: string; email: string; pending_invoices: number; }
interface Invoice { id: string; vendor_id: string; vendor_name: string; invoice_number: string; amount: number; due_date: string; description: string; status: string; paid_at: string | null; }

const statusBadge: Record<string, { label: string }> = {
  pending: { label: "Menunggu" },
  paid: { label: "Dibayar" },
};

export default function VendorList() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"vendor" | "invoice">("invoice");
  const [showVendorForm, setShowVendorForm] = useState(false);
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [vform, setVform] = useState({ name: "", contact: "", phone: "", email: "" });
  const [iform, setIform] = useState({ vendor_id: "", invoice_number: "", amount: "", due_date: new Date().toISOString().slice(0,10), description: "" });
  const [amountDisplay, setAmountDisplay] = useState("");

  function generateInvoiceNumber() {
    const now = new Date();
    const date = now.toISOString().slice(0,10).replace(/-/g,"");
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    return `INV-${date}-${rand}`;
  }
  const [saving, setSaving] = useState(false);
  const [paying, setPaying] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [v, i] = await Promise.all([
        api<{ data: Vendor[] }>("/api/finance/vendors"),
        api<{ data: Invoice[] }>(`/api/finance/invoices?${statusFilter ? `status=${statusFilter}` : ""}&limit=50`),
      ]);
      setVendors(v.data || []);
      setInvoices(i.data || []);
    } catch {} finally { setLoading(false); }
  }, [statusFilter]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [v, i] = await Promise.all([
          api<{ data: Vendor[] }>("/api/finance/vendors"),
          api<{ data: Invoice[] }>(`/api/finance/invoices?${statusFilter ? `status=${statusFilter}` : ""}&limit=50`),
        ]);
        setVendors(v.data || []);
        setInvoices(i.data || []);
      } catch {} finally { setLoading(false); }
    })();
  }, [statusFilter]);

  async function saveVendor(e: React.FormEvent) {
    e.preventDefault(); if (!vform.name) return;
    setSaving(true); setMsg("");
    try {
      await api("/api/finance/vendors", { method: "POST", body: JSON.stringify(vform) });
      setVform({ name: "", contact: "", phone: "", email: "" }); setShowVendorForm(false);
      setMsg("Vendor ditambahkan"); setTimeout(() => setMsg(""), 3000); fetchAll();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  async function saveInvoice(e: React.FormEvent) {
    e.preventDefault(); if (!iform.vendor_id || !iform.amount) return;
    setSaving(true); setMsg("");
    try {
      await api("/api/finance/invoices", { method: "POST", body: JSON.stringify({ ...iform, amount: parseFloat(iform.amount) }) });
      setIform({ vendor_id: "", invoice_number: "", amount: "", due_date: new Date().toISOString().slice(0,10), description: "" }); setAmountDisplay(""); setShowInvoiceForm(false);
      setMsg("Invoice ditambahkan"); setTimeout(() => setMsg(""), 3000); fetchAll();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  async function payInvoice(id: string) {
    setPaying(id); setMsg("");
    try {
      await api(`/api/finance/invoices/${id}/pay`, { method: "POST" });
      setMsg("Invoice dibayar"); setTimeout(() => setMsg(""), 3000);
      fetchAll();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setPaying(null); }
  }

  async function downloadInvoice(id: string, invoiceNumber: string) {
    try {
      const res = await api<{ invoice_number: string; invoice_pdf_base64?: string; invoice_html_base64?: string }>(`/api/finance/invoices/${id}/download`);
      const filename = `Invoice_${res.invoice_number || invoiceNumber}.pdf`;
      if (res.invoice_pdf_base64) {
        const bytes = Uint8Array.from(atob(res.invoice_pdf_base64), c => c.charCodeAt(0));
        const blob = new Blob([bytes], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = filename; a.click();
        URL.revokeObjectURL(url);
      } else if (res.invoice_html_base64) {
        const html = atob(res.invoice_html_base64);
        const blob = new Blob([html], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal download"); setTimeout(() => setMsg(""), 3000); }
  }

  return (
    <div className="space-y-4">
      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil") || msg.includes("ditambahkan") || msg.includes("dibayar") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 w-fit">
        {[
          { key: "invoice" as const, label: "Invoice", icon: <FileText className="w-4 h-4"/> },
          { key: "vendor" as const, label: "Vendor", icon: <Building2 className="w-4 h-4"/> },
        ].map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
              tab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700")}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {tab === "vendor" && (
        <>
        <div className="flex justify-end">
          <Button onClick={() => setShowVendorForm(!showVendorForm)} className="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs"><Plus className="w-3 h-3 mr-1"/>{showVendorForm ? "Tutup" : "Vendor Baru"}</Button>
        </div>
        {showVendorForm && (
          <Card className="shadow-sm border-slate-200">
            <CardContent className="p-4">
              <form onSubmit={saveVendor} className="flex gap-2 flex-wrap items-end">
                <Input value={vform.name} onChange={e => setVform(f=>({...f,name:e.target.value}))} placeholder="Nama vendor" className="h-9 w-44 rounded-lg border-slate-300 text-xs" required/>
                <Input value={vform.contact} onChange={e => setVform(f=>({...f,contact:e.target.value}))} placeholder="Contact person" className="h-9 w-36 rounded-lg border-slate-300 text-xs"/>
                <Input value={vform.phone} onChange={e => setVform(f=>({...f,phone:e.target.value}))} placeholder="Telepon" className="h-9 w-32 rounded-lg border-slate-300 text-xs"/>
                <Input value={vform.email} onChange={e => setVform(f=>({...f,email:e.target.value}))} placeholder="Email" className="h-9 w-40 rounded-lg border-slate-300 text-xs"/>
                <Button type="submit" disabled={saving} className="h-9 rounded-lg bg-slate-800 text-xs">{saving?<Loader2 className="w-3 h-3 animate-spin"/>:"Simpan"}</Button>
              </form>
            </CardContent>
          </Card>
        )}
        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-0">
            {vendors.length === 0 ? (
              <div className="text-center py-12"><Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3"/><p className="text-slate-500">Belum ada vendor</p></div>
            ) : (
              <div className="divide-y divide-slate-100">
                {vendors.map(v => (
                  <div key={v.id} className="p-4 flex items-center gap-3">
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-900">{v.name}</p>
                      <p className="text-xs text-slate-500">{[v.category, v.contact, v.phone, v.email].filter(Boolean).join(" · ")}</p>
                    </div>
                    {v.pending_invoices > 0 && <Badge className="bg-amber-50 text-amber-600 border-amber-200 text-xs">{v.pending_invoices} invoice menunggu</Badge>}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        </>
      )}

      {tab === "invoice" && (
        <>
        <div className="flex items-center justify-between">
          <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs">
            <option value="">Semua Status</option>
            <option value="pending">Menunggu</option>
            <option value="paid">Dibayar</option>
          </select>
          <Button onClick={() => { setShowInvoiceForm(!showInvoiceForm); if (!showInvoiceForm) setIform(f => ({...f, invoice_number: generateInvoiceNumber()})); }} className="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs"><Plus className="w-3 h-3 mr-1"/>{showInvoiceForm ? "Tutup" : "Invoice Baru"}</Button>
        </div>

        {showInvoiceForm && (
          <Card className="shadow-sm border-slate-200">
            <CardContent className="p-4">
              <form onSubmit={saveInvoice} className="flex gap-2 flex-wrap items-end">
                <select value={iform.vendor_id} onChange={e => setIform(f=>({...f, vendor_id: e.target.value}))} className="h-9 rounded-lg border border-slate-300 px-2 text-xs" required>
                  <option value="">Pilih vendor</option>
                  {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
                <Input value={iform.invoice_number} onChange={e => setIform(f=>({...f, invoice_number: e.target.value}))} placeholder="No. Invoice" className="h-9 w-36 rounded-lg border-slate-300 text-xs"/>
                <Input type="text" value={amountDisplay} onChange={e => {
                  const raw = e.target.value.replace(/\D/g, "");
                  setIform(f=>({...f, amount: raw}));
                  setAmountDisplay(raw ? parseInt(raw).toLocaleString("id-ID") : "");
                }} placeholder="Jumlah (Rp)" className="h-9 w-36 rounded-lg border-slate-300 text-xs" required/>
                <Input type="date" value={iform.due_date} onChange={e => setIform(f=>({...f, due_date: e.target.value}))} className="h-9 w-36 rounded-lg border-slate-300 text-xs"/>
                <Input value={iform.description} onChange={e => setIform(f=>({...f, description: e.target.value}))} placeholder="Deskripsi" className="h-9 w-56 rounded-lg border-slate-300 text-xs"/>
                <Button type="submit" disabled={saving} className="h-9 rounded-lg bg-slate-800 text-xs">{saving?<Loader2 className="w-3 h-3 animate-spin"/>:"Simpan"}</Button>
              </form>
            </CardContent>
          </Card>
        )}

        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
            ) : invoices.length === 0 ? (
              <div className="text-center py-12"><FileText className="w-12 h-12 text-slate-300 mx-auto mb-3"/><p className="text-slate-500">Belum ada invoice</p></div>
            ) : (
              <div className="divide-y divide-slate-100">
                {invoices.map(inv => (
                  <div key={inv.id} className="p-4 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{inv.vendor_name}</p>
                        {inv.invoice_number && <span className="text-[11px] text-slate-400">{inv.invoice_number}</span>}
                        <span className="text-[11px] text-slate-500">{statusBadge[inv.status]?.label}</span>
                      </div>
                      <p className="text-xs text-slate-500">{inv.description}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <p className="text-xs font-bold text-slate-900">{formatRp(inv.amount)}</p>
                        <p className="text-[10px] text-slate-400">Jatuh tempo: {new Date(inv.due_date).toLocaleDateString("id-ID")}</p>
                      </div>
                    </div>
                    {inv.status === "pending" && (
                      <Button size="sm" onClick={() => payInvoice(inv.id)} disabled={paying === inv.id}
                        variant="outline" className="h-8 text-xs border-slate-200 text-emerald-600 hover:bg-slate-50 hover:text-emerald-600 hover:scale-105 active:scale-95 transition-all duration-150 rounded-lg">
                        {paying === inv.id ? <Loader2 className="w-3 h-3 mr-1 animate-spin"/> : null}Bayar
                      </Button>
                    )}
                    {inv.status === "paid" && (
                      <Button size="sm" onClick={() => downloadInvoice(inv.id, inv.invoice_number)}
                        variant="outline" className="h-8 text-xs border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800 hover:scale-105 active:scale-95 transition-all duration-150 rounded-lg">
                        Unduh Invoice
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        </>
      )}
    </div>
  );
}
