"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import AttendanceCalendar, { MONTHS } from "@/components/attendance-calendar";
import { LogIn, LogOut, Loader2, Clock, ChevronLeft, ChevronRight, CheckCircle2, AlertTriangle, XCircle, Users } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";

interface AttendanceRecord {
  id: string; employee_name: string; nip: string; department: string;
  clock_in: string; clock_out: string | null; status: string; date: string; duration_minutes: number | null; notes: string | null;
}
interface Schedule {
  id: string; name: string; start_time: string; end_time: string; tolerance_minutes: number; is_active: boolean;
}

const statusConfig: Record<string, { icon: React.ReactNode; label: string; color: string; bg: string }> = {
  present: { icon: <CheckCircle2 className="w-5 h-5"/>, label:"Hadir", color:"text-emerald-700", bg:"bg-emerald-50 border-emerald-200" },
  late: { icon: <AlertTriangle className="w-5 h-5"/>, label:"Terlambat", color:"text-amber-700", bg:"bg-amber-50 border-amber-200" },
  absent: { icon: <XCircle className="w-5 h-5"/>, label:"Tidak Hadir", color:"text-red-700", bg:"bg-red-50 border-red-200" },
};

function getToken(){ return typeof window!=="undefined"?localStorage.getItem("access_token"):null; }
async function api<T>(ep:string,opts?:RequestInit):Promise<T>{
  const r=await fetch(`${API_URL}${ep}`,{...opts,headers:{...opts?.headers,Authorization:`Bearer ${getToken()}`,"Content-Type":"application/json"}});
  if(!r.ok){const d=await r.json().catch(()=>null);throw new Error(d?.detail||"Gagal");}
  return r.json();
}
function fmtTime(d:string):string{return new Date(d).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"});}
function fmtDur(m:number|null):string{if(m===null)return"—";const h=Math.floor(m/60);const mi=Math.round(m%60);return h?`${h}j ${mi}m`:`${mi}m`;}

function useNow(){
  const [now,setNow]=useState(new Date());
  useEffect(()=>{const t=setInterval(()=>setNow(new Date()),15000);return()=>clearInterval(t);},[]);
  return now;
}

export default function AbsensiPage() {
  const now=useNow();
  const [todayRecord,setTodayRecord]=useState<AttendanceRecord|null>(null);
  const [schedule,setSchedule]=useState<Schedule|null>(null);
  const [monthRecords,setMonthRecords]=useState<Array<{date:string;status:string}>>([]);
  const [loadingRecord,setLoadingRecord]=useState(true);
  const [actionLoading,setActionLoading]=useState(false);
  const [error,setError]=useState("");
  const [calMonth,setCalMonth]=useState(new Date().getMonth());
  const [calYear,setCalYear]=useState(new Date().getFullYear());
  const [confirm,setConfirm]=useState<"in"|"out"|null>(null);
  const [teamLeaves, setTeamLeaves] = useState<Array<{date:string;name:string;type:string}>>([]);

  useEffect(() => {
    (async () => {
      try {
        const month = `${calYear}-${String(calMonth+1).padStart(2,"0")}`;
        const data = await api<{days:Record<string,Array<{employee_name:string;type:string}>>}>(`/api/leaves/team-calendar?month=${month}`);
        const flat: Array<{date:string;name:string;type:string}> = [];
        for (const [date, items] of Object.entries(data.days || {})) {
          for (const item of items) flat.push({date, name: item.employee_name, type: item.type});
        }
        setTeamLeaves(flat);
      } catch {}
    })();
  }, [calMonth, calYear]);

  const fetchMonth=useCallback(async()=>{
    try{
      const period=`${calYear}-${String(calMonth+1).padStart(2,"0")}`;
      const report=await api<{data:AttendanceRecord[]}>(`/api/attendance/my-report?month=${period}&limit=31`);
      setMonthRecords((report.data||[]).map(r=>({date:r.date,status:r.status})));
    }catch{}
  },[calMonth,calYear]);

  useEffect(() => {
    (async () => {
      try{
        const today=new Date().toISOString().slice(0,10);
        const report=await api<{data:AttendanceRecord[]}>(`/api/attendance/my-report?month=${today.slice(0,7)}`);
        setTodayRecord(report.data?.find(r=>r.date===today)||null);
      }catch{}finally{setLoadingRecord(false);}
      try{const data=await api<Schedule[]>("/api/attendance/schedule");setSchedule(data.find(s=>s.is_active)||data[0]||null);}catch{}
    })();
  }, []);
  useEffect(() => {
    (async () => {
      try{
        const period=`${calYear}-${String(calMonth+1).padStart(2,"0")}`;
        const report=await api<{data:AttendanceRecord[]}>(`/api/attendance/my-report?month=${period}&limit=31`);
        setMonthRecords((report.data||[]).map(r=>({date:r.date,status:r.status})));
      }catch{}
    })();
  },[calMonth,calYear]);

  async function doClockIn(){
    setConfirm(null); setError(""); setActionLoading(true);
    try{const r=await api<AttendanceRecord>("/api/attendance/clock-in",{method:"POST",body:JSON.stringify({notes:""})});setTodayRecord(r);fetchMonth();}catch(e){setError(e instanceof Error?e.message:"Gagal");}finally{setActionLoading(false);}
  }
  async function doClockOut(){
    setConfirm(null); setError(""); setActionLoading(true);
    try{const r=await api<AttendanceRecord>("/api/attendance/clock-out",{method:"POST",body:JSON.stringify({notes:""})});setTodayRecord(r);fetchMonth();}catch(e){setError(e instanceof Error?e.message:"Gagal");}finally{setActionLoading(false);}
  }

  const canClockIn=!todayRecord;
  const canClockOut=todayRecord&&!todayRecord.clock_out;
  const isDone=todayRecord&&todayRecord.clock_out;
  const status=todayRecord?.status||"present";
  const liveDur=todayRecord&&!todayRecord.clock_out?Math.round((now.getTime()-new Date(todayRecord.clock_in).getTime())/60000):null;

  const isPastWork=schedule?(()=>{const[h,m]=schedule.end_time.split(":").map(Number);return now.getHours()>h||(now.getHours()===h&&now.getMinutes()>=m);})():false;

  const summary=monthRecords.reduce((acc,r)=>{acc[r.status]=(acc[r.status]||0)+1;return acc;},{} as Record<string,number>);
  const nowTime=now.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",second:"2-digit"});

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Absensi</h1>
        <p className="text-sm text-slate-500 mt-1">Catat kehadiran dan lihat rekap Anda</p>
      </div>

      {/* Clock card */}
      <Card className="shadow-sm border-slate-200 overflow-hidden">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold text-slate-900">
                Hari Ini — {now.toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
              </CardTitle>
              {schedule&&(
                <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                  <Clock className="w-3 h-3"/>{schedule.start_time}–{schedule.end_time} · toleransi {schedule.tolerance_minutes}m
                </p>
              )}
            </div>
            <span className="text-sm font-mono text-slate-400 tabular-nums">{nowTime}</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {error&&<div className="bg-red-50 text-red-700 text-sm rounded-xl px-4 py-3 border border-red-200 mb-4">{error}</div>}

          {loadingRecord?(
            <div className="flex items-center gap-2 text-sm text-slate-500 py-4"><Loader2 className="w-4 h-4 animate-spin"/>Memuat data...</div>
          ):isDone?(
            <div className="flex items-center gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center"><CheckCircle2 className="w-5 h-5 text-emerald-600"/></div>
              <div>
                <p className="font-medium text-slate-900">Absensi selesai</p>
                <p className="text-sm text-slate-500">Masuk {fmtTime(todayRecord!.clock_in)} — Keluar {fmtTime(todayRecord!.clock_out!)} · Durasi {fmtDur(todayRecord!.duration_minutes)}</p>
              </div>
              <Badge className={cn("ml-auto",statusConfig[status]?.bg,statusConfig[status]?.color,"border")}>{statusConfig[status]?.icon}<span className="ml-1">{statusConfig[status]?.label}</span></Badge>
            </div>
          ):canClockOut?(
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-xl border border-amber-200 bg-amber-50/30">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center"><Clock className="w-5 h-5 text-amber-600"/></div>
                <div>
                  <p className="font-medium text-slate-900">Sedang bekerja</p>
                  <p className="text-sm text-slate-500">Masuk {fmtTime(todayRecord!.clock_in)} · Durasi berjalan: {liveDur!==null?fmtDur(liveDur):"—"}</p>
                </div>
                <Badge className={cn("ml-auto",statusConfig[status]?.bg,statusConfig[status]?.color,"border")}>{statusConfig[status]?.icon}<span className="ml-1">{statusConfig[status]?.label}</span></Badge>
              </div>
              {confirm==="out"?(
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                  <p className="text-sm font-medium text-amber-800">Konfirmasi clock out</p>
                  <p className="text-xs text-amber-600">Jam sekarang: {nowTime}. Anda akan tercatat pulang sekarang.</p>
                  <div className="flex gap-2">
                    <Button onClick={doClockOut} disabled={actionLoading} className="h-10 rounded-xl bg-amber-600 hover:bg-amber-700 text-white">{actionLoading?<Loader2 className="w-4 h-4 mr-2 animate-spin"/>:null}Ya, Absen Keluar</Button>
                    <Button onClick={()=>setConfirm(null)} variant="outline" className="h-10 rounded-xl border-slate-300">Batal</Button>
                  </div>
                </div>
              ):(
                <Button onClick={()=>setConfirm("out")} disabled={actionLoading} className="w-full h-12 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-semibold shadow-md hover:shadow-lg transition-all">
                  {actionLoading?<Loader2 className="w-5 h-5 mr-2 animate-spin"/>:<LogOut className="w-5 h-5 mr-2"/>}Absen Keluar
                </Button>
              )}
            </div>
          ):canClockIn&&isPastWork?(
            <div className="flex items-center gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50">
              <div className="w-10 h-10 rounded-xl bg-slate-200 flex items-center justify-center"><Clock className="w-5 h-5 text-slate-400"/></div>
              <div><p className="font-medium text-slate-900">Jam kerja sudah berakhir</p><p className="text-sm text-slate-500">{schedule?.end_time||"17:00"} — Absen tidak tersedia.</p></div>
            </div>
          ):(
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50">
                <Clock className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-700">Belum absen</p>
                  <p className="text-xs text-slate-400">Jam kerja: {schedule?.start_time||"08:00"}–{schedule?.end_time||"17:00"}{schedule&&` · toleransi ${schedule.tolerance_minutes}m`}</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="flex gap-1.5 flex-1">
                  {[{l:"Hadir",v:summary.present||0,c:"bg-emerald-50 text-emerald-700"},{l:"Terlambat",v:summary.late||0,c:"bg-amber-50 text-amber-700"},{l:"Tidak Hadir",v:summary.absent||0,c:"bg-red-50 text-red-700"}].map(s=>(
                    <div key={s.l} className={cn("flex-1 rounded-md px-1.5 py-1 text-center max-w-[96px]",s.c)}>
                      <div className="text-xs font-semibold">{s.v}</div>
                      <div className="text-[8px] font-medium opacity-70">{s.l}</div>
                    </div>
                  ))}
                </div>
                <div className="flex-shrink-0">
                  {confirm==="in"?(
                    <div className="space-y-2">
                      <p className="text-xs text-teal-600">Jam sekarang: {nowTime}. Klik &quot;Ya&quot; untuk absen masuk.</p>
                      <div className="flex gap-2">
                        <Button onClick={doClockIn} disabled={actionLoading} className="h-9 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm">{actionLoading?<Loader2 className="w-4 h-4 mr-1 animate-spin"/>:null}Ya, Absen Masuk</Button>
                        <Button onClick={()=>setConfirm(null)} variant="outline" className="h-9 rounded-xl border-slate-300 text-sm">Batal</Button>
                      </div>
                    </div>
                  ):(
                    <Button onClick={()=>setConfirm("in")} disabled={actionLoading} className="h-10 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white font-semibold shadow-sm px-10">
                      {actionLoading?<Loader2 className="w-4 h-4 mr-1.5 animate-spin"/>:<LogIn className="w-4 h-4 mr-1.5"/>}Absen Masuk
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Calendar */}
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold text-slate-900">Kalender Absensi</CardTitle>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={()=>{if(calMonth===0){setCalMonth(11);setCalYear(calYear-1)}else setCalMonth(calMonth-1)}}><ChevronLeft className="w-4 h-4"/></Button>
              <span className="text-sm font-medium text-slate-700 min-w-[120px] text-center">{MONTHS[calMonth]} {calYear}</span>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={()=>{if(calMonth===11){setCalMonth(0);setCalYear(calYear+1)}else setCalMonth(calMonth+1)}}><ChevronRight className="w-4 h-4"/></Button>
            </div>
          </div>
        </CardHeader>
        <CardContent><AttendanceCalendar month={calMonth} year={calYear} records={monthRecords}/></CardContent>
      </Card>

      {/* Team Calendar */}
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2"><Users className="w-4 h-4"/>Kalender Tim</CardTitle>
          <p className="text-xs text-slate-400">Siapa yang cuti/izin bulan ini</p>
        </CardHeader>
        <CardContent>
          {teamLeaves.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">Tidak ada cuti/izin di bulan ini</p>
          ) : (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {teamLeaves.sort((a,b) => a.date.localeCompare(b.date)).map((item, i) => (
                <div key={i} className="flex items-center gap-2 text-xs py-1.5 px-2 rounded-lg hover:bg-slate-50">
                  <span className="text-slate-400 w-[75px] flex-shrink-0">{new Date(item.date).toLocaleDateString("id-ID",{day:"numeric",month:"short"})}</span>
                  <Badge className={cn("text-[9px]", item.type === "sakit" ? "bg-red-50 text-red-600" : item.type === "cuti_tahunan" ? "bg-blue-50 text-blue-600" : "bg-amber-50 text-amber-600")}>
                    {item.type === "cuti_tahunan" ? "Cuti" : item.type === "sakit" ? "Sakit" : "Izin"}
                  </Badge>
                  <span className="font-medium text-slate-700">{item.name}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}