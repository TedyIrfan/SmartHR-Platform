"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, FileText, X, CheckCircle, XCircle, Save, UserPlus } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }
async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" } });
  if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}
function formatRp(n: number): string { return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n); }

interface Emp { id: string; full_name: string; nip: string; department: string; position: string; status: string; phone: string; address: string; join_date: string; base_salary: number; fixed_allowance: number; salary_status: string; salary_id: string; }

export default function AdminKaryawanPage() {
  const [emps, setEmps] = useState<Emp[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [editEmp, setEditEmp] = useState<Emp | null>(null);
  const [editForm, setEditForm] = useState({ department: "", position: "", status: "", phone: "", address: "" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportEmp, setReportEmp] = useState<Emp | null>(null);
  const [reports, setReports] = useState<Array<{ content: string; created_at: string }>>([]);
  const [approving, setApproving] = useState<string | null>(null);
  const [showRegister, setShowRegister] = useState(false);
  const [regForm, setRegForm] = useState({
    email: "", password: "", role: "Employee", full_name: "", nip: "", department: "", position: "",
    join_date: new Date().toISOString().slice(0,10), phone: "", address: "", contract_type: "tetap",
    contract_end: "", base_salary: "", fixed_allowance: "",
  });
  const [regSaving, setRegSaving] = useState(false);
  const [salaryFocus, setSalaryFocus] = useState({ base: false, allowance: false });
  function formatNum(v: string): string { return v ? parseInt(v, 10).toLocaleString("id-ID") : ""; }
  function unformatNum(v: string): string { return v.replace(/\D/g, ""); }
  const limit = 15;

  const fetchEmps = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search) params.set("search", search);
      if (deptFilter) params.set("department", deptFilter);
      const data = await api<{ data: Emp[]; total: number }>(`/api/employees?${params}`);
      setEmps(data.data || []); setTotal(data.total || 0);
    } catch {} finally { setLoading(false); }
  }, [page, search, deptFilter]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (search) params.set("search", search);
        if (deptFilter) params.set("department", deptFilter);
        const data = await api<{ data: Emp[]; total: number }>(`/api/employees?${params}`);
        setEmps(data.data || []); setTotal(data.total || 0);
      } catch {} finally { setLoading(false); }
    })();
  }, [page, search, deptFilter]);

  function openEdit(emp: Emp) {
    setEditEmp(emp);
    setEditForm({ department: emp.department, position: emp.position, status: emp.status, phone: emp.phone, address: emp.address });
    setEditOpen(true);
  }

  async function registerUser(e: React.FormEvent) {
    e.preventDefault();
    setRegSaving(true); setMsg("");
    try {
      if (regForm.role === "Employee") {
        const body = new FormData();
        body.append("email", regForm.email);
        body.append("password", regForm.password);
        body.append("full_name", regForm.full_name);
        body.append("department", regForm.department);
        body.append("position", regForm.position);
        body.append("join_date", regForm.join_date);
        body.append("phone", regForm.phone);
        body.append("address", regForm.address);
        body.append("role", "Employee");
        body.append("contract_type", regForm.contract_type);
        if (regForm.nip) body.append("nip", regForm.nip);
        if (regForm.base_salary) body.append("base_salary", regForm.base_salary);
        if (regForm.fixed_allowance) body.append("fixed_allowance", regForm.fixed_allowance);
        if (regForm.contract_type === "kontrak" && regForm.contract_end) body.append("contract_end", regForm.contract_end);
        const r = await fetch(`${API_URL}/api/employees`, { method: "POST", body, headers: { Authorization: `Bearer ${getToken()}` } });
        if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail || "Gagal"); }
      } else {
        await api("/api/auth/register", { method: "POST", body: JSON.stringify({
          email: regForm.email, password: regForm.password, role: regForm.role,
          full_name: regForm.full_name, position: regForm.position,
          join_date: regForm.join_date, phone: regForm.phone, address: regForm.address,
          contract_type: regForm.contract_type,
          base_salary: regForm.base_salary ? Number(regForm.base_salary) : undefined,
          fixed_allowance: regForm.fixed_allowance ? Number(regForm.fixed_allowance) : undefined,
        }) });
      }
      setRegForm({ email:"", password:"", role:"Employee", full_name:"", nip:"", department:"", position:"", join_date:new Date().toISOString().slice(0,10), phone:"", address:"", contract_type:"tetap", contract_end:"", base_salary:"", fixed_allowance:"" });
      setShowRegister(false);
      setMsg("Akun berhasil dibuat"); setTimeout(()=>setMsg(""),3000); fetchEmps();
    } catch(e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setRegSaving(false); }
  }

  async function saveEdit() {
    if (!editEmp) return;
    setSaving(true); setMsg("");
    try {
      await api(`/api/employees/${editEmp.id}`, { method: "PUT", body: JSON.stringify(editForm) });
      setEditOpen(false); setMsg("Data karyawan diperbarui"); setTimeout(() => setMsg(""), 3000); fetchEmps();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  async function openReport(emp: Emp) {
    setReportEmp(emp);
    setReports([]);
    try {
      const data = await api<{ data: Array<{ content: string; created_at: string }> }>(`/api/work-reports/all?employee_id=${emp.id}&limit=20`);
      setReports(data.data || []);
    } catch {}
    setReportOpen(true);
  }

  async function handleApprove(emp: Emp, action: "approve" | "reject") {
    if (!emp.salary_id) return;
    setApproving(emp.id); setMsg("");
    try {
      await api(`/api/salary/${emp.salary_id}/approve?action=${action}`, { method: "PUT" });
      setMsg(action === "approve" ? "Gaji disetujui" : "Gaji ditolak");
      setTimeout(() => setMsg(""), 3000);
      fetchEmps();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setApproving(null); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Manajemen Karyawan</h1><p className="text-sm text-slate-500 mt-1">Kelola semua data karyawan & setujui gaji</p></div>
        <Button onClick={()=>setShowRegister(!showRegister)} className="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs gap-1.5"><UserPlus className="w-4 h-4"/>{showRegister?"Tutup":"Tambah Karyawan"}</Button>
      </div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("disetujui")||msg.includes("diperbarui")||msg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : msg.includes("Ditolak")||msg.includes("Gagal") ? "bg-red-50 text-red-700 border-red-200" : "bg-amber-50 text-amber-700 border-amber-200")}>{msg}</div>}

      {showRegister && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Buat Akun Karyawan Baru</CardTitle></CardHeader>
          <CardContent className="p-4">
            <form onSubmit={registerUser} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-slate-500 mb-1 block">Email*</label><Input type="email" value={regForm.email} onChange={e=>setRegForm(f=>({...f,email:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" placeholder="nama@tirta.id" required/></div>
                <div><label className="text-xs text-slate-500 mb-1 block">Password*</label><Input type="password" value={regForm.password} onChange={e=>setRegForm(f=>({...f,password:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" required/></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-slate-500 mb-1 block">Nama Lengkap</label><Input value={regForm.full_name} onChange={e=>setRegForm(f=>({...f,full_name:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                <div><label className="text-xs text-slate-500 mb-1 block">Role</label>
                  <select value={regForm.role} onChange={e=>setRegForm(f=>({...f,role:e.target.value,department:""}))} className="h-9 rounded-lg border border-slate-300 px-2 text-sm w-full">
                    {["Admin","HRD","Finance","Employee"].map(r=><option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
              </div>
              {regForm.role === "Employee" && (<>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs text-slate-500 mb-1 block">NIP</label><Input value={regForm.nip} onChange={e=>setRegForm(f=>({...f,nip:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" placeholder="Auto-generate jika kosong"/></div>
                  <div><label className="text-xs text-slate-500 mb-1 block">Jabatan</label><Input value={regForm.position} onChange={e=>setRegForm(f=>({...f,position:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                </div>
                <div><label className="text-xs text-slate-500 mb-1 block">Departemen</label>
                  <select value={regForm.department} onChange={e=>setRegForm(f=>({...f,department:e.target.value}))} className="h-9 rounded-lg border border-slate-300 px-2 text-sm w-full">
                    <option value="">-- Pilih --</option>
                    {["IT","Management","Marketing","Operations"].map(d=><option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs text-slate-500 mb-1 block">Gaji Pokok (Rp)</label><Input type="text" value={salaryFocus.base ? regForm.base_salary : formatNum(regForm.base_salary)} onFocus={()=>setSalaryFocus(f=>({...f,base:true}))} onBlur={()=>setSalaryFocus(f=>({...f,base:false}))} onChange={e=>setRegForm(f=>({...f,base_salary:unformatNum(e.target.value)}))} placeholder="5.000.000" className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                  <div><label className="text-xs text-slate-500 mb-1 block">Tunjangan Tetap (Rp)</label><Input type="text" value={salaryFocus.allowance ? regForm.fixed_allowance : formatNum(regForm.fixed_allowance)} onFocus={()=>setSalaryFocus(f=>({...f,allowance:true}))} onBlur={()=>setSalaryFocus(f=>({...f,allowance:false}))} onChange={e=>setRegForm(f=>({...f,fixed_allowance:unformatNum(e.target.value)}))} placeholder="1.500.000" className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs text-slate-500 mb-1 block">Tipe Kontrak</label>
                    <select value={regForm.contract_type} onChange={e=>setRegForm(f=>({...f,contract_type:e.target.value}))} className="h-9 rounded-lg border border-slate-300 px-2 text-sm w-full">
                      <option value="tetap">Tetap</option><option value="kontrak">Kontrak</option>
                    </select>
                  </div>
                  {regForm.contract_type === "kontrak" && (
                    <div><label className="text-xs text-slate-500 mb-1 block">Tgl Berakhir Kontrak</label><Input type="date" value={regForm.contract_end} onChange={e=>setRegForm(f=>({...f,contract_end:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                  )}
                </div>
              </>)}
              {regForm.role !== "Employee" && (
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs text-slate-500 mb-1 block">Jabatan</label><Input value={regForm.position} onChange={e=>setRegForm(f=>({...f,position:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                  <div><label className="text-xs text-slate-500 mb-1 block">Gaji Pokok (Rp)</label><Input type="text" value={salaryFocus.base ? regForm.base_salary : formatNum(regForm.base_salary)} onFocus={()=>setSalaryFocus(f=>({...f,base:true}))} onBlur={()=>setSalaryFocus(f=>({...f,base:false}))} onChange={e=>setRegForm(f=>({...f,base_salary:unformatNum(e.target.value)}))} placeholder="5.000.000" className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                </div>
              )}
              {regForm.role !== "Employee" && (
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs text-slate-500 mb-1 block">Tunjangan Tetap (Rp)</label><Input type="text" value={salaryFocus.allowance ? regForm.fixed_allowance : formatNum(regForm.fixed_allowance)} onFocus={()=>setSalaryFocus(f=>({...f,allowance:true}))} onBlur={()=>setSalaryFocus(f=>({...f,allowance:false}))} onChange={e=>setRegForm(f=>({...f,fixed_allowance:unformatNum(e.target.value)}))} placeholder="1.500.000" className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                  <div><label className="text-xs text-slate-500 mb-1 block">Tipe Kontrak</label>
                    <select value={regForm.contract_type} onChange={e=>setRegForm(f=>({...f,contract_type:e.target.value}))} className="h-9 rounded-lg border border-slate-300 px-2 text-sm w-full">
                      <option value="tetap">Tetap</option><option value="kontrak">Kontrak</option>
                    </select>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                <div><label className="text-xs text-slate-500 mb-1 block">Tgl Masuk</label><Input type="date" value={regForm.join_date} onChange={e=>setRegForm(f=>({...f,join_date:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                <div><label className="text-xs text-slate-500 mb-1 block">Telepon</label><Input value={regForm.phone} onChange={e=>setRegForm(f=>({...f,phone:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                <div><label className="text-xs text-slate-500 mb-1 block">Alamat</label><Input value={regForm.address} onChange={e=>setRegForm(f=>({...f,address:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
              </div>
              <Button type="submit" disabled={regSaving} className="h-10 w-full rounded-xl bg-slate-800 hover:bg-slate-700 text-sm">{regSaving?<Loader2 className="w-4 h-4 mr-2 animate-spin"/>:<Save className="w-4 h-4 mr-2"/>}Buat Akun</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-sm border-slate-200 overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex gap-2">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
            <Input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Cari nama atau NIP..." className="h-8 pl-9 rounded-lg border-slate-300 text-xs"/>
          </div>
          <select value={deptFilter} onChange={e => { setDeptFilter(e.target.value); setPage(1); }} className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs">
            <option value="">Semua Dept</option>
            {["IT","Finance","Human Resources","Management","Marketing","Operations"].map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50">
              {["Nama","NIP","Dept","Jabatan","Tgl Masuk","Gaji","Status","Telepon",""].map(h=><th key={h} className="text-left px-3 py-3 font-medium text-slate-500 text-xs uppercase">{h}</th>)}
            </tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={9} className="text-center py-16"><Loader2 className="w-5 h-5 animate-spin text-slate-400 mx-auto"/></td></tr>
              : emps.length===0 ? <tr><td colSpan={9} className="text-center py-16 text-slate-500">Tidak ada data</td></tr>
              : emps.map(e => (
                <tr key={e.id} className={cn("border-b border-slate-100 hover:bg-slate-50/50", e.salary_status === "pending" && "bg-amber-50/30")}>
                  <td className="px-3 py-3 font-medium text-slate-900 text-xs">{e.full_name}</td>
                  <td className="px-3 py-3 text-xs text-slate-500">{e.nip}</td>
                  <td className="px-3 py-3 text-xs text-slate-600">{e.department}</td>
                  <td className="px-3 py-3 text-xs text-slate-600">{e.position}</td>
                  <td className="px-3 py-3 text-xs text-slate-500">{new Date(e.join_date).toLocaleDateString("id-ID")}</td>
                  <td className="px-3 py-3 text-xs">
                    {e.salary_status ? (
                      <div>
                        <div><span className="font-medium text-slate-900">{formatRp(e.base_salary)}</span></div>
                        {e.fixed_allowance > 0 && <div className="text-slate-400 text-[10px]">Tunj: {formatRp(e.fixed_allowance)}</div>}
                        <Badge className={cn("text-[9px] mt-0.5 border", e.salary_status==="active"?"bg-emerald-50 text-emerald-600 border-emerald-200":e.salary_status==="rejected"?"bg-red-50 text-red-600 border-red-200":"bg-amber-50 text-amber-600 border-amber-200")}>
                          {e.salary_status==="active"?"Disetujui":e.salary_status==="rejected"?"Ditolak":"Pending"}
                        </Badge>
                      </div>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>
                  <td className="px-3 py-3"><Badge className={cn("text-[10px] border", e.status==="active"?"bg-emerald-50 text-emerald-600 border-emerald-200":"bg-red-50 text-red-600 border-red-200")}>{e.status==="active"?"Aktif":"Nonaktif"}</Badge></td>
                  <td className="px-3 py-3 text-xs text-slate-500 max-w-[120px] truncate">{e.phone}</td>
                  <td className="px-3 py-3">
                    <div className="flex gap-1">
                      {e.salary_status === "pending" && (
                        <>
                          <Button size="sm" disabled={approving === e.id} onClick={() => handleApprove(e, "approve")} className="h-7 text-[10px] bg-emerald-600 hover:bg-emerald-700 rounded-lg px-2">
                            {approving === e.id ? <Loader2 className="w-3 h-3 animate-spin"/> : <CheckCircle className="w-3 h-3"/>}
                          </Button>
                          <Button size="sm" variant="outline" disabled={approving === e.id} onClick={() => handleApprove(e, "reject")} className="h-7 text-[10px] border-red-200 text-red-600 hover:bg-red-50 rounded-lg px-2">
                            <XCircle className="w-3 h-3"/>
                          </Button>
                        </>
                      )}
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={()=>openEdit(e)}>Edit</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={()=>openReport(e)}><FileText className="w-3 h-3 mr-1"/>Kinerja</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
          <p className="text-xs text-slate-500">{total} data · Hal {page}/{Math.ceil(total/limit)||1}</p>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" disabled={page<=1} onClick={()=>setPage(p=>p-1)} className="h-8 w-8 p-0 rounded-lg">&lsaquo;</Button>
            <Button variant="outline" size="sm" disabled={page>=Math.ceil(total/limit)} onClick={()=>setPage(p=>p+1)} className="h-8 w-8 p-0 rounded-lg">&rsaquo;</Button>
          </div>
        </div>
      </Card>

      {editOpen && editEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={()=>setEditOpen(false)}/>
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4"><h3 className="font-semibold text-lg">Edit {editEmp.full_name}</h3><button onClick={()=>setEditOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5"/></button></div>
            <div className="space-y-3">
              <div><label className="text-xs text-slate-500">Departemen</label><Input value={editForm.department} onChange={e=>setEditForm(f=>({...f,department:e.target.value}))} className="h-10 rounded-xl border-slate-300 text-sm mt-1"/></div>
              <div><label className="text-xs text-slate-500">Jabatan</label><Input value={editForm.position} onChange={e=>setEditForm(f=>({...f,position:e.target.value}))} className="h-10 rounded-xl border-slate-300 text-sm mt-1"/></div>
              <div><label className="text-xs text-slate-500">Status</label>
                <select value={editForm.status} onChange={e=>setEditForm(f=>({...f,status:e.target.value}))} className="h-10 rounded-xl border border-slate-300 px-3 text-sm w-full mt-1">
                  <option value="active">Aktif</option><option value="inactive">Nonaktif</option><option value="resigned">Resign</option>
                </select>
              </div>
              <div><label className="text-xs text-slate-500">Telepon</label><Input value={editForm.phone} onChange={e=>setEditForm(f=>({...f,phone:e.target.value}))} className="h-10 rounded-xl border-slate-300 text-sm mt-1"/></div>
              <div><label className="text-xs text-slate-500">Alamat</label><Input value={editForm.address} onChange={e=>setEditForm(f=>({...f,address:e.target.value}))} className="h-10 rounded-xl border-slate-300 text-sm mt-1"/></div>
              {msg && <div className="text-sm p-3 rounded-xl bg-red-50 text-red-700 border border-red-200">{msg}</div>}
              <Button onClick={saveEdit} disabled={saving} className="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700">{saving?<Loader2 className="w-4 h-4 mr-2 animate-spin"/>:"Simpan"}</Button>
            </div>
          </div>
        </div>
      )}

      {reportOpen && reportEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={()=>setReportOpen(false)}/>
          <div className="relative z-10 w-full max-w-lg max-h-[80vh] rounded-2xl bg-white shadow-2xl p-6 overflow-auto">
            <div className="flex items-center justify-between mb-4"><h3 className="font-semibold text-lg">Laporan Kinerja — {reportEmp.full_name}</h3><button onClick={()=>setReportOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5"/></button></div>
            {reports.length===0 ? <p className="text-slate-500 text-sm">Belum ada laporan</p> : (
              <div className="space-y-2">{reports.map((r,i)=><div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200"><p className="text-sm text-slate-700">{r.content}</p><p className="text-[10px] text-slate-400 mt-1">{new Date(r.created_at).toLocaleDateString("id-ID",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</p></div>)}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
