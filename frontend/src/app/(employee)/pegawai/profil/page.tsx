"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Camera, Download } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const isFormData = opts?.body instanceof FormData;
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}`, ...(isFormData ? {} : { "Content-Type": "application/json" }) } });
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

interface Profile {
  id: string; user_id: string; email: string; nip: string; full_name: string; role: string;
  department: string; position: string; join_date: string; status: string;
  phone: string; address: string; emergency_contact: string; emergency_phone: string;
  photo_url?: string; contract_type?: string; contract_url?: string; contract_end?: string;
}

export default function ProfilPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ phone: "", address: "", emergency_contact: "", emergency_phone: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [pwForm, setPwForm] = useState({ old: "", new: "" });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  async function fetchProfile() {
    try {
      const data = await api<Profile>("/api/employees/me");
      setProfile(data);
      setForm({ phone: data.phone || "", address: data.address || "", emergency_contact: data.emergency_contact || "", emergency_phone: data.emergency_phone || "" });
    } catch {}
  }

  useEffect(() => {
    (async () => { await fetchProfile(); setLoading(false); })();
  }, []);

  async function handleSave() {
    setSaving(true); setMsg("");
    try {
      const body = new FormData();
      body.append("phone", form.phone);
      body.append("address", form.address);
      body.append("emergency_contact", form.emergency_contact);
      body.append("emergency_phone", form.emergency_phone);
      if (photoFile) body.append("photo", photoFile);
      await api("/api/employees/me", { method: "PUT", body, headers: {} });
      setEdit(false); setPhotoFile(null); setPhotoPreview(null);
      setMsg("Profil berhasil diperbarui"); setTimeout(() => setMsg(""), 3000);
      fetchProfile();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setSaving(false); }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwSaving(true); setPwMsg("");
    try {
      await api("/api/auth/change-password", { method: "PUT", body: JSON.stringify({ old_password: pwForm.old, new_password: pwForm.new }) });
      setPwMsg("Password berhasil diubah"); setPwForm({ old: "", new: "" });
      setShowPassword(false); setTimeout(() => setPwMsg(""), 3000);
    } catch (e) { setPwMsg(e instanceof Error ? e.message : "Gagal"); }
    finally { setPwSaving(false); }
  }

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  }

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

  const info: Array<{ label: string; value: string; badge?: string; link?: boolean }> = [
    { label: "Email", value: profile?.email || "—" },
    { label: "NIP", value: profile?.nip || "—" },
    { label: "Departemen", value: profile?.department || "—" },
    { label: "Posisi", value: profile?.position || "—" },
    { label: "Tanggal Masuk", value: profile?.join_date ? new Date(profile.join_date).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "—" },
    { label: "Status", value: profile?.status === "active" ? "Aktif" : profile?.status || "—", badge: profile?.status === "active" ? "text-emerald-600" : "text-slate-600" },
    { label: "Jenis Kontrak", value: profile?.contract_type === "tetap" ? "Tetap" : profile?.contract_type === "kontrak" ? "Kontrak" : profile?.contract_type || "—", badge: profile?.contract_type === "tetap" ? "text-blue-600" : "text-amber-600" },
    ...(profile?.contract_end ? [{ label: "Kontrak Berakhir", value: new Date(profile.contract_end).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) }] : []),
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Profil</h1>
        <p className="text-sm text-slate-500 mt-1">Data diri dan organisasi Anda</p>
      </div>

      {msg && <div className={cn("text-sm rounded-xl px-4 py-3 border", msg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{msg}</div>}

      {/* Data Diri */}
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <label className="relative cursor-pointer group">
                <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center overflow-hidden">
                  {photoPreview ? (
                    <img src={photoPreview} className="w-full h-full object-cover" alt="Preview" />
                  ) : profile?.photo_url ? (
                    <img src={`${API_URL}${profile.photo_url}`} className="w-full h-full object-cover" alt="Foto" />
                  ) : (
                    <span className="text-xl font-bold text-teal-400">{profile?.full_name?.charAt(0) || "U"}</span>
                  )}
                </div>
                <div className="absolute inset-0 rounded-xl bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera className="w-4 h-4 text-white" />
                </div>
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
              </label>
              <div>
                <CardTitle className="text-lg font-semibold text-slate-900">{profile?.full_name}</CardTitle>
                <p className="text-xs text-slate-400">{profile?.role}</p>
              </div>
            </div>
            {!edit && (
              <Button variant="outline" size="sm" onClick={() => setEdit(true)} className="h-9 rounded-xl border-slate-300">
                Edit
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2">
            {info.map((i) => (
              <div key={i.label} className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-50">
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider">{i.label}</p>
                  {i.badge ? <Badge variant="ghost" className={cn("text-[10px] font-medium", i.badge)}>{i.value}</Badge> : <p className="text-sm text-slate-700 truncate">{i.value || "—"}</p>}
                </div>
              </div>
            ))}
          </div>
          {profile?.contract_url && (
            <div className="mt-4 p-3 rounded-xl border border-dashed border-amber-300 bg-amber-50/50 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-900">Slip Kontrak</p>
                <p className="text-[10px] text-slate-400">Dokumen kontrak kerja Anda</p>
              </div>
              <a href={`${API_URL}${profile.contract_url}`} target="_blank" className="h-9 px-4 rounded-xl bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 hover:bg-slate-700 transition-colors">
                <Download className="w-3.5 h-3.5"/>Unduh PDF
              </a>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Kontak */}
      {edit && (
        <Card className="shadow-sm border-teal-200 ring-1 ring-teal-200">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Edit Kontak</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Telepon</label>
                <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} className="h-10 rounded-xl border-slate-300" placeholder="+62..." />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Alamat</label>
                <Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} className="h-10 rounded-xl border-slate-300" placeholder="Alamat domisili" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Kontak Darurat</label>
                <Input value={form.emergency_contact} onChange={e => setForm(f => ({ ...f, emergency_contact: e.target.value }))} className="h-10 rounded-xl border-slate-300" placeholder="Nama kontak darurat" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Telepon Darurat</label>
                <Input value={form.emergency_phone} onChange={e => setForm(f => ({ ...f, emergency_phone: e.target.value }))} className="h-10 rounded-xl border-slate-300" placeholder="+62..." />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSave} disabled={saving} className="h-10 rounded-xl bg-teal-500 hover:bg-teal-600">{saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Simpan</Button>
              <Button variant="outline" onClick={() => setEdit(false)} className="h-10 rounded-xl border-slate-300">Batal</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Ganti Password */}
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Keamanan</CardTitle>
            <Button variant="outline" size="sm" onClick={() => setShowPassword(!showPassword)} className="h-9 rounded-xl border-slate-300 text-xs">
              {showPassword ? "Tutup" : "Ganti Password"}
            </Button>
          </div>
        </CardHeader>
        {showPassword && (
          <CardContent>
            {pwMsg && <div className={cn("text-sm rounded-xl px-4 py-3 border mb-3", pwMsg.includes("berhasil") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200")}>{pwMsg}</div>}
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div><label className="text-xs font-medium text-slate-600 mb-1 block">Password Lama</label><Input type="password" value={pwForm.old} onChange={e => setPwForm(f => ({...f, old: e.target.value}))} className="h-10 rounded-xl border-slate-300" required/></div>
              <div><label className="text-xs font-medium text-slate-600 mb-1 block">Password Baru (min 6 karakter)</label><Input type="password" value={pwForm.new} onChange={e => setPwForm(f => ({...f, new: e.target.value}))} className="h-10 rounded-xl border-slate-300" required/></div>
              <Button type="submit" disabled={pwSaving} className="h-10 rounded-xl bg-teal-500 hover:bg-teal-600">{pwSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin"/> : null}Ubah Password</Button>
            </form>
          </CardContent>
        )}
      </Card>
    </div>
  );
}