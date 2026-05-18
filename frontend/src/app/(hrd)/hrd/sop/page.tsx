"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Loader2, Upload, FileText, Trash2, File, Wand2,
  CheckCircle, XCircle, Play,
} from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }

async function api<T>(ep: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { ...opts, headers: { ...opts?.headers, Authorization: `Bearer ${getToken()}` } });
  if (!r.ok) { const d = await r.json().catch(()=>null); throw new Error(d?.detail || "Gagal"); }
  return r.json();
}

interface Document {
  id: string;
  filename: string;
  title: string | null;
  file_size: number;
  chunk_count: number;
  created_at: string;
}

interface ExtractedRule {
  id: string;
  sop_document_id: string;
  sop_title: string | null;
  status: string;
  extracted_data: Record<string, string | number | boolean | null> | null;
  approved_by: string | null;
  approved_at: string | null;
  applied_at: string | null;
  created_at: string;
}

function formatBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b/1024).toFixed(0)} KB`;
  return `${(b/1048576).toFixed(1)} MB`;
}

const statusColors: Record<string, string> = {
  draft: "bg-slate-100 text-slate-600",
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-blue-100 text-blue-700",
  applied: "bg-emerald-100 text-emerald-700",
  rejected: "bg-red-100 text-red-700",
};

const statusLabels: Record<string, string> = {
  draft: "Draft",
  pending: "Menunggu",
  approved: "Disetujui",
  applied: "Diterapkan",
  rejected: "Ditolak",
};

export default function SopPage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [rules, setRules] = useState<ExtractedRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState<string | null>(null);
  const [applying, setApplying] = useState<string | null>(null);
  const [success, setSuccess] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewRule, setPreviewRule] = useState<ExtractedRule | null>(null);

  const fetchDocs = useCallback(async () => {
    try {
      const data = await api<Document[]>("/api/rag/documents");
      setDocs(Array.isArray(data) ? data : (data as unknown as { data: Document[] }).data || []);
    } catch {} finally { setLoading(false); }
  }, []);

  const fetchRules = useCallback(async () => {
    setRulesLoading(true);
    try {
      const data = await api<{ data: ExtractedRule[] }>("/api/sop/rules");
      setRules(data.data || []);
    } catch {} finally { setRulesLoading(false); }
  }, []);

  useEffect(() => {
    (async () => { await fetchDocs(); await fetchRules(); })();
  }, [fetchDocs, fetchRules]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) return;
    setError(""); setSuccess(""); setUploading(true);
    try {
      const form = new FormData();
      form.append("file", selectedFile);
      if (title.trim()) form.append("title", title.trim());
      await api("/api/rag/upload", { method: "POST", body: form, headers: {} });
      setSelectedFile(null); setTitle("");
      setSuccess(`${selectedFile.name} berhasil diupload`);
      setTimeout(() => setSuccess(""), 3000);
      fetchDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload gagal");
    } finally { setUploading(false); }
  }

  async function handleDelete(id: string) {
    try {
      await api(`/api/rag/documents/${id}`, { method: "DELETE" });
      setDocs(prev => prev.filter(d => d.id !== id));
      setSuccess("Dokumen berhasil dihapus");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus dokumen");
    }
  }

  async function handleExtract(docId: string) {
    setExtracting(docId); setError(""); setSuccess("");
    try {
      const result = await api<{ success: boolean; rule_id: string; extracted_data: Record<string, string | number | boolean | null>; message: string }>(`/api/sop/${docId}/extract`, { method: "POST" });
      setSuccess(result.message || "Aturan berhasil diekstrak");
      setTimeout(() => setSuccess(""), 3000);
      fetchRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekstrak aturan");
    } finally { setExtracting(null); }
  }

  async function handleApprove(ruleId: string) {
    try {
      await api(`/api/sop/rules/${ruleId}/approve`, { method: "POST" });
      setSuccess("Aturan disetujui");
      setTimeout(() => setSuccess(""), 3000);
      fetchRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyetujui");
    }
  }

  async function handleReject(ruleId: string) {
    try {
      await api(`/api/sop/rules/${ruleId}/reject`, { method: "POST" });
      setSuccess("Aturan ditolak");
      setTimeout(() => setSuccess(""), 3000);
      fetchRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menolak");
    }
  }

  async function handleApply(ruleId: string) {
    setApplying(ruleId);
    try {
      const result = await api<{ success: boolean; message: string }>(`/api/sop/rules/${ruleId}/apply`, { method: "POST" });
      setSuccess(result.message || "Aturan diterapkan ke sistem");
      setTimeout(() => setSuccess(""), 3000);
      fetchRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menerapkan aturan");
    } finally { setApplying(null); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Dokumen SOP</h1>
        <p className="text-sm text-slate-500 mt-1">Upload SOP, ekstrak aturan dengan AI, dan terapkan ke sistem</p>
      </div>

      {error && <div className="bg-red-50 text-red-700 text-sm rounded-xl px-4 py-3 border border-red-200">{error}</div>}
      {success && <div className="bg-emerald-50 text-emerald-700 text-sm rounded-xl px-4 py-3 border border-emerald-200">{success}</div>}

      {/* Upload */}
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3"><CardTitle className="text-base font-semibold">Upload Dokumen Baru</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="space-y-3">
            <Input placeholder="Judul dokumen (opsional)" value={title} onChange={e => setTitle(e.target.value)} className="h-10 rounded-xl border-slate-300" />
            <div className="flex gap-3">
              <label className="flex-1 flex items-center gap-2 h-10 rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-400 bg-slate-50 px-4 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-slate-400" />
                <span className="text-sm text-slate-500 truncate">{selectedFile ? selectedFile.name : "Pilih file PDF atau DOCX"}</span>
                <input type="file" accept=".pdf,.docx" className="hidden" onChange={e => setSelectedFile(e.target.files?.[0] || null)} />
              </label>
              <Button type="submit" disabled={!selectedFile || uploading} className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700">
                {uploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin"/> : <Upload className="w-4 h-4 mr-2"/>}
                Upload
              </Button>
            </div>
            <p className="text-[10px] text-slate-400">PDF atau DOCX, maks 10 MB. AI akan membaca dan mengekstrak aturan jam kerja, lembur, dan kebijakan penggajian.</p>
          </form>
        </CardContent>
      </Card>

      {/* Documents List with Extract Button */}
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">Daftar Dokumen ({docs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-400 py-8 justify-center"><Loader2 className="w-4 h-4 animate-spin"/>Memuat...</div>
          ) : docs.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3"/>
              <p className="font-medium text-slate-500">Belum ada dokumen</p>
              <p className="text-xs text-slate-400 mt-1">Upload SOP agar AI bisa mengekstrak aturan</p>
            </div>
          ) : (
            <div className="space-y-2">
              {docs.map(d => (
                <div key={d.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 group">
                  <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                    <File className="w-4 h-4 text-blue-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{d.title || d.filename}</p>
                    <p className="text-xs text-slate-400">{formatBytes(d.file_size)} · {d.chunk_count} chunk · {new Date(d.created_at).toLocaleDateString("id-ID")}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs"
                      disabled={extracting === d.id}
                      onClick={() => handleExtract(d.id)}
                    >
                      {extracting === d.id ? <Loader2 className="w-3 h-3 mr-1 animate-spin"/> : <Wand2 className="w-3 h-3 mr-1"/>}
                      Ekstrak
                    </Button>
                    <button onClick={() => handleDelete(d.id)} className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Extracted Rules */}
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">Aturan Terekstrak ({rules.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {rulesLoading ? (
            <div className="flex items-center gap-2 text-sm text-slate-400 py-8 justify-center"><Loader2 className="w-4 h-4 animate-spin"/>Memuat...</div>
          ) : rules.length === 0 ? (
            <div className="text-center py-12">
              <Wand2 className="w-12 h-12 text-slate-300 mx-auto mb-3"/>
              <p className="font-medium text-slate-500">Belum ada aturan terekstrak</p>
              <p className="text-xs text-slate-400 mt-1">Klik &quot;Ekstrak&quot; pada dokumen SOP untuk mulai</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rules.map(r => (
                <div key={r.id} className="p-4 rounded-xl border border-slate-100 hover:bg-slate-50/50">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Badge className={statusColors[r.status] || "bg-slate-100 text-slate-600"}>{statusLabels[r.status] || r.status}</Badge>
                      <span className="text-xs text-slate-400">{new Date(r.created_at).toLocaleDateString("id-ID")}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {r.status === "draft" && (
                        <>
                          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => handleApprove(r.id)}>
                            <CheckCircle className="w-3 h-3 mr-1"/>Setujui
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500" onClick={() => handleReject(r.id)}>
                            <XCircle className="w-3 h-3 mr-1"/>Tolak
                          </Button>
                        </>
                      )}
                      {r.status === "approved" && (
                        <Button size="sm" className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700" disabled={applying === r.id} onClick={() => handleApply(r.id)}>
                          {applying === r.id ? <Loader2 className="w-3 h-3 mr-1 animate-spin"/> : <Play className="w-3 h-3 mr-1"/>}
                          Terapkan
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setPreviewRule(previewRule?.id === r.id ? null : r)}>
                        {previewRule?.id === r.id ? "Tutup" : "Detail"}
                      </Button>
                    </div>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{r.sop_title || "SOP Tanpa Judul"}</p>
                  
                  {/* Rule Preview */}
                  {previewRule?.id === r.id && r.extracted_data && (
                    <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs space-y-1.5">
                      {r.extracted_data.jam_masuk && (
                        <div className="flex justify-between"><span className="text-slate-500">Jam Masuk</span><span className="font-medium">{r.extracted_data.jam_masuk}</span></div>
                      )}
                      {r.extracted_data.jam_pulang && (
                        <div className="flex justify-between"><span className="text-slate-500">Jam Pulang</span><span className="font-medium">{r.extracted_data.jam_pulang}</span></div>
                      )}
                      {r.extracted_data.toleransi_menit !== null && (
                        <div className="flex justify-between"><span className="text-slate-500">Toleransi Telat</span><span className="font-medium">{r.extracted_data.toleransi_menit} menit</span></div>
                      )}
                      {r.extracted_data.jam_normal_per_hari !== null && (
                        <div className="flex justify-between"><span className="text-slate-500">Jam Normal/Hari</span><span className="font-medium">{r.extracted_data.jam_normal_per_hari} jam</span></div>
                      )}
                      {r.extracted_data.tarif_lembur_jam_pertama !== null && (
                        <div className="flex justify-between"><span className="text-slate-500">Tarif Lembur Pertama</span><span className="font-medium">{r.extracted_data.tarif_lembur_jam_pertama}x</span></div>
                      )}
                      {r.extracted_data.tarif_lembur_jam_berikutnya !== null && (
                        <div className="flex justify-between"><span className="text-slate-500">Tarif Lembur Berikutnya</span><span className="font-medium">{r.extracted_data.tarif_lembur_jam_berikutnya}x</span></div>
                      )}
                      {r.extracted_data.skema_pajak && (
                        <div className="flex justify-between"><span className="text-slate-500">Skema Pajak</span><span className="font-medium uppercase">{r.extracted_data.skema_pajak}</span></div>
                      )}
                      <div className="pt-2 mt-2 border-t border-slate-100"><p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">Kebijakan Disiplin</p></div>
                      {r.extracted_data.potongan_telat_per_hari !== null && (
                        <div className="flex justify-between"><span className="text-slate-500">Potongan Telat/Hari</span><span className="font-medium">Rp {Number(r.extracted_data.potongan_telat_per_hari).toLocaleString("id-ID")}</span></div>
                      )}
                      {r.extracted_data.potongan_alpha_per_hari !== null && (
                        <div className="flex justify-between"><span className="text-slate-500">Potongan Alpha/Hari</span><span className="font-medium">Rp {Number(r.extracted_data.potongan_alpha_per_hari).toLocaleString("id-ID")}</span></div>
                      )}
                      {r.extracted_data.max_toleransi_telat_bulanan !== null && (
                        <div className="flex justify-between"><span className="text-slate-500">Toleransi Telat/Bulan</span><span className="font-medium">{r.extracted_data.max_toleransi_telat_bulanan}x</span></div>
                      )}
                      {r.extracted_data.departemen && (
                        <div className="flex justify-between"><span className="text-slate-500">Departemen</span><span className="font-medium">{r.extracted_data.departemen}</span></div>
                      )}
                      {r.extracted_data.berlaku_mulai && (
                        <div className="flex justify-between"><span className="text-slate-500">Berlaku Mulai</span><span className="font-medium">{r.extracted_data.berlaku_mulai}</span></div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}