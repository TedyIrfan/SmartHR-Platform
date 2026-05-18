"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Plus, FileWarning, ChevronRight } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

function formatRp(n: number): string { return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n); }

interface Tax {
  id: string; type: string; type_label: string; period: string;
  amount: number; dpp: number; due_date: string; status: string;
  notes: string; billing_id: string; ntpn: string; paid_at: string | null;
}

interface CalcResult {
  type: string; type_label: string; period: string;
  amount: number; dpp: number; detail: string;
  rate?: number; employee_count?: number;
  pph_final_category?: string; pph_final_category_label?: string;
}

const TAX_TYPES = [
  { value: "pph21", label: "PPh 21 (Karyawan)" },
  { value: "ppn", label: "PPN (11%)" },
  { value: "pph_badan", label: "PPh Badan (22%)" },
  { value: "pph_final", label: "PPh Final" },
];

const PPH_FINAL_CATS = [
  { value: "sewa", label: "Sewa Tanah/Bangunan (10%)" },
  { value: "konstruksi_kecil", label: "Jasa Konstruksi Kecil (2%)" },
  { value: "konstruksi_menengah", label: "Jasa Konstruksi Menengah/Besar (3%)" },
  { value: "umkm", label: "UMKM < 4,8M/tahun (0,5%)" },
];

const STEPS = ["Kalkulasi", "ID Billing", "Bayar", "NTPN"];

export default function TaxList() {
  const [items, setItems] = useState<Tax[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [msg, setMsg] = useState("");

  // Wizard state
  const [showWizard, setShowWizard] = useState(false);
  const [step, setStep] = useState(0);
  const [calcLoading, setCalcLoading] = useState(false);
  const [calcResult, setCalcResult] = useState<CalcResult | null>(null);
  const [savedTaxId, setSavedTaxId] = useState<string | null>(null);
  const [ntpnLoading, setNtpnLoading] = useState(false);

  // Step 1 inputs
  const [taxType, setTaxType] = useState("pph21");
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [dppRaw, setDppRaw] = useState("");
  const [dppDisplay, setDppDisplay] = useState("");
  const [finalCat, setFinalCat] = useState("sewa");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  // Step 2 inputs
  const [billingId, setBillingId] = useState("");

  // Step 4 inputs
  const [ntpn, setNtpn] = useState("");

  // NTPN for existing pending items
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payModal, setPayModal] = useState(false);
  const [payNtpn, setPayNtpn] = useState("");
  const [payLoading, setPayLoading] = useState(false);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      const d = await api<{ data: Tax[] }>(`/api/finance/taxes?${params}`);
      setItems(d.data || []);
    } catch { } finally { setLoading(false); }
  }, [statusFilter]);

  useEffect(() => { (async () => { await fetchItems(); })(); }, [fetchItems]);

  function resetWizard() {
    setStep(0); setCalcResult(null); setSavedTaxId(null);
    setTaxType("pph21"); setPeriod(new Date().toISOString().slice(0, 7));
    setDppRaw(""); setDppDisplay(""); setFinalCat("sewa");
    setDueDate(""); setNotes(""); setBillingId(""); setNtpn("");
  }

  async function handleCalculate() {
    setCalcLoading(true); setMsg("");
    try {
      const res = await api<CalcResult>("/api/finance/taxes/calculate", {
        method: "POST",
        body: JSON.stringify({ type: taxType, period, dpp: parseFloat(dppRaw) || 0, pph_final_category: finalCat }),
      });
      setCalcResult(res);
      setStep(1);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal menghitung"); }
    finally { setCalcLoading(false); }
  }

  async function handleSaveBilling() {
    if (!calcResult) return;
    setCalcLoading(true); setMsg("");
    try {
      // Save tax record first
      const res = await api<{ id: string }>("/api/finance/taxes", {
        method: "POST",
        body: JSON.stringify({
          type: calcResult.type, period: calcResult.period,
          amount: calcResult.amount, dpp: calcResult.dpp,
          due_date: dueDate, notes, billing_id: billingId,
        }),
      });
      setSavedTaxId(res.id);
      setStep(2);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal menyimpan"); }
    finally { setCalcLoading(false); }
  }

  async function handleConfirmPay() {
    if (!savedTaxId) return;
    // Update billing_id if changed
    if (billingId) {
      try {
        await api(`/api/finance/taxes/${savedTaxId}/billing`, {
          method: "PATCH", body: JSON.stringify({ billing_id: billingId }),
        });
      } catch { }
    }
    setStep(3);
  }

  async function handleSubmitNtpn() {
    if (!savedTaxId || !ntpn.trim()) return;
    setNtpnLoading(true); setMsg("");
    try {
      await api(`/api/finance/taxes/${savedTaxId}/pay`, {
        method: "POST", body: JSON.stringify({ ntpn }),
      });
      setMsg("Pajak berhasil dibayar dan dicatat");
      setTimeout(() => setMsg(""), 4000);
      setShowWizard(false); resetWizard(); fetchItems();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setNtpnLoading(false); }
  }

  async function handlePayExisting() {
    if (!payingId || !payNtpn.trim()) return;
    setPayLoading(true); setMsg("");
    try {
      await api(`/api/finance/taxes/${payingId}/pay`, {
        method: "POST", body: JSON.stringify({ ntpn: payNtpn }),
      });
      setMsg("Pajak berhasil dibayar"); setTimeout(() => setMsg(""), 3000);
      setPayModal(false); setPayingId(null); setPayNtpn(""); fetchItems();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setPayLoading(false); }
  }

  const totalPending = items.filter(t => t.status === "pending").reduce((s, t) => s + t.amount, 0);
  const needsDpp = taxType === "ppn" || taxType === "pph_badan" || taxType === "pph_final";

  return (
    <div className="space-y-4">
      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500 mb-1">Total Pajak Belum Dibayar</div>
          <div className="text-lg font-bold text-slate-900">{formatRp(totalPending)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500 mb-1">Jumlah Kewajiban</div>
          <div className="text-lg font-bold text-slate-700">{items.filter(t => t.status === "pending").length}</div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs">
          <option value="">Semua Status</option>
          <option value="pending">Belum Dibayar</option>
          <option value="paid">Sudah Dibayar</option>
        </select>
        <Button onClick={() => { setShowWizard(true); resetWizard(); }} className="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs">
          <Plus className="w-3 h-3 mr-1" />Catat Pajak
        </Button>
      </div>

      <Card className="shadow-sm border-slate-200">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400" /></div>
          ) : items.length === 0 ? (
            <div className="text-center py-12"><FileWarning className="w-12 h-12 text-slate-300 mx-auto mb-3" /><p className="text-slate-500">Belum ada catatan pajak</p></div>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map(t => (
                <div key={t.id} className="p-4 flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-slate-900">{t.type_label}</p>
                      <span className="text-[11px] text-slate-400">{t.period}</span>
                      <span className="text-[11px] text-slate-500">{t.status === "paid" ? "Dibayar" : "Menunggu"}</span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <p className="text-xs font-bold text-slate-900">{formatRp(t.amount)}</p>
                      {t.dpp > 0 && <p className="text-[10px] text-slate-400">DPP: {formatRp(t.dpp)}</p>}
                      <p className="text-[10px] text-slate-400">Jatuh tempo: {new Date(t.due_date).toLocaleDateString("id-ID")}</p>
                    </div>
                    {t.billing_id && <p className="text-[10px] text-slate-400 mt-0.5">ID Billing: <span className="font-mono">{t.billing_id}</span></p>}
                    {t.ntpn && <p className="text-[10px] text-slate-400 mt-0.5">NTPN: <span className="font-mono">{t.ntpn}</span></p>}
                    {t.notes && <p className="text-xs text-slate-500 mt-0.5">{t.notes}</p>}
                  </div>
                  {t.status === "pending" && (
                    <Button size="sm" onClick={() => { setPayingId(t.id); setPayNtpn(""); setPayModal(true); }}
                      variant="outline" className="h-8 text-xs border-slate-200 text-emerald-600 hover:bg-slate-50 hover:text-emerald-600 hover:scale-105 active:scale-95 transition-all duration-150 rounded-lg flex-shrink-0">
                      Bayar
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Wizard Modal */}
      {showWizard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => { setShowWizard(false); resetWizard(); }} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-2xl p-6">

            {/* Step indicator */}
            <div className="flex items-center gap-1 mb-6">
              {STEPS.map((s, i) => (
                <div key={s} className="flex items-center gap-1">
                  <div className={cn("w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors",
                    i < step ? "bg-emerald-500 text-white" : i === step ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-400")}>
                    {i < step ? "✓" : i + 1}
                  </div>
                  <span className={cn("text-xs", i === step ? "text-slate-800 font-medium" : "text-slate-400")}>{s}</span>
                  {i < STEPS.length - 1 && <ChevronRight className="w-3 h-3 text-slate-300 mx-1" />}
                </div>
              ))}
            </div>

            {/* Step 0: Kalkulasi */}
            {step === 0 && (
              <div className="space-y-4">
                <h3 className="font-semibold text-slate-900">Hitung Pajak</h3>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Jenis Pajak</label>
                  <select value={taxType} onChange={e => setTaxType(e.target.value)} className="h-9 w-full rounded-lg border border-slate-300 px-3 text-sm">
                    {TAX_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Periode</label>
                  <Input type="month" value={period} onChange={e => setPeriod(e.target.value)} className="h-9 rounded-lg border-slate-300 text-sm" />
                </div>
                {needsDpp && (
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">
                      {taxType === "pph_badan" ? "Laba Bersih (Rp)" : "DPP / Nilai Bruto (Rp)"}
                    </label>
                    <Input type="text" value={dppDisplay} onChange={e => {
                      const raw = e.target.value.replace(/\D/g, "");
                      setDppRaw(raw);
                      setDppDisplay(raw ? parseInt(raw).toLocaleString("id-ID") : "");
                    }} placeholder="0" className="h-9 rounded-lg border-slate-300 text-sm" />
                  </div>
                )}
                {taxType === "pph_final" && (
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Kategori PPh Final</label>
                    <select value={finalCat} onChange={e => setFinalCat(e.target.value)} className="h-9 w-full rounded-lg border border-slate-300 px-3 text-sm">
                      {PPH_FINAL_CATS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </div>
                )}
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Jatuh Tempo</label>
                  <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="h-9 rounded-lg border-slate-300 text-sm" required />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Catatan (opsional)</label>
                  <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Catatan tambahan..." className="h-9 rounded-lg border-slate-300 text-sm" />
                </div>
                <Button onClick={handleCalculate} disabled={calcLoading || !dueDate || (needsDpp && !dppRaw)}
                  className="w-full h-10 rounded-xl bg-slate-800 hover:bg-slate-700">
                  {calcLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Hitung Pajak
                </Button>
              </div>
            )}

            {/* Step 1: Billing ID */}
            {step === 1 && calcResult && (
              <div className="space-y-4">
                <h3 className="font-semibold text-slate-900">ID Billing DJP</h3>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                  <p className="text-xs text-slate-500">Hasil Kalkulasi</p>
                  <p className="text-sm font-semibold text-slate-900">{calcResult.type_label} — {calcResult.period}</p>
                  <p className="text-xl font-bold text-slate-900">{formatRp(calcResult.amount)}</p>
                  <p className="text-xs text-slate-500">{calcResult.detail}</p>
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">ID Billing DJP Online</label>
                  <Input value={billingId} onChange={e => setBillingId(e.target.value)}
                    placeholder="Contoh: 0200001234567890" className="h-9 rounded-lg border-slate-300 text-sm font-mono" />
                  <p className="text-[10px] text-slate-400 mt-1">Buat ID Billing di djponline.pajak.go.id, lalu masukkan di sini</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setStep(0)} className="flex-1 h-10 rounded-xl border-slate-200 text-slate-600">Kembali</Button>
                  <Button onClick={handleSaveBilling} disabled={calcLoading}
                    className="flex-1 h-10 rounded-xl bg-slate-800 hover:bg-slate-700">
                    {calcLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Lanjut
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Konfirmasi Bayar */}
            {step === 2 && calcResult && (
              <div className="space-y-4">
                <h3 className="font-semibold text-slate-900">Konfirmasi Pembayaran</h3>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                  <p className="text-sm font-semibold text-slate-900">{calcResult.type_label}</p>
                  <p className="text-xl font-bold text-slate-900">{formatRp(calcResult.amount)}</p>
                  {billingId && <p className="text-xs text-slate-500">ID Billing: <span className="font-mono">{billingId}</span></p>}
                </div>
                <p className="text-sm text-slate-600">Lakukan pembayaran via Bank Persepsi/Pos menggunakan ID Billing di atas. Setelah selesai, klik Sudah Dibayar untuk memasukkan NTPN.</p>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setStep(1)} className="flex-1 h-10 rounded-xl border-slate-200 text-slate-600">Kembali</Button>
                  <Button onClick={handleConfirmPay} className="flex-1 h-10 rounded-xl bg-slate-800 hover:bg-slate-700">Sudah Dibayar</Button>
                </div>
              </div>
            )}

            {/* Step 3: NTPN */}
            {step === 3 && (
              <div className="space-y-4">
                <h3 className="font-semibold text-slate-900">Masukkan NTPN</h3>
                <p className="text-sm text-slate-500">NTPN (Nomor Transaksi Penerimaan Negara) adalah bukti sah pembayaran pajak dari bank/pos.</p>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">NTPN</label>
                  <Input value={ntpn} onChange={e => setNtpn(e.target.value)}
                    placeholder="Contoh: 0000000000000000" className="h-9 rounded-lg border-slate-300 text-sm font-mono" />
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setStep(2)} className="flex-1 h-10 rounded-xl border-slate-200 text-slate-600">Kembali</Button>
                  <Button onClick={handleSubmitNtpn} disabled={ntpnLoading || !ntpn.trim()}
                    className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700">
                    {ntpnLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Selesai
                  </Button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* Pay existing modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setPayModal(false)} />
          <div className="relative z-10 w-full max-w-sm rounded-2xl bg-white shadow-2xl p-6 space-y-4">
            <h3 className="font-semibold text-slate-900">Masukkan NTPN</h3>
            <p className="text-sm text-slate-500">Masukkan NTPN sebagai bukti sah pembayaran pajak.</p>
            <Input value={payNtpn} onChange={e => setPayNtpn(e.target.value)}
              placeholder="Nomor NTPN..." className="h-9 rounded-lg border-slate-300 text-sm font-mono" />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setPayModal(false)} className="flex-1 h-10 rounded-xl border-slate-200">Batal</Button>
              <Button onClick={handlePayExisting} disabled={payLoading || !payNtpn.trim()}
                variant="outline" className="flex-1 h-10 rounded-xl border-slate-200 text-emerald-600 hover:bg-slate-50 hover:text-emerald-600">
                {payLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Konfirmasi
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
