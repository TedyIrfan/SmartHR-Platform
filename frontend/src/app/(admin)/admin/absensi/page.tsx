"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Loader2, UserX } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }
async function api<T>(ep: string): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!r.ok) throw new Error("Gagal"); return r.json();
}

export default function AdminAbsensiPage() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0,7));
  const [records, setRecords] = useState<Array<{ employee_name: string; department: string; date: string; clock_in: string; clock_out: string | null; status: string }>>([]);
  const [absent, setAbsent] = useState<Array<{ employee_name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [markingAbsent, setMarkingAbsent] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rec, abs] = await Promise.all([
        api<{ data: Array<{ employee_name: string; department: string; date: string; clock_in: string; clock_out: string | null; status: string }> }>(`/api/attendance/report?month=${month}`).catch(()=>({data:[]})),
        api<{ data: Array<{ employee_name: string }> }>("/api/attendance/absent-today").catch(()=>({data:[]})),
      ]);
      setRecords(rec.data||[]); setAbsent(abs.data||[]);
    } catch{} finally { setLoading(false); }
  }, [month]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [rec, abs] = await Promise.all([
          api<{ data: Array<{ employee_name: string; department: string; date: string; clock_in: string; clock_out: string | null; status: string }> }>(`/api/attendance/report?month=${month}`).catch(()=>({data:[]})),
          api<{ data: Array<{ employee_name: string }> }>("/api/attendance/absent-today").catch(()=>({data:[]})),
        ]);
        setRecords(rec.data||[]); setAbsent(abs.data||[]);
      } catch{} finally { setLoading(false); }
    })();
  }, [month]);

  async function markAbsent() {
    setMarkingAbsent(true); setMsg("");
    try {
      await fetch(`${API_URL}/api/attendance/mark-absent`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      setMsg("Absensi ditandai"); setTimeout(()=>setMsg(""),3000); fetchAll();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setMarkingAbsent(false); }
  }

  const MONTHS = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
  const monthLabel = `${MONTHS[parseInt(month.split("-")[1]||"1")-1]} ${month.split("-")[0]}`;

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Rekap Absensi</h1><p className="text-sm text-slate-500 mt-1">Pantau kehadiran seluruh karyawan</p></div>

      {msg && <div className="text-sm rounded-xl px-4 py-3 border bg-emerald-50 text-emerald-700 border-emerald-200">{msg}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm text-center">
          <div className="text-xs text-slate-500 mb-1">Total Rekap</div>
          <div className="text-lg font-bold text-teal-600">{records.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm text-center">
          <div className="text-xs text-slate-500 mb-1">Belum Absen Hari Ini</div>
          <div className="text-lg font-bold text-amber-600">{absent.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm text-center">
          <Button onClick={markAbsent} disabled={markingAbsent} variant="outline" className="w-full h-full border-0 text-red-600 hover:bg-red-50">
            {markingAbsent?<Loader2 className="w-4 h-4 mr-1 animate-spin"/>:<UserX className="w-4 h-4 mr-1"/>}Mark Absent
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Badge className="bg-teal-50 text-teal-700 border-teal-200 text-xs px-3 py-1">{monthLabel}</Badge>
        <Input type="month" value={month} onChange={e=>setMonth(e.target.value)} className="h-8 w-40 rounded-lg border-slate-300 text-xs"/>
      </div>

      <Card className="shadow-sm border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50">
              {["Nama","Dept","Tanggal","Clock In","Clock Out","Status"].map(h=><th key={h} className="text-left px-3 py-3 font-medium text-slate-500 text-xs uppercase">{h}</th>)}
            </tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="text-center py-16"><Loader2 className="w-5 h-5 animate-spin text-slate-400 mx-auto"/></td></tr>
              ) : records.length===0 ? (
                <tr><td colSpan={6} className="text-center py-16 text-slate-500">Belum ada data absensi</td></tr>
              ) : records.map((r,i)=>(
                <tr key={i} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-3 py-3 font-medium text-slate-900 text-xs">{r.employee_name}</td>
                  <td className="px-3 py-3 text-xs text-slate-500">{r.department}</td>
                  <td className="px-3 py-3 text-xs text-slate-600">{r.date}</td>
                  <td className="px-3 py-3 text-xs text-slate-600">{r.clock_in}</td>
                  <td className="px-3 py-3 text-xs text-slate-500">{r.clock_out || "—"}</td>
                  <td className="px-3 py-3"><Badge className={cn("text-[10px] border", r.status==="present"?"bg-emerald-50 text-emerald-600 border-emerald-200":r.status==="late"?"bg-amber-50 text-amber-600 border-amber-200":"bg-red-50 text-red-600 border-red-200")}>{r.status==="present"?"Hadir":r.status==="late"?"Telat":"Alpa"}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
