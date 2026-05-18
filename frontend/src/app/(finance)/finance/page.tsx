"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, TrendingUp, TrendingDown, Wallet } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }
async function api<T>(ep: string): Promise<T> {
  const r = await fetch(`${API_URL}${ep}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!r.ok) throw new Error("Gagal");
  return r.json();
}

function formatRp(n: number): string {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n);
}

export default function FinanceDashboard() {
  const { user } = useAuth();
  const name = user?.email?.split("@")[0] || "Finance";
  const [summary, setSummary] = useState({ total_payroll: 0, total_income: 0, total_expense: 0, balance: 0, payroll_count: 0, transaction_count: 0 });
  const [sessions, setSessions] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const month = new Date().toISOString().slice(0, 7);
        const [sum, sess] = await Promise.all([
          api<{ total_payroll: number; total_income: number; total_expense: number; balance: number; payroll_count: number; transaction_count: number }>(`/api/finance/summary?month=${month}`).catch(() => null),
          api<unknown[]>("/api/chat/sessions").catch(() => []),
        ]);
        if (sum) setSummary(sum);
        setSessions(Array.isArray(sess) ? sess.length : 0);
      } catch {} finally { setLoading(false); }
    })();
  }, []);

  const cards = [
    { label: "Total Penggajian", value: formatRp(summary.total_payroll), sub: `${summary.payroll_count} karyawan`, icon: DollarSign },
    { label: "Pemasukan", value: formatRp(summary.total_income), sub: `${summary.transaction_count} transaksi`, icon: TrendingUp },
    { label: "Pengeluaran", value: formatRp(summary.total_expense), sub: "Bulan ini", icon: TrendingDown },
    { label: "Saldo", value: formatRp(summary.balance), sub: `Sesi chat: ${sessions}`, icon: Wallet },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Selamat datang, <span className="text-teal-600">{name}</span>
        </h1>
        <p className="text-sm text-slate-500 mt-1">Panel Keuangan — Penggajian dan laporan</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c, i) => (
          <Card key={i} className="shadow-sm border-slate-200 hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{c.label}</CardTitle>
              <c.icon className="w-4 h-4 text-black" />
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2"><div className="h-6 w-28 bg-slate-100 rounded animate-pulse"/><div className="h-3 w-16 bg-slate-100 rounded animate-pulse"/></div>
              ) : (
                <>
                  <div className="text-xl font-bold text-slate-900">{c.value}</div>
                  <p className="text-xs text-slate-400 mt-0.5">{c.sub}</p>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}