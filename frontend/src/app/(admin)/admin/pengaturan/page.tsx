"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Users, Clock, Settings, Power, PowerOff, Save } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }
async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

interface UserItem { id: string; email: string; role: string; is_active: boolean; employee_name: string | null; department: string | null; }
interface Schedule { id: string; name: string; start_time: string; end_time: string; tolerance_minutes: number; is_active: boolean; }

export default function AdminPengaturanPage() {
  const [tab, setTab] = useState<"users" | "schedule" | "promosi">("users");
  const [users, setUsers] = useState<UserItem[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [msg, setMsg] = useState("");
  const [toggling, setToggling] = useState<string | null>(null);
  const [showRegister, setShowRegister] = useState(false);
  const [regForm, setRegForm] = useState({
    email: "", password: "", role: "Employee", full_name: "", nip: "", department: "", position: "",
    join_date: new Date().toISOString().slice(0,10), phone: "", address: "", contract_type: "tetap",
    contract_end: "", base_salary: "", fixed_allowance: "",
  });
  const [salaryFocus, setSalaryFocus] = useState({ base: false, allowance: false });
  const [saving, setSaving] = useState(false);

  function formatNum(v: string) { const n = parseFloat(v.replace(/\D/g,"")); return isNaN(n) ? "" : n.toLocaleString("id-ID"); }
  function unformatNum(v: string) { return v.replace(/\D/g,""); }
  const [scheduleForm, setScheduleForm] = useState({ name: "Default", start_time: "08:00", end_time: "17:00", tolerance_minutes: 15, is_active: true });

  const [promos, setPromos] = useState<Array<{ id: string; employee_name: string; department: string; current_salary: number; proposed_salary: number; reason: string; hrd_notes: string; status: string; created_at: string }>>([]);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoSubmitting, setPromoSubmitting] = useState<string | null>(null);

  function formatRp(n: number): string { return n ? new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n) : "—"; }

  useEffect(()=>{
    (async () => {
      if (tab==="users") {
        setLoading(true);
        try {
          const d = await api<{ data: UserItem[] }>("/api/auth/users");
          setUsers(d.data||[]);
        } catch{} finally { setLoading(false); }
      } else {
        setLoading(true);
        try {
          const d = await api<{ data: Schedule[] }>("/api/work-schedules");
          setSchedules(d.data||[]);
        } catch{} finally { setLoading(false); }
      }
    })();
  },[tab, refresh]);

  useEffect(() => {
    if (tab !== "promosi") return;
    void (async () => {
      setPromoLoading(true);
      try {
        const d = await api<{ data: Array<{ id: string; employee_name: string; department: string; current_salary: number; proposed_salary: number; reason: string; hrd_notes: string; status: string; created_at: string }> }>("/api/promotion-requests?status=pending_admin");
        setPromos(d.data || []);
      } catch {} finally { setPromoLoading(false); }
    })();
  }, [tab, refresh]);

  async function toggleActive(userId: string) {
    setToggling(userId); setMsg("");
    try {
      const d = await api<{ message: string; is_active: boolean }>(`/api/auth/users/${userId}/toggle-active`, { method: "PUT" });
      setMsg(d.message); setTimeout(()=>setMsg(""),3000); setRefresh(r=>r+1);
    } catch(e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setToggling(null); }
  }

  async function registerUser(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setMsg("");
    try {
      const isEmployee = regForm.role === "Employee";
      if (isEmployee) {
        const fd = new FormData();
        fd.append("email", regForm.email); fd.append("password", regForm.password);
        fd.append("full_name", regForm.full_name); fd.append("nip", regForm.nip);
        fd.append("department", regForm.department); fd.append("position", regForm.position);
        fd.append("join_date", regForm.join_date); fd.append("phone", regForm.phone);
        fd.append("address", regForm.address); fd.append("contract_type", regForm.contract_type);
        if (regForm.contract_end) fd.append("contract_end", regForm.contract_end);
        if (regForm.base_salary) fd.append("base_salary", unformatNum(regForm.base_salary));
        if (regForm.fixed_allowance) fd.append("fixed_allowance", unformatNum(regForm.fixed_allowance));
        const r = await fetch(`${API_URL}/api/employees`, { method: "POST", body: fd, headers: { Authorization: `Bearer ${getToken()}` } });
        if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail||"Gagal"); }
      } else {
        const payload: Record<string, unknown> = {
          email: regForm.email, password: regForm.password, role: regForm.role,
          full_name: regForm.full_name, position: regForm.position,
          join_date: regForm.join_date, phone: regForm.phone, address: regForm.address,
          contract_type: regForm.contract_type,
        };
        if (regForm.base_salary) payload.base_salary = parseFloat(unformatNum(regForm.base_salary));
        if (regForm.fixed_allowance) payload.fixed_allowance = parseFloat(unformatNum(regForm.fixed_allowance));
        await api("/api/auth/register", { method: "POST", body: JSON.stringify(payload) });
      }
      setRegForm({ email:"", password:"", role:"Employee", full_name:"", nip:"", department:"", position:"", join_date:new Date().toISOString().slice(0,10), phone:"", address:"", contract_type:"tetap", contract_end:"", base_salary:"", fixed_allowance:"" });
      setShowRegister(false);
      setMsg("Akun berhasil dibuat"); setTimeout(()=>setMsg(""),3000); setRefresh(r=>r+1);
    } catch(e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  async function handlePromoReview(requestId: string, status: string) {
    setPromoSubmitting(requestId);
    try {
      const fd = new FormData();
      fd.append("status", status);
      fd.append("notes", "");
      await fetch(`${API_URL}/api/promotion-requests/${requestId}/admin-review`, { method: "PUT", body: fd, headers: { Authorization: `Bearer ${getToken()}` } });
      setPromos(p => p.filter(pr => pr.id !== requestId));
      setMsg(`Promosi ${status === "approved" ? "disetujui" : "ditolak"}`); setTimeout(() => setMsg(""), 3000);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setPromoSubmitting(null); }
  }

  async function saveSchedule(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setMsg("");
    try {
      await api("/api/work-schedules", { method: "POST", body: JSON.stringify(scheduleForm) });
      setMsg("Jam kerja disimpan"); setTimeout(()=>setMsg(""),3000); setRefresh(r=>r+1);
    } catch(e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Pengaturan</h1><p className="text-sm text-slate-500 mt-1">Kelola akun pengguna & jam kerja</p></div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil")||msg.includes("disimpan")||msg.includes("diaktifkan")?"bg-emerald-50 text-emerald-700 border-emerald-200":"bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 w-fit">
        {[
          { key: "users" as const, label: "Akun User", icon: <Users className="w-4 h-4"/> },
          { key: "schedule" as const, label: "Jam Kerja", icon: <Clock className="w-4 h-4"/> },
          { key: "promosi" as const, label: "Promosi", icon: <Settings className="w-4 h-4"/> },
        ].map(t => (
          <button key={t.key} onClick={()=>setTab(t.key)}
            className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
              tab===t.key?"bg-white text-slate-900 shadow-sm":"text-slate-500 hover:text-slate-700")}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {tab === "users" && (
        <>
        <div className="flex justify-end">
          <Button onClick={()=>setShowRegister(!showRegister)} className="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs">{showRegister?"Tutup":"+ Tambah Akun"}</Button>
        </div>

        {showRegister && (
          <Card className="shadow-sm border-slate-200">
            <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Buat Akun Baru</CardTitle></CardHeader>
            <CardContent className="p-4">
              <form onSubmit={registerUser} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs text-slate-500 mb-1 block">Email*</label><Input type="email" value={regForm.email} onChange={e=>setRegForm(f=>({...f,email:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" placeholder="andi@tirta.id" required/></div>
                  <div><label className="text-xs text-slate-500 mb-1 block">Password*</label><Input type="password" value={regForm.password} onChange={e=>setRegForm(f=>({...f,password:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" required/></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs text-slate-500 mb-1 block">Nama Lengkap</label><Input value={regForm.full_name} onChange={e=>setRegForm(f=>({...f,full_name:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                  <div><label className="text-xs text-slate-500 mb-1 block">Role</label>
                    <select value={regForm.role} onChange={e=>setRegForm(f=>({...f,role:e.target.value}))} className="h-9 rounded-lg border border-slate-300 px-2 text-sm w-full">
                      {["Admin","HRD","Finance","Employee"].map(r=><option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs text-slate-500 mb-1 block">Tgl Masuk</label><Input type="date" value={regForm.join_date} onChange={e=>setRegForm(f=>({...f,join_date:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                  <div><label className="text-xs text-slate-500 mb-1 block">Telepon</label><Input value={regForm.phone} onChange={e=>setRegForm(f=>({...f,phone:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                </div>

                {regForm.role === "Employee" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="text-xs text-slate-500 mb-1 block">NIP</label><Input value={regForm.nip} onChange={e=>setRegForm(f=>({...f,nip:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" placeholder="EMP001"/></div>
                      <div><label className="text-xs text-slate-500 mb-1 block">Departemen</label>
                        <select value={regForm.department} onChange={e=>setRegForm(f=>({...f,department:e.target.value}))} className="h-9 rounded-lg border border-slate-300 px-2 text-sm w-full">
                          <option value="">-- Pilih --</option>
                          {["IT","Finance","Human Resources","Management","Marketing","Operations"].map(d=><option key={d} value={d}>{d}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="text-xs text-slate-500 mb-1 block">Jabatan</label><Input value={regForm.position} onChange={e=>setRegForm(f=>({...f,position:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                      <div><label className="text-xs text-slate-500 mb-1 block">Tipe Kontrak</label>
                        <select value={regForm.contract_type} onChange={e=>setRegForm(f=>({...f,contract_type:e.target.value}))} className="h-9 rounded-lg border border-slate-300 px-2 text-sm w-full">
                          <option value="tetap">Tetap</option><option value="kontrak">Kontrak</option>
                        </select>
                      </div>
                    </div>
                    {regForm.contract_type === "kontrak" && (
                      <div><label className="text-xs text-slate-500 mb-1 block">Tgl Akhir Kontrak</label><Input type="date" value={regForm.contract_end} onChange={e=>setRegForm(f=>({...f,contract_end:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="text-xs text-slate-500 mb-1 block">Gaji Pokok</label>
                        <Input value={salaryFocus.base ? unformatNum(regForm.base_salary) : formatNum(regForm.base_salary)}
                          onFocus={()=>setSalaryFocus(f=>({...f,base:true}))}
                          onBlur={()=>setSalaryFocus(f=>({...f,base:false}))}
                          onChange={e=>setRegForm(f=>({...f,base_salary:unformatNum(e.target.value)}))}
                          className="h-9 rounded-lg border-slate-300 text-sm" placeholder="5.000.000"/>
                      </div>
                      <div><label className="text-xs text-slate-500 mb-1 block">Tunjangan Tetap</label>
                        <Input value={salaryFocus.allowance ? unformatNum(regForm.fixed_allowance) : formatNum(regForm.fixed_allowance)}
                          onFocus={()=>setSalaryFocus(f=>({...f,allowance:true}))}
                          onBlur={()=>setSalaryFocus(f=>({...f,allowance:false}))}
                          onChange={e=>setRegForm(f=>({...f,fixed_allowance:unformatNum(e.target.value)}))}
                          className="h-9 rounded-lg border-slate-300 text-sm" placeholder="500.000"/>
                      </div>
                    </div>
                  </>
                )}

                {regForm.role !== "Employee" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="text-xs text-slate-500 mb-1 block">Jabatan</label><Input value={regForm.position} onChange={e=>setRegForm(f=>({...f,position:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                      <div><label className="text-xs text-slate-500 mb-1 block">Tipe Kontrak</label>
                        <select value={regForm.contract_type} onChange={e=>setRegForm(f=>({...f,contract_type:e.target.value}))} className="h-9 rounded-lg border border-slate-300 px-2 text-sm w-full">
                          <option value="tetap">Tetap</option><option value="kontrak">Kontrak</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="text-xs text-slate-500 mb-1 block">Gaji Pokok</label>
                        <Input value={salaryFocus.base ? unformatNum(regForm.base_salary) : formatNum(regForm.base_salary)}
                          onFocus={()=>setSalaryFocus(f=>({...f,base:true}))}
                          onBlur={()=>setSalaryFocus(f=>({...f,base:false}))}
                          onChange={e=>setRegForm(f=>({...f,base_salary:unformatNum(e.target.value)}))}
                          className="h-9 rounded-lg border-slate-300 text-sm" placeholder="5.000.000"/>
                      </div>
                      <div><label className="text-xs text-slate-500 mb-1 block">Tunjangan Tetap</label>
                        <Input value={salaryFocus.allowance ? unformatNum(regForm.fixed_allowance) : formatNum(regForm.fixed_allowance)}
                          onFocus={()=>setSalaryFocus(f=>({...f,allowance:true}))}
                          onBlur={()=>setSalaryFocus(f=>({...f,allowance:false}))}
                          onChange={e=>setRegForm(f=>({...f,fixed_allowance:unformatNum(e.target.value)}))}
                          className="h-9 rounded-lg border-slate-300 text-sm" placeholder="500.000"/>
                      </div>
                    </div>
                  </>
                )}

                <div><label className="text-xs text-slate-500 mb-1 block">Alamat</label><Input value={regForm.address} onChange={e=>setRegForm(f=>({...f,address:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                <Button type="submit" disabled={saving} className="h-10 w-full rounded-xl bg-slate-800 hover:bg-slate-700 text-sm">{saving?<Loader2 className="w-4 h-4 mr-2 animate-spin"/>:<Save className="w-4 h-4 mr-2"/>}Buat Akun</Button>
              </form>
            </CardContent>
          </Card>
        )}

        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-0">
            {loading ? <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
            : users.length===0 ? <div className="text-center py-12"><Users className="w-12 h-12 text-slate-300 mx-auto mb-3"/><p className="text-slate-500">Belum ada user</p></div>
            : <div className="divide-y divide-slate-100">
              {users.map(u=>(<div key={u.id} className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center flex-shrink-0"><Users className="w-5 h-5 text-white"/></div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{u.email}</p>
                    <Badge className="text-[10px] bg-transparent border-0 shadow-none text-slate-500">{u.role}</Badge>
                    <Badge className={cn("text-[10px]", u.is_active?"bg-transparent text-slate-400 border-0 shadow-none":"border bg-red-50 text-red-600 border-red-200")}>{u.is_active?"Aktif":"Nonaktif"}</Badge>
                  </div>
                  {u.employee_name && <p className="text-xs text-slate-500">{u.employee_name}{u.department?` · ${u.department}`:""}</p>}
                </div>
                <Button size="sm" variant="outline" onClick={()=>toggleActive(u.id)} disabled={toggling===u.id}
                  className={cn("h-8 text-xs rounded-lg", u.is_active?"border-red-200 text-red-600 hover:bg-red-50":"border-emerald-200 text-emerald-600 hover:bg-emerald-50")}>
                  {toggling===u.id ? <Loader2 className="w-3 h-3 animate-spin"/> : u.is_active ? <PowerOff className="w-3 h-3 mr-1"/> : <Power className="w-3 h-3 mr-1"/>}
                  {u.is_active?"Nonaktifkan":"Aktifkan"}
                </Button>
              </div>))}
            </div>}
          </CardContent>
        </Card>
        </>
      )}

      {tab === "schedule" && (
        <>
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Atur Jam Kerja</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={saveSchedule} className="flex gap-2 flex-wrap items-end">
              <Input value={scheduleForm.name} onChange={e=>setScheduleForm(f=>({...f,name:e.target.value}))} placeholder="Nama" className="h-9 w-28 rounded-lg border-slate-300 text-xs"/>
              <div><label className="text-[10px] text-slate-400 block mb-0.5">Mulai</label><Input value={scheduleForm.start_time} onChange={e=>setScheduleForm(f=>({...f,start_time:e.target.value}))} type="time" className="h-9 w-28 rounded-lg border-slate-300 text-xs"/></div>
              <div><label className="text-[10px] text-slate-400 block mb-0.5">Selesai</label><Input value={scheduleForm.end_time} onChange={e=>setScheduleForm(f=>({...f,end_time:e.target.value}))} type="time" className="h-9 w-28 rounded-lg border-slate-300 text-xs"/></div>
              <div><label className="text-[10px] text-slate-400 block mb-0.5">Toleransi (mnt)</label><Input value={scheduleForm.tolerance_minutes} onChange={e=>setScheduleForm(f=>({...f,tolerance_minutes:parseInt(e.target.value)||0}))} type="number" className="h-9 w-24 rounded-lg border-slate-300 text-xs"/></div>
              <Button type="submit" disabled={saving} className="h-9 rounded-lg bg-slate-800 text-xs">{saving?<Loader2 className="w-3 h-3 animate-spin"/>:<><Settings className="w-3 h-3 mr-1"/>Simpan</>}</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-0">
            {schedules.length===0 ? <div className="text-center py-12"><Clock className="w-12 h-12 text-slate-300 mx-auto mb-3"/><p className="text-slate-500">Belum ada jadwal</p></div>
            : <div className="divide-y divide-slate-100">
              {schedules.map(s=>(<div key={s.id} className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-500 flex items-center justify-center flex-shrink-0"><Clock className="w-5 h-5 text-white"/></div>
                <div className="flex-1"><p className="text-sm font-semibold text-slate-900">{s.name}</p><p className="text-xs text-slate-500">{s.start_time} – {s.end_time} · Toleransi {s.tolerance_minutes} mnt</p></div>
                <Badge className={cn("text-[10px] border", s.is_active?"bg-emerald-50 text-emerald-600 border-emerald-200":"bg-slate-50 text-slate-500 border-slate-200")}>{s.is_active?"Aktif":"Nonaktif"}</Badge>
              </div>))}
            </div>}
          </CardContent>
        </Card>
        </>
      )}

      {tab === "promosi" && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Pengajuan Promosi — Menunggu Admin</CardTitle></CardHeader>
          <CardContent>
            {promoLoading ? <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-slate-400"/></div>
            : promos.length === 0 ? <div className="text-center py-12 text-slate-500">Tidak ada pengajuan promosi</div>
            : <div className="space-y-3">{promos.map(pr => (
              <div key={pr.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="font-semibold text-slate-900">{pr.employee_name}</p>
                    <p className="text-xs text-slate-400">{pr.department}</p>
                  </div>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border-0 bg-amber-50 text-amber-600">Menunggu Admin</span>
                </div>
                <div className="flex items-center gap-3 text-sm mb-2">
                  <span className="text-slate-500">Gaji saat ini: <b>{formatRp(pr.current_salary)}</b></span>
                  <span className="text-teal-600">→ Usulan: <b>{formatRp(pr.proposed_salary)}</b></span>
                </div>
                {pr.hrd_notes && <p className="text-xs text-slate-500 italic mb-3">&quot;{pr.hrd_notes}&quot;</p>}
                <div className="flex gap-2">
                  <Button size="sm" disabled={promoSubmitting === pr.id} onClick={() => handlePromoReview(pr.id, "approved")} className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700">Setuju</Button>
                  <Button size="sm" disabled={promoSubmitting === pr.id} onClick={() => handlePromoReview(pr.id, "rejected")} className="h-8 text-xs border-red-200 text-red-600 hover:bg-red-50" variant="outline">Tolak</Button>
                </div>
              </div>
            ))}</div>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
