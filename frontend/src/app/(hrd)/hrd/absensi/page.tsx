"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, ChevronLeft, ChevronRight, CheckCircle2, AlertTriangle, XCircle, UserX, Pencil, Save, X, LogIn, LogOut, Clock } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) throw new Error("Gagal");
  return r.json();
}

interface AttRecord {
  id: string; employee_name: string; nip: string; department: string;
  clock_in: string; clock_out: string | null; status: string; date: string; duration_minutes: number | null;
}

const statusConfig: Record<string, { icon: React.ReactNode; className: string }> = {
  present: { icon: <CheckCircle2 className="w-3.5 h-3.5" />, className: "bg-emerald-50 text-emerald-600 border-emerald-200" },
  late: { icon: <AlertTriangle className="w-3.5 h-3.5" />, className: "bg-amber-50 text-amber-600 border-amber-200" },
  absent: { icon: <XCircle className="w-3.5 h-3.5" />, className: "bg-red-50 text-red-600 border-red-200" },
};

const MONTHS = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const DAYS = ["Min","Sen","Sel","Rab","Kam","Jum","Sab"];

function formatTime(d: string) { return new Date(d).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"}); }
function formatDur(m: number|null) { if (!m) return "—"; const h=Math.floor(m/60); const mi=Math.round(m%60); return h>0?`${h}j ${mi}m`:`${mi}m`; }

export default function AbsensiPage() {
  const [tab, setTab] = useState<"saya" | "karyawan">("saya");

  // Personal
  const [myToday, setMyToday] = useState<AttRecord | null>(null);
  const [myMonthRecords, setMyMonthRecords] = useState<AttRecord[]>([]);
  const [myLoading, setMyLoading] = useState(true);
  const [clockLoading, setClockLoading] = useState(false);
  const [clockMsg, setClockMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [myMonth, setMyMonth] = useState(new Date().toISOString().slice(0,7));
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(t); }, []);

  // Karyawan
  const [records, setRecords] = useState<AttRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFil, setStatusFil] = useState("");
  const [month, setMonth] = useState(new Date().toISOString().slice(0,7));
  const [absentList, setAbsentList] = useState<Array<{ employee_id: string; full_name: string; nip: string; department: string }>>([]);
  const [absentLoading, setAbsentLoading] = useState(false);
  const [calData, setCalData] = useState<Record<string, Array<{employee_name:string;department:string;type:string;reason:string}>>>({});
  const [calLoading, setCalLoading] = useState(false);
  const [showCal, setShowCal] = useState(false);
  const limit = 15;

  const [editOpen, setEditOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<AttRecord | null>(null);
  const [editForm, setEditForm] = useState({ clock_in: "", clock_out: "", status: "" });
  const [editSaving, setEditSaving] = useState(false);
  const [editMsg, setEditMsg] = useState("");

  // ---- Personal ----

  const fetchMyData = useCallback(async () => {
    setMyLoading(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const data = await api<{ data: AttRecord[] }>(`/api/attendance/my-report?month=${myMonth}&limit=31`);
      setMyMonthRecords(data.data || []);
      setMyToday((data.data || []).find(r => r.date === today) || null);
    } catch {} finally { setMyLoading(false); }
  }, [myMonth]);

  useEffect(() => { (async () => { await fetchMyData(); })(); }, [fetchMyData]);

  async function handleClockIn() {
    setClockLoading(true); setClockMsg(null);
    try {
      const r = await fetch(`${API_URL}/api/attendance/clock-in`, { method: "POST", headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" }, body: JSON.stringify({ notes: "" }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || "Gagal");
      setMyToday(d);
      fetchMyData();
      setClockMsg({ text: "Berhasil absen masuk", ok: true });
    } catch (e) { setClockMsg({ text: e instanceof Error ? e.message : "Gagal", ok: false }); }
    finally { setClockLoading(false); }
  }
  async function handleClockOut() {
    setClockLoading(true); setClockMsg(null);
    try {
      const r = await fetch(`${API_URL}/api/attendance/clock-out`, { method: "POST", headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" }, body: JSON.stringify({ notes: "" }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || "Gagal");
      setMyToday(d);
      fetchMyData();
      setClockMsg({ text: "Berhasil absen keluar", ok: true });
    } catch (e) { setClockMsg({ text: e instanceof Error ? e.message : "Gagal", ok: false }); }
    finally { setClockLoading(false); }
  }

  function renderMyCalendar() {
    const [y, m] = myMonth.split("-").map(Number);
    const firstDay = new Date(y, m - 1, 1);
    const lastDay = new Date(y, m, 0);
    const startPad = firstDay.getDay();
    const days: Array<{ date: number; day: number; status: string | null }> = [];
    for (let i = 0; i < startPad; i++) days.push({ date: 0, day: 0, status: null });
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const ds = `${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
      const rec = myMonthRecords.find(r => r.date === ds);
      days.push({ date: d, day: new Date(y, m - 1, d).getDay(), status: rec?.status || null });
    }
    return days;
  }

  const mySummary = myMonthRecords.reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {} as Record<string, number>);
  const nowTime = now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

  // ---- Karyawan ----

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ month, page: String(page), limit: String(limit) });
      if (statusFil) p.set("status", statusFil);
      const data = await api<{ data: AttRecord[]; total: number }>(`/api/attendance/report?${p}`);
      setRecords(data.data || []);
      setTotal(data.total || 0);
    } catch {} finally { setLoading(false); }
  }, [month, page, statusFil]);

  const fetchAbsent = useCallback(async () => {
    try {
      const data = await api<{ absent_employees: Array<{ employee_id: string; full_name: string; nip: string; department: string }> }>("/api/attendance/absent-today");
      setAbsentList(data.absent_employees || []);
    } catch {}
  }, []);

  useEffect(() => { (async () => { await fetchRecords(); })(); }, [fetchRecords]);
  useEffect(() => { (async () => { await fetchAbsent(); })(); }, [fetchAbsent]);
  useEffect(() => {
    (async () => {
      setCalLoading(true);
      try {
        const data = await api<{ days: Record<string, Array<{employee_name:string;department:string;type:string;reason:string}>> }>(`/api/leaves/team-calendar?month=${month}`);
        setCalData(data.days || {});
      } catch {} finally { setCalLoading(false); }
    })();
  }, [month]);

  async function handleMarkAbsent(employeeId: string) {
    setAbsentLoading(true);
    try {
      await fetch(`${API_URL}/api/attendance/mark-absent`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` }, body: JSON.stringify({ employee_id: employeeId }) });
      fetchAbsent(); fetchRecords();
    } catch {} finally { setAbsentLoading(false); }
  }

  function openEdit(r: AttRecord) {
    const toLocal = (d: string) => {
      const dt = new Date(d);
      return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,"0")}-${String(dt.getDate()).padStart(2,"0")}T${String(dt.getHours()).padStart(2,"0")}:${String(dt.getMinutes()).padStart(2,"0")}`;
    };
    setEditRecord(r);
    setEditForm({ clock_in: toLocal(r.clock_in), clock_out: r.clock_out ? toLocal(r.clock_out) : "", status: r.status });
    setEditMsg("");
    setEditOpen(true);
  }

  async function handleEdit() {
    if (!editRecord) return;
    setEditSaving(true); setEditMsg("");
    try {
      const body: Record<string, string | null> = {};
      body.clock_in = new Date(editForm.clock_in).toISOString();
      body.clock_out = editForm.clock_out ? new Date(editForm.clock_out).toISOString() : null;
      body.status = editForm.status;
      await fetch(`${API_URL}/api/attendance/record/${editRecord.id}`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` }, body: JSON.stringify(body) });
      setEditOpen(false);
      fetchRecords();
    } catch (e) { setEditMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setEditSaving(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Absensi</h1>
        <p className="text-sm text-slate-500 mt-1">Kelola kehadiran Anda dan pantau karyawan</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 rounded-xl p-1 w-fit">
        <button onClick={() => setTab("saya")} className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all", tab === "saya" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700")}>Absen Saya</button>
        <button onClick={() => setTab("karyawan")} className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all", tab === "karyawan" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700")}>Absen Karyawan</button>
      </div>

      {/* ====== TAB: ABSEN SAYA ====== */}
      {tab === "saya" && (
        <div className="space-y-6">
          {/* Clock Card */}
          <Card className="shadow-sm border-slate-200 overflow-hidden">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">
                    Hari Ini — {now.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  </CardTitle>
                  <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1"><Clock className="w-3 h-3"/>08:00–17:00 · toleransi 15m</p>
                </div>
                <span className="text-sm font-mono text-slate-400 tabular-nums">{nowTime}</span>
              </div>
            </CardHeader>
            <CardContent>
              {myLoading ? (
                <div className="flex items-center justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
              ) : (
                <div className="space-y-4">
                  {myToday ? (
                    <div className={cn("rounded-xl border p-4", statusConfig[myToday.status]?.className.replace("bg-","bg-").replace("border-","border-").replace("text-","text-"))}>
                      <div className="flex items-center gap-2">
                        <Badge className={cn("text-[11px] border", statusConfig[myToday.status]?.className)}>
                          {statusConfig[myToday.status]?.icon}<span className="ml-1">{myToday.status === "present" ? "Hadir" : myToday.status === "late" ? "Terlambat" : "Tidak Hadir"}</span>
                        </Badge>
                        <span className="text-sm text-slate-600">
                          {formatTime(myToday.clock_in)} {myToday.clock_out ? `— ${formatTime(myToday.clock_out)}` : ""}
                          {myToday.duration_minutes && <span className="text-slate-400 ml-1">· {formatDur(myToday.duration_minutes)}</span>}
                        </span>
                        {myToday.clock_out && <Badge className="text-[10px] bg-emerald-50 text-emerald-600 border-emerald-200">Selesai</Badge>}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/50 p-4 text-center">
                      <p className="text-sm font-medium text-amber-700">Anda belum absen hari ini</p>
                      <p className="text-xs text-amber-500 mt-1">Klik tombol Masuk untuk clock in</p>
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Button disabled={clockLoading || !!myToday} onClick={handleClockIn} className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 flex-1">
                      {clockLoading && !myToday ? <Loader2 className="w-4 h-4 mr-2 animate-spin"/> : <LogIn className="w-4 h-4 mr-2"/>}Masuk
                    </Button>
                    <Button disabled={clockLoading || !myToday || !!myToday?.clock_out} onClick={handleClockOut} className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 flex-1">
                      <LogOut className="w-4 h-4 mr-2"/>Keluar
                    </Button>
                    <Button variant="outline" onClick={() => window.location.href = "/pegawai/pengajuan"} className="h-11 rounded-xl border-slate-300">
                      Ajukan Cuti
                    </Button>
                  </div>
                  {clockMsg && <p className={cn("text-xs", clockMsg.ok ? "text-emerald-600" : "text-red-500")}>{clockMsg.text}</p>}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Summary */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Hadir", count: mySummary.present || 0, color: "text-emerald-600", bg: "bg-emerald-50" },
              { label: "Terlambat", count: mySummary.late || 0, color: "text-amber-600", bg: "bg-amber-50" },
              { label: "Tidak Hadir", count: mySummary.absent || 0, color: "text-red-600", bg: "bg-red-50" },
            ].map(s => (
              <Card key={s.label} className="shadow-sm border-slate-200 text-center">
                <CardContent className="py-3">
                  <div className={cn("text-2xl font-bold", s.color)}>{s.count}</div>
                  <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Personal Calendar */}
          <Card className="shadow-sm border-slate-200">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">
                  {MONTHS[parseInt(myMonth.split("-")[1])-1]} {myMonth.split("-")[0]}
                </CardTitle>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" className="h-8 w-8 p-0 rounded-lg" onClick={() => {
                    const [y, m] = myMonth.split("-").map(Number);
                    setMyMonth(m === 1 ? `${y-1}-12` : `${y}-${String(m-1).padStart(2,"0")}`);
                  }}><ChevronLeft className="w-4 h-4"/></Button>
                  <Button variant="outline" size="sm" className="h-8 w-8 p-0 rounded-lg" onClick={() => {
                    const [y, m] = myMonth.split("-").map(Number);
                    setMyMonth(m === 12 ? `${y+1}-01` : `${y}-${String(m+1).padStart(2,"0")}`);
                  }}><ChevronRight className="w-4 h-4"/></Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center">
                {DAYS.map(d => <div key={d} className="text-[10px] font-medium text-slate-400 py-1">{d}</div>)}
                {renderMyCalendar().map((d, i) => (
                  <div key={i} className={cn("aspect-square flex items-center justify-center rounded-lg text-xs", d.date === 0 ? "" : "hover:bg-slate-50")}>
                    {d.date > 0 && (
                      <div className="flex flex-col items-center">
                        <span className={cn(d.status === "present" ? "text-emerald-600 font-semibold" : d.status === "late" ? "text-amber-600 font-semibold" : d.status === "absent" ? "text-red-600 font-semibold" : "text-slate-600")}>
                          {d.date}
                        </span>
                        {d.status && <div className={cn("w-1.5 h-1.5 rounded-full mt-0.5", d.status === "present" ? "bg-emerald-400" : d.status === "late" ? "bg-amber-400" : "bg-red-400")} />}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ====== TAB: ABSEN KARYAWAN ====== */}
      {tab === "karyawan" && (
        <div className="space-y-6">
          {/* Belum Absen */}
          {absentList.length > 0 && (
            <Card className="shadow-sm border-amber-200 bg-amber-50/30">
              <CardHeader className="pb-2"><CardTitle className="text-base font-semibold text-amber-800">Belum Absen Hari Ini ({absentList.length})</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-1">
                  {absentList.map(a => (
                    <div key={a.employee_id} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-amber-100/50">
                      <div><p className="text-sm text-slate-700">{a.department} · {a.nip} · <span className="font-medium text-slate-900">{a.full_name}</span></p></div>
                      <Button size="sm" variant="outline" disabled={absentLoading} onClick={()=>handleMarkAbsent(a.employee_id)} className="h-8 text-xs border-red-200 text-red-600 hover:bg-red-50 rounded-lg"><UserX className="w-3 h-3 mr-1"/>Tandai Absen</Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Filters */}
          <div className="flex flex-wrap gap-3 items-center">
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" className="h-9 w-9 p-0 rounded-lg" onClick={() => { const [y,m]=month.split("-").map(Number); setMonth(m===1?`${y-1}-12`:`${y}-${String(m-1).padStart(2,"0")}`); setPage(1); }}><ChevronLeft className="w-4 h-4"/></Button>
              <span className="text-sm font-medium text-slate-700 min-w-[130px] text-center">{MONTHS[parseInt(month.split("-")[1])-1]} {month.split("-")[0]}</span>
              <Button variant="outline" size="sm" className="h-9 w-9 p-0 rounded-lg" onClick={() => { const [y,m]=month.split("-").map(Number); setMonth(m===12?`${y+1}-01`:`${y}-${String(m+1).padStart(2,"0")}`); setPage(1); }}><ChevronRight className="w-4 h-4"/></Button>
            </div>
            <select className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-sm" value={statusFil} onChange={e=>{setStatusFil(e.target.value);setPage(1);}}>
              <option value="">Semua Status</option><option value="present">Hadir</option><option value="late">Terlambat</option><option value="absent">Tidak Hadir</option>
            </select>
            <button onClick={() => setShowCal(!showCal)} className={cn("h-9 px-3 rounded-xl border text-sm font-medium transition-colors", showCal ? "bg-teal-50 text-teal-700 border-teal-200" : "border-slate-300 text-slate-500 hover:bg-slate-50")}>
              {showCal ? "Sembunyikan" : "Kalender Tim"}
            </button>
            <p className="text-xs text-slate-400 ml-auto">{total} record</p>
          </div>

          {/* Team Calendar */}
          {showCal && (
            <Card className="shadow-sm border-slate-200">
              <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Cuti & Izin Tim — {new Date(month + "-01").toLocaleDateString("id-ID", {month: "long", year: "numeric"})}</CardTitle></CardHeader>
              <CardContent>
                {calLoading ? <div className="flex items-center justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-slate-400"/></div>
                : Object.keys(calData).length === 0 ? <div className="text-center py-10 text-slate-500">Tidak ada cuti/izin di bulan ini</div>
                : <div className="space-y-2">{Object.entries(calData).sort().map(([date, items]) => (
                  <div key={date} className="rounded-xl border border-slate-200 p-3">
                    <p className="text-xs font-semibold text-slate-500 mb-2">{new Date(date).toLocaleDateString("id-ID", {weekday: "long", day: "numeric", month: "short"})}</p>
                    <div className="space-y-1.5">
                      {items.map((item, i) => (
                        <div key={i} className="flex items-center gap-2 text-sm">
                          <Badge className={cn("text-[10px]", item.type === "sakit" ? "bg-red-50 text-red-600 border-red-200" : item.type === "cuti_tahunan" ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-amber-50 text-amber-600 border-amber-200")}>
                            {item.type === "cuti_tahunan" ? "Cuti" : item.type === "sakit" ? "Sakit" : item.type === "izin" ? "Izin" : item.type}
                          </Badge>
                          <span className="font-medium text-slate-900 text-xs">{item.employee_name}</span>
                          <span className="text-slate-400 text-[10px]">{item.department}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}</div>}
              </CardContent>
            </Card>
          )}

          {/* Table */}
          <Card className="shadow-sm border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-slate-200 bg-slate-50">
                  {["Nama","NIP","Tanggal","Masuk","Keluar","Durasi","Status",""].map(h=><th key={h} className="text-left px-4 py-3 font-medium text-slate-500 text-xs uppercase tracking-wider">{h}</th>)}
                </tr></thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={8} className="px-4 py-16 text-center"><Loader2 className="w-5 h-5 animate-spin text-slate-400 mx-auto"/><p className="text-sm text-slate-400 mt-2">Memuat...</p></td></tr>
                  ) : records.length===0 ? (
                    <tr><td colSpan={7} className="px-4 py-16 text-center text-slate-500">Tidak ada data absensi</td></tr>
                  ) : records.map(r => (
                    <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                      <td className="px-4 py-3 font-medium text-slate-900">{r.employee_name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{r.nip}</td>
                      <td className="px-4 py-3 text-slate-600 text-xs">{new Date(r.date).toLocaleDateString("id-ID")}</td>
                      <td className="px-4 py-3 text-slate-600">{formatTime(r.clock_in)}</td>
                      <td className="px-4 py-3 text-slate-600">{r.clock_out?formatTime(r.clock_out):"—"}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDur(r.duration_minutes)}</td>
                      <td className="px-4 py-3">
                        <Badge className={cn("text-[10px] border", statusConfig[r.status]?.className || "bg-slate-100")}>
                          {statusConfig[r.status]?.icon}<span className="ml-1">{r.status==="present"?"Hadir":r.status==="late"?"Terlambat":"Tidak Hadir"}</span>
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => openEdit(r)}><Pencil className="w-3 h-3 mr-1"/>Edit</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
              <p className="text-xs text-slate-500">Halaman {page} dari {Math.ceil(total/limit)||1}</p>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" disabled={page<=1} onClick={()=>setPage(p=>p-1)} className="h-8 w-8 p-0 rounded-lg"><ChevronLeft className="w-4 h-4"/></Button>
                <Button variant="outline" size="sm" disabled={page>=Math.ceil(total/limit)} onClick={()=>setPage(p=>p+1)} className="h-8 w-8 p-0 rounded-lg"><ChevronRight className="w-4 h-4"/></Button>
              </div>
            </div>
          </Card>

          {/* Edit Modal */}
          {editOpen && editRecord && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={()=>setEditOpen(false)}/>
              <div className="relative z-10 w-full max-w-md rounded-2xl bg-white shadow-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-lg">Edit Absensi — {editRecord.employee_name}</h3>
                  <button onClick={()=>setEditOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5"/></button>
                </div>
                <div className="space-y-3">
                  <div><label className="text-xs text-slate-500">Tanggal</label><p className="text-sm font-medium">{new Date(editRecord.date).toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})}</p></div>
                  <div><label className="text-xs text-slate-500 mb-1 block">Jam Masuk</label><Input type="datetime-local" value={editForm.clock_in} onChange={e=>setEditForm(f=>({...f,clock_in:e.target.value}))} className="h-10 rounded-xl border-slate-300 text-sm"/></div>
                  <div><label className="text-xs text-slate-500 mb-1 block">Jam Keluar</label><Input type="datetime-local" value={editForm.clock_out} onChange={e=>setEditForm(f=>({...f,clock_out:e.target.value}))} className="h-10 rounded-xl border-slate-300 text-sm"/></div>
                  <div><label className="text-xs text-slate-500 mb-1 block">Status</label>
                    <select value={editForm.status} onChange={e=>setEditForm(f=>({...f,status:e.target.value}))} className="h-10 rounded-xl border border-slate-300 px-3 text-sm w-full">
                      <option value="present">Hadir</option><option value="late">Terlambat</option><option value="absent">Tidak Hadir</option>
                    </select>
                  </div>
                  {editMsg && <div className="text-sm p-3 rounded-xl bg-red-50 text-red-700 border border-red-200">{editMsg}</div>}
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={()=>setEditOpen(false)} className="flex-1 h-10 rounded-xl border-slate-300">Batal</Button>
                    <Button onClick={handleEdit} disabled={editSaving} className="flex-1 h-10 rounded-xl bg-slate-800 hover:bg-slate-700">{editSaving?<Loader2 className="w-4 h-4 mr-2 animate-spin"/>:<Save className="w-4 h-4 mr-2"/>}Simpan</Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
