"use client";

import { useState } from "react";
import PayrollTable from "@/components/payroll-table";
import { Toaster } from "@/components/ui/toast";

export default function AdminPenggajianPage() {
  const [periodFilter, setPeriodFilter] = useState(new Date().toISOString().slice(0, 7));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Penggajian</h1>
        <p className="text-sm text-slate-500 mt-1">Kelola dan bayar gaji karyawan</p>
      </div>
      <PayrollTable periodFilter={periodFilter} onPeriodChange={setPeriodFilter} />
      <Toaster />
    </div>
  );
}
