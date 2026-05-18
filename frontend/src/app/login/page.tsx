"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Loader2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Users,
  ShieldCheck,
  UserCheck,
  Briefcase,
} from "lucide-react";

const roleDashboard: Record<string, string> = {
  Admin: "/admin",
  HRD: "/hrd",
  Finance: "/finance",
  Employee: "/pegawai",
};

const demoAccounts = [
  {
    role: "Pegawai",
    email: "andi@tirta.id",
    password: "andi123",
    icon: <UserCheck className="w-4 h-4" />,
    desc: "Absensi & gaji",
    color: "border-amber-300 bg-amber-50 hover:bg-amber-100 hover:border-amber-400 text-amber-800",
  },
  {
    role: "HRD",
    email: "hrd@tirta.id",
    password: "hrd123",
    icon: <Users className="w-4 h-4" />,
    desc: "Kelola karyawan",
    color: "border-blue-300 bg-blue-50 hover:bg-blue-100 hover:border-blue-400 text-blue-800",
  },
  {
    role: "Keuangan",
    email: "finance@tirta.id",
    password: "finance123",
    icon: <Briefcase className="w-4 h-4" />,
    desc: "Penggajian & laporan",
    color: "border-emerald-300 bg-emerald-50 hover:bg-emerald-100 hover:border-emerald-400 text-emerald-800",
  },
  {
    role: "Admin",
    email: "admin@tirta.id",
    password: "admin123",
    icon: <ShieldCheck className="w-4 h-4" />,
    desc: "Kontrol penuh",
    color: "border-purple-300 bg-purple-50 hover:bg-purple-100 hover:border-purple-400 text-purple-800",
  },
];

export default function LoginPage() {
  const { login, user, isLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!isLoading && user) {
      const redirect = roleDashboard[user.role] || "/pegawai";
      window.location.href = redirect;
    }
  }, [isLoading, user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setError("");
    setLoading(true);
    try {
      const loggedInUser = await login(email, password);
      if (loggedInUser) {
        const redirect = roleDashboard[loggedInUser.role] || "/pegawai";
        window.location.href = redirect;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(account: typeof demoAccounts[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setError("");
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-[3px] border-slate-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 text-sm font-medium">Memuat...</p>
        </div>
      </div>
    );
  }

  if (user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-[3px] border-slate-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 text-sm font-medium">Mengalihkan...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex">
      {/* Background split */}
      <div className="fixed inset-0 flex">
        {/* Left half */}
        <div className="hidden md:block w-1/2 bg-gradient-to-br from-slate-800 via-slate-900 to-teal-950 relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.06]">
            <div className="absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full bg-teal-400 blur-3xl" />
            <div className="absolute -bottom-32 -left-20 w-[400px] h-[400px] rounded-full bg-cyan-400 blur-3xl" />
          </div>
          {/* Grid pattern */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:40px_40px]" />

          <div className="relative flex flex-col justify-between p-12 xl:p-16 h-full">
            <div>
              <img src="/logo.png" alt="SmartHR" className="h-12 object-contain mb-8" />
              <h1 className="text-4xl xl:text-5xl font-bold text-white tracking-tight leading-tight">
                SmartHR
              </h1>
              <p className="mt-3 text-lg text-slate-400 leading-relaxed max-w-sm">
                Sistem manajemen SDM modern absensi, penggajian, dan AI asisten dalam satu platform.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3 text-sm text-slate-500">
                <div className="w-7 h-7 rounded-lg bg-teal-500/10 flex items-center justify-center">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
                </div>
                <span>Akses berbasis peran (RBAC)</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-slate-500">
                <div className="w-7 h-7 rounded-lg bg-teal-500/10 flex items-center justify-center">
                  <svg className="w-3.5 h-3.5 text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" />
                  </svg>
                </div>
                <span>AI berbasis SOP perusahaan</span>
              </div>
            </div>

            <p className="text-xs text-slate-600">
              &copy; {new Date().getFullYear()} Tirta — SmartHR Platform
            </p>
          </div>
        </div>

        {/* Right half */}
        <div className="w-full md:w-1/2 bg-gradient-to-br from-slate-50 to-white" />
      </div>

      {/* Floating card — centered above the split */}
      <div className="relative z-10 w-full min-h-screen flex items-center justify-center p-4 sm:p-6">
        <Card className="w-full max-w-md shadow-2xl shadow-slate-900/10 border-slate-200/80 bg-white/95 backdrop-blur-sm">
          {/* Mobile branding */}
          <div className="md:hidden absolute -top-14 left-1/2 -translate-x-1/2 text-center">
            <img src="/logo.png" alt="SmartHR" className="h-8 object-contain mx-auto mb-1" />
          </div>

          <CardHeader className="space-y-1 pb-4 text-center md:text-left">
            <CardTitle className="text-2xl font-semibold tracking-tight">Masuk</CardTitle>
            <CardDescription className="text-slate-500">
              Masukkan email dan password Anda
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="bg-red-50 text-red-700 text-sm rounded-xl px-4 py-3 border border-red-200 flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-red-500 text-xs font-bold">!</span>
                  </div>
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-sm font-medium text-slate-700">
                  Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="nama@perusahaan.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                    className="pl-10 h-11 rounded-xl border-slate-300 focus-visible:ring-slate-400"
                    autoFocus
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-sm font-medium text-slate-700">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Masukkan password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                    className="pl-10 pr-10 h-11 rounded-xl border-slate-300 focus-visible:ring-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-slate-800 to-slate-700 hover:from-slate-700 hover:to-slate-600 text-white font-medium shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-60 mt-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Memproses...
                  </>
                ) : (
                  "Masuk ke dashboard"
                )}
              </Button>
            </form>

            <div className="mt-5">
              <div className="flex items-center gap-3 mb-3">
                <Separator className="flex-1" />
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Akun Demo
                </span>
                <Separator className="flex-1" />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {demoAccounts.map((account) => (
                  <button
                    key={account.role}
                    type="button"
                    onClick={() => fillDemo(account)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all duration-150 ${account.color}`}
                  >
                    {account.icon}
                    <div className="text-left leading-tight">
                      <div className="text-[11px] font-semibold">{account.role}</div>
                      <div className="text-[10px] opacity-60">{account.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}