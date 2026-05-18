"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import ReimbursementList from "@/components/reimbursement-list";
import PurchaseList from "@/components/purchase-list";

const TABS = [
  { key: "reimburse", label: "Reimbursement" },
  { key: "dana", label: "Dana Operasional" },
];

export default function Page() {
  const [tab, setTab] = useState("reimburse");

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Reimburse & Dana</h1>
        <p className="text-sm text-slate-500 mt-1">Kelola klaim reimbursement dan pengajuan dana operasional</p>
      </div>

      <div className="flex gap-1 border-b border-slate-200">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
              tab === t.key
                ? "border-slate-800 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-700"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "reimburse" ? <ReimbursementList /> : <PurchaseList />}
    </div>
  );
}
