"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, Users, ChevronLeft, ChevronRight, Pencil, FileText, Plus, Save, X, UserX, Trash2 } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";

function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}` } });
  if (!r.ok) throw new Error("Gagal");
  return r.json();
}

interface Employee {
  id: string;
  nip: string;
  full_name: string;
  department: string;
  position: string;
  join_date: string;
  status: string;
  phone: string;
  address: string;
  base_salary: number;
  fixed_allowance: number;
  salary_status: string;
  contract_type: string;
  contract_end: string;
  contract_url: string;
}

function formatRp(n: number): string { return n ? new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n) : "-"; }
function formatNum(v: string): string { return v ? parseInt(v, 10).toLocaleString("id-ID") : ""; }
function unformatNum(v: string): string { return v.replace(/\D/g, ""); }

const statusStyle: Record<string, string> = {
  active: "bg-transparent text-emerald-600",
  inactive: "bg-transparent text-red-600",
  resigned: "bg-transparent text-slate-900",
};

export default function KaryawanPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editEmp, setEditEmp] = useState<Employee | null>(null);
  const [viewEmp, setViewEmp] = useState<Employee | null>(null);
  const [editForm, setEditForm] = useState({ full_name: "", department: "", position: "", status: "active", phone: "", address: "", contract_type: "tetap", contract_end: "" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [confirmDialog, setConfirmDialog] = useState<{ title: string; message: string; action: () => void; danger?: boolean } | null>(null);
  const [reports, setReports] = useState<Array<{ id: string; content: string; created_at: string; feedback: string }>>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [feedbackText, setFeedbackText] = useState<Record<string, string>>({});
  const [feedbackSubmitting, setFeedbackSubmitting] = useState<string | null>(null);
  const debounce = useRef<NodeJS.Timeout | null>(null);
  const [now, setNow] = useState(new Date().getTime());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date().getTime()), 60000);
    return () => clearInterval(t);
  }, []);

  const [showCreate, setShowCreate] = useState(false);
  const [createSaving, setCreateSaving] = useState(false);
  const [createMsg, setCreateMsg] = useState("");
  const [createForm, setCreateForm] = useState({
    email: "", password: "", full_name: "", nip: "", department: "IT", position: "",
    join_date: new Date().toISOString().slice(0,10), phone: "", address: "",
    base_salary: "", fixed_allowance: "", contract_type: "tetap", contract_end: "",
  });
  const [salaryFocus, setSalaryFocus] = useState({ base: false, allowance: false });

  const limit = 10;

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (deptFilter) params.set("department", deptFilter);
      if (statusFilter) params.set("status", statusFilter);
      params.set("page", String(page));
      params.set("limit", String(limit));

      const data = await api<{ data: Employee[]; total: number }>(`/api/employees?${params}`);
      setEmployees(data.data || []);
      setTotal(data.total || 0);
    } catch {} finally { setLoading(false); }
  }, [search, deptFilter, statusFilter, page]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (search) params.set("search", search);
        if (deptFilter) params.set("department", deptFilter);
        if (statusFilter) params.set("status", statusFilter);
        params.set("page", String(page));
        params.set("limit", String(limit));

        const data = await api<{ data: Employee[]; total: number }>(`/api/employees?${params}`);
        setEmployees(data.data || []);
        setTotal(data.total || 0);
      } catch {} finally { setLoading(false); }
    })();
  }, [search, deptFilter, statusFilter, page]);

  function handleSearch(v: string) {
    setSearch(v);
    setPage(1);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => fetchEmployees(), 300);
  }

  function openEdit(emp: Employee) {
    setEditEmp(emp);
    setEditForm({ full_name: emp.full_name, department: emp.department, position: emp.position, status: emp.status, phone: emp.phone || "", address: emp.address || "", contract_type: emp.contract_type || "tetap", contract_end: emp.contract_end ? emp.contract_end.slice(0, 10) : "" });
    setMsg("");
  }

  function openReports(emp: Employee) {
    setViewEmp(emp);
    setReportsLoading(true);
    fetch(`${API_URL}/api/work-reports/all?employee_id=${emp.id}&limit=10`, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then(r => r.json()).then(d => setReports(d.data || [])).catch(() => setReports([])).finally(() => setReportsLoading(false));
  }

  async function saveEdit() {
    if (!editEmp) return;
    setSaving(true); setMsg("");
    try {
      const body = new FormData();
      body.append("full_name", editForm.full_name);
      body.append("department", editForm.department);
      body.append("position", editForm.position);
      body.append("phone", editForm.phone);
      body.append("address", editForm.address);
      body.append("status", editForm.status);
      body.append("contract_type", editForm.contract_type);
      if (editForm.contract_end) body.append("contract_end", editForm.contract_end);
      await fetch(`${API_URL}/api/employees/${editEmp.id}`, { method: "PUT", body, headers: { Authorization: `Bearer ${getToken()}` } });
      setEditEmp(null);
      setMsg("Data berhasil disimpan"); setTimeout(() => setMsg(""), 3000);
      fetchEmployees();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  async function resignEmployee(emp: Employee) {
    setConfirmDialog({
      title: `Resign — ${emp.full_name}`,
      message: "Akun akan dinonaktifkan dan tidak bisa login. Data karyawan tetap tersimpan.",
      action: async () => {
        try {
          await api(`/api/employees/${emp.id}/resign`, { method: "POST" });
          setMsg(`${emp.full_name} berhasil diresign`); setTimeout(() => setMsg(""), 3000);
          fetchEmployees();
        } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
      },
    });
  }

  async function hardDeleteEmployee(emp: Employee) {
    setConfirmDialog({
      title: `Hapus Permanen — ${emp.full_name}`,
      message: "Semua data karyawan dan akun akan dihapus total. Tindakan ini tidak bisa dibatalkan!",
      action: async () => {
        try {
          await api(`/api/employees/${emp.id}/hard-delete`, { method: "POST" });
          setMsg(`${emp.full_name} dihapus permanen`); setTimeout(() => setMsg(""), 3000);
          fetchEmployees();
        } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
      },
      danger: true,
    });
  }

  async function generateContract(employeeId: string) {
    try {
      await api(`/api/employees/${employeeId}/generate-contract`, { method: "POST" });
      setMsg("Slip kontrak berhasil digenerate"); setTimeout(() => setMsg(""), 3000);
      fetchEmployees();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!createForm.email || !createForm.password || !createForm.full_name || !createForm.join_date) return;
    setCreateSaving(true); setCreateMsg("");
    try {
      const body = new FormData();
      body.append("email", createForm.email);
      body.append("password", createForm.password);
      body.append("full_name", createForm.full_name);
      body.append("department", createForm.department);
      body.append("position", createForm.position);
      body.append("join_date", createForm.join_date);
      body.append("phone", createForm.phone);
      body.append("address", createForm.address);
      if (createForm.base_salary) body.append("base_salary", createForm.base_salary);
      if (createForm.fixed_allowance) body.append("fixed_allowance", createForm.fixed_allowance);
      body.append("role", "Employee");
      body.append("contract_type", createForm.contract_type);
      if (createForm.contract_type === "kontrak" && createForm.contract_end) {
        body.append("contract_end", createForm.contract_end);
      }
      if (createForm.nip) body.append("nip", createForm.nip);
      await fetch(`${API_URL}/api/employees`, { method: "POST", body, headers: { Authorization: `Bearer ${getToken()}` } });
      setCreateForm({ email: "", password: "", full_name: "", nip: "", department: "IT", position: "", join_date: new Date().toISOString().slice(0,10), phone: "", address: "", base_salary: "", fixed_allowance: "", contract_type: "tetap", contract_end: "" });
      setShowCreate(false); setCreateMsg(`Karyawan berhasil dibuat. Akun login: ${createForm.email} / ${createForm.password}`); setTimeout(() => setCreateMsg(""), 8000);
      fetchEmployees();
    } catch (e) { setCreateMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setCreateSaving(false); }
  }

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Karyawan</h1>
            <p className="text-sm text-slate-500 mt-1">Kelola data seluruh karyawan</p>
          </div>
          <Button onClick={() => setShowCreate(true)} className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700">
            <Plus className="w-4 h-4 mr-2"/>Tambah Karyawan
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="shadow-sm border-slate-200">
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Cari nama, NIP, atau posisi..."
                className="pl-9 h-10 rounded-xl border-slate-300"
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
              />
            </div>
            <select
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-700"
              value={deptFilter}
              onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }}
            >
              <option value="">Semua Departemen</option>
              <option value="IT">IT</option>
              <option value="Management">Management</option>
              <option value="Marketing">Marketing</option>
              <option value="Operations">Operations</option>
            </select>
            <select
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-700"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            >
              <option value="">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
              <option value="resigned">Resign</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Contract Warning */}
      {(() => {
        const expiring = employees.filter(e => {
          if (!e.contract_end) return false;
          const days = (new Date(e.contract_end).getTime() - now) / (1000*60*60*24);
          return days <= 30 && days > -30;
        });
        if (expiring.length === 0) return null;
        return (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-semibold text-red-700 mb-2">⚠️ Kontrak Mendekati Habis ({expiring.length})</p>
            <div className="flex flex-wrap gap-2">
              {expiring.map(e => {
                const days = Math.ceil((new Date(e.contract_end).getTime() - now) / (1000*60*60*24));
                return (
                  <Badge key={e.id} className={cn("text-xs", days < 0 ? "bg-red-100 text-red-700 border-red-300" : "bg-amber-100 text-amber-700 border-amber-200")}>
                    {e.full_name}: {days < 0 ? "Expired" : `${days}h lagi`}
                  </Badge>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Table */}
      <Card className="shadow-sm border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                {["NIP", "Nama", "Departemen", "Posisi", "Tgl Masuk", "Gaji", "Status", "Laporan", ""].map((h) => (
                  <th key={h} className="text-left px-4 py-3 font-medium text-slate-500 text-xs uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-16 text-center">
                    <div className="flex items-center justify-center gap-2 text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Memuat data...
                    </div>
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-16 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Users className="w-10 h-10 text-slate-300" />
                      <p className="text-slate-500 font-medium">Tidak ada data</p>
                      <p className="text-xs text-slate-400">Coba ubah filter atau kata kunci pencarian</p>
                    </div>
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{emp.nip}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{emp.full_name}</td>
                    <td className="px-4 py-3">
                      <span className="text-slate-600">
                        {emp.department}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{emp.position}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {new Date(emp.join_date).toLocaleDateString("id-ID")}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {emp.salary_status ? (
                        <div>
                          <div><span className="font-medium text-slate-900">{formatRp(emp.base_salary)}</span></div>
                          {emp.fixed_allowance > 0 && <div className="text-slate-400 text-[10px] mt-0.5">Tunj: {formatRp(emp.fixed_allowance)}</div>}
                          <Badge className={cn("text-[9px] mt-1 border-0", emp.salary_status === "active" ? "bg-transparent font-bold text-slate-900" : emp.salary_status === "rejected" ? "bg-transparent text-red-600" : "bg-transparent text-amber-600")}>
                            {emp.salary_status === "active" ? "Disetujui" : emp.salary_status === "rejected" ? "Ditolak" : "Pending"}
                          </Badge>
                          {(emp.contract_end || emp.contract_url) && (
                            <div className="text-[9px] text-slate-400 mt-0.5">
                              <span>{emp.contract_type === "tetap" ? "Tetap" : emp.contract_type === "kontrak" ? "Kontrak" : emp.contract_type}</span>
                              {emp.contract_end && <span>{" · "}{new Date(emp.contract_end).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"2-digit"})}</span>}
                              {emp.contract_url ? (
                                <a href={`${API_URL}${emp.contract_url}`} target="_blank" className="ml-1 text-slate-900 hover:text-slate-600 font-medium">
                                  Slip
                                </a>
                              ) : (
                                <button onClick={() => generateContract(emp.id)} className="ml-1 text-slate-900 hover:text-slate-600 font-medium">
                                  Buat
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={cn("text-[10px] border-0", statusStyle[emp.status] || "bg-slate-100 text-slate-600")}>
                        {emp.status === "active" ? "Aktif" : emp.status === "inactive" ? "Nonaktif" : "Resign"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3"><Button size="sm" variant="ghost" className="h-7 text-xs" onClick={()=>openReports(emp)}><FileText className="w-3 h-3"/></Button></td>
                    <td className="px-4 py-3">
                      <div className="flex gap-0.5">
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={()=>openEdit(emp)} title="Edit"><Pencil className="w-3 h-3"/></Button>
                        {emp.status !== "resigned" && emp.status !== "inactive" ? (
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500 hover:text-red-600 hover:bg-red-50" onClick={()=>resignEmployee(emp)} title="Resign / Pecat"><UserX className="w-3 h-3"/></Button>
                        ) : (
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500 hover:text-red-600 hover:bg-red-50" onClick={()=>hardDeleteEmployee(emp)} title="Hapus Permanen"><Trash2 className="w-3 h-3"/></Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
          <p className="text-xs text-slate-500">
            {total} karyawan · Halaman {page} dari {totalPages || 1}
          </p>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="h-8 w-8 p-0 rounded-lg">
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="h-8 w-8 p-0 rounded-lg">
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </Card>

      {msg && <div className={cn("fixed top-4 right-4 z-50 text-sm rounded-xl px-4 py-3 border shadow-lg", msg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      {editEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setEditEmp(null)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-2xl p-6">
            <h3 className="font-semibold text-slate-900 text-lg mb-4">Edit Data — {editEmp.full_name}</h3>
            <div className="space-y-3">
              <div><label className="text-xs font-medium text-slate-600 mb-1 block">Nama</label><input className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" value={editForm.full_name} onChange={e=>setEditForm(f=>({...f,full_name:e.target.value}))}/></div>
              <div><label className="text-xs font-medium text-slate-600 mb-1 block">Departemen</label><input className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" value={editForm.department} onChange={e=>setEditForm(f=>({...f,department:e.target.value}))}/></div>
              <div><label className="text-xs font-medium text-slate-600 mb-1 block">Posisi</label><input className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" value={editForm.position} onChange={e=>setEditForm(f=>({...f,position:e.target.value}))}/></div>
              <div><label className="text-xs font-medium text-slate-600 mb-1 block">Telepon</label><input className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" value={editForm.phone} onChange={e=>setEditForm(f=>({...f,phone:e.target.value}))}/></div>
              <div><label className="text-xs font-medium text-slate-600 mb-1 block">Status</label>
                <select value={editForm.status} onChange={e=>setEditForm(f=>({...f,status:e.target.value}))} className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm">
                  <option value="active">Aktif</option><option value="inactive">Nonaktif</option><option value="resigned">Resign</option>
                </select>
              </div>
              <div><label className="text-xs font-medium text-slate-600 mb-1 block">Alamat</label><input className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" value={editForm.address} onChange={e=>setEditForm(f=>({...f,address:e.target.value}))}/></div>
              <div><label className="text-xs font-medium text-slate-600 mb-1 block">Tipe Kontrak</label>
                <select value={editForm.contract_type} onChange={e=>setEditForm(f=>({...f,contract_type:e.target.value, contract_end: e.target.value === "tetap" ? "" : f.contract_end}))} className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm">
                  <option value="tetap">Tetap</option><option value="kontrak">Kontrak</option>
                </select>
              </div>
              <div className="space-y-3 p-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/50">
                <p className="text-[10px] text-slate-400">Slip kontrak dapat digenerate ulang dari tabel.</p>
                {editForm.contract_type === "kontrak" && (
                  <div><label className="text-xs font-medium text-slate-600 mb-1 block">Tgl Berakhir Kontrak</label><input type="date" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" value={editForm.contract_end} onChange={e=>setEditForm(f=>({...f,contract_end:e.target.value}))}/></div>
                )}
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button onClick={saveEdit} disabled={saving} className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700">{saving?<Loader2 className="w-4 h-4 animate-spin"/>:"Simpan"}</Button>
              <Button variant="outline" onClick={()=>setEditEmp(null)} className="h-10 rounded-xl border-slate-300">Batal</Button>
            </div>
          </div>
        </div>
      )}

      {viewEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setViewEmp(null)} />
          <div className="relative z-10 w-full max-w-lg max-h-[80vh] rounded-2xl bg-white shadow-2xl p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-slate-900 text-lg">Laporan — {viewEmp.full_name}</h3>
                <p className="text-xs text-slate-400">{viewEmp.department} · {viewEmp.position}</p>
              </div>
              <button onClick={() => setViewEmp(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
            {reportsLoading ? <div className="text-sm text-slate-400 py-8 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto mb-2"/>Memuat laporan...</div>
            : reports.length === 0 ? <div className="text-center py-12"><FileText className="w-12 h-12 text-slate-300 mx-auto mb-3"/><p className="font-medium text-slate-500">Belum ada laporan</p><p className="text-xs text-slate-400 mt-1">Karyawan ini belum mengirim laporan kinerja.</p></div>
            : <div className="space-y-2">{reports.map(r => (
              <div key={r.id} className="rounded-xl border border-slate-100 p-4">
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{r.content}</p>
                <p className="text-[10px] text-slate-400 mt-2">{new Date(r.created_at).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
                {r.feedback ? (
                  <div className="mt-2 p-2 rounded-lg bg-blue-50 border border-blue-100">
                    <p className="text-[10px] text-blue-500 font-medium mb-0.5">Feedback Atasan</p>
                    <p className="text-xs text-blue-700">{r.feedback}</p>
                  </div>
                ) : (
                  <div className="mt-2 flex gap-2">
                    <input
                      className="flex-1 h-8 rounded-lg border border-slate-300 px-2 text-xs"
                      placeholder="Tulis feedback..."
                      value={feedbackText[r.id] || ""}
                      onChange={e => setFeedbackText(f => ({...f, [r.id]: e.target.value}))}
                    />
                    <Button
                      size="sm"
                      disabled={!feedbackText[r.id]?.trim() || feedbackSubmitting === r.id}
                      onClick={async () => {
                        const fb = feedbackText[r.id]?.trim();
                        if (!fb || !viewEmp) return;
                        setFeedbackSubmitting(r.id);
                        try {
                          const fd = new FormData();
                          fd.append("feedback", fb);
                          await fetch(`${API_URL}/api/work-reports/${r.id}/feedback`, { method: "PUT", body: fd, headers: { Authorization: `Bearer ${getToken()}` } });
                          setFeedbackText(f => ({...f, [r.id]: ""}));
                          openReports(viewEmp);
                        } catch {} finally { setFeedbackSubmitting(null); }
                      }}
                      className="h-8 text-xs rounded-lg bg-blue-600 hover:bg-blue-700"
                    >
                      {feedbackSubmitting === r.id ? <Loader2 className="w-3 h-3 animate-spin"/> : <Save className="w-3 h-3"/>}
                    </Button>
                  </div>
                )}
              </div>
              ))}</div>}
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowCreate(false)} />
          <div className="relative z-10 w-full max-w-lg max-h-[90vh] rounded-2xl bg-white shadow-2xl p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg text-slate-900">Tambah Karyawan Baru</h3>
              <button onClick={() => setShowCreate(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5"/></button>
            </div>
            {createMsg && <div className={cn("text-sm rounded-xl px-4 py-3 border mb-3", createMsg.includes("berhasil")?"bg-emerald-50 text-emerald-700 border-emerald-200":"bg-red-50 text-red-700 border-red-200")}>{createMsg}</div>}
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-slate-500 mb-1 block">Email*</label><Input type="email" value={createForm.email} onChange={e=>setCreateForm(f=>({...f,email:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" required/></div>
                <div><label className="text-xs text-slate-500 mb-1 block">Password*</label><Input type="password" value={createForm.password} onChange={e=>setCreateForm(f=>({...f,password:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" required/></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-slate-500 mb-1 block">Nama Lengkap*</label><Input value={createForm.full_name} onChange={e=>setCreateForm(f=>({...f,full_name:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" required/></div>
                <div><label className="text-xs text-slate-500 mb-1 block">NIP</label><Input value={createForm.nip} onChange={e=>setCreateForm(f=>({...f,nip:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" placeholder="Auto-generate jika kosong"/></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-slate-500 mb-1 block">Departemen</label>
                  <select value={createForm.department} onChange={e=>setCreateForm(f=>({...f,department:e.target.value}))} className="h-9 rounded-lg border border-slate-300 px-2 text-sm w-full">
                    {["IT","Management","Marketing","Operations"].map(d=><option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div><label className="text-xs text-slate-500 mb-1 block">Jabatan</label><Input value={createForm.position} onChange={e=>setCreateForm(f=>({...f,position:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-slate-500 mb-1 block">Tgl Masuk*</label><Input type="date" value={createForm.join_date} onChange={e=>setCreateForm(f=>({...f,join_date:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" required/></div>
                <div><label className="text-xs text-slate-500 mb-1 block">Telepon</label><Input value={createForm.phone} onChange={e=>setCreateForm(f=>({...f,phone:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
              </div>
              <div><label className="text-xs text-slate-500 mb-1 block">Alamat</label><Input value={createForm.address} onChange={e=>setCreateForm(f=>({...f,address:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm"/></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-slate-500 mb-1 block">Gaji Pokok (Rp)</label><Input type="text" value={salaryFocus.base ? createForm.base_salary : formatNum(createForm.base_salary)} onFocus={()=>setSalaryFocus(f=>({...f,base:true}))} onBlur={()=>setSalaryFocus(f=>({...f,base:false}))} onChange={e=>setCreateForm(f=>({...f,base_salary:unformatNum(e.target.value)}))} placeholder="5.000.000" className="h-9 rounded-lg border-slate-300 text-sm"/></div>
                <div><label className="text-xs text-slate-500 mb-1 block">Tunjangan Tetap (Rp)</label><Input type="text" value={salaryFocus.allowance ? createForm.fixed_allowance : formatNum(createForm.fixed_allowance)} onFocus={()=>setSalaryFocus(f=>({...f,allowance:true}))} onBlur={()=>setSalaryFocus(f=>({...f,allowance:false}))} onChange={e=>setCreateForm(f=>({...f,fixed_allowance:unformatNum(e.target.value)}))} placeholder="1.500.000" className="h-9 rounded-lg border-slate-300 text-sm"/></div>
              </div>
              <div><label className="text-xs text-slate-500 mb-1 block">Tipe Kontrak</label>
                <select value={createForm.contract_type} onChange={e=>setCreateForm(f=>({...f,contract_type:e.target.value}))} className="h-9 rounded-lg border border-slate-300 px-2 text-sm w-full">
                  <option value="tetap">Tetap</option><option value="kontrak">Kontrak</option>
                </select>
              </div>
              <div className="space-y-3 p-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/50">
                {createForm.contract_type === "kontrak" && (
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Tanggal Berakhir Kontrak</label>
                    <Input type="date" value={createForm.contract_end} onChange={e=>setCreateForm(f=>({...f,contract_end:e.target.value}))} className="h-9 rounded-lg border-slate-300 text-sm" />
                  </div>
                )}
                <p className="text-[10px] text-slate-400">Slip kontrak akan digenerate otomatis sebagai PDF.</p>
              </div>
              <p className="text-[10px] text-slate-400">NIP dibuat otomatis jika dikosongkan. Akun = role Employee.</p>
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" onClick={()=>setShowCreate(false)} className="flex-1 h-10 rounded-xl border-slate-300">Batal</Button>
                <Button type="submit" disabled={createSaving} className="flex-1 h-10 rounded-xl bg-slate-800 hover:bg-slate-700">{createSaving?<Loader2 className="w-4 h-4 mr-2 animate-spin"/>:<Save className="w-4 h-4 mr-2"/>}Buat Karyawan</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setConfirmDialog(null)} />
          <div className="relative z-10 w-full max-w-sm rounded-2xl bg-white shadow-2xl p-6">
            <h3 className="font-semibold text-slate-900 mb-2">{confirmDialog.title}</h3>
            <p className="text-sm text-slate-500 mb-6">{confirmDialog.message}</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setConfirmDialog(null)} className="flex-1 h-10 rounded-xl border-slate-300">Batal</Button>
              <Button onClick={() => { const a = confirmDialog.action; setConfirmDialog(null); a(); }} className="flex-1 h-10 rounded-xl bg-red-600 hover:bg-red-700">{confirmDialog.danger ? "Hapus" : "Resign"}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}