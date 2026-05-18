"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, DollarSign, Wallet } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
function getToken() { return typeof window !== "undefined" ? localStorage.getItem("access_token") : null; }
function formatRp(n: number): string { return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",minimumFractionDigits:0}).format(n); }

export default function AdminKeuanganPage() {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({ total_income:0, total_expense:0, total_payroll:0, balance:0, transaction_count:0, payroll_count:0 });

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const month = new Date().toISOString().slice(0,7);
        const res = await fetch(`${API_URL}/api/finance/summary?month=${month}`, {
          headers: { Authorization: `Bearer ${getToken()}` }
        });
        if (res.ok) {
          const data = await res.json();
          setSummary(data);
        }
      } catch {} finally { setLoading(false); }
    })();
  }, []);

  const cards = [
    { label: "Pemasukan", value: formatRp(summary.total_income), sub: `${summary.transaction_count} transaksi`, icon: TrendingUp, color: "text-slate-900" },
    { label: "Pengeluaran", value: formatRp(summary.total_expense), sub: "Bulan ini", icon: TrendingDown, color: "text-slate-900" },
    { label: "Penggajian", value: formatRp(summary.total_payroll), sub: `${summary.payroll_count} karyawan`, icon: DollarSign, color: "text-slate-900" },
    { label: "Saldo", value: formatRp(summary.balance), sub: summary.balance>=0 ? "Surplus" : "Defisit", icon: Wallet, color: "text-slate-900" },
  ];

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Keuangan</h1><p className="text-sm text-slate-500 mt-1">Ringkasan keuangan perusahaan</p></div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c,i)=>(
          <Card key={i} className="shadow-sm border-slate-200">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{c.label}</CardTitle>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${c.color}`}><c.icon className="w-4 h-4"/></div>
            </CardHeader>
            <CardContent>
              {loading ? <div className="space-y-2"><div className="h-6 w-24 bg-slate-100 rounded animate-pulse"/></div> :
              <><div className="text-xl font-bold text-slate-900">{c.value}</div><p className="text-xs text-slate-400 mt-0.5">{c.sub}</p></>}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
