"use client";
import { useState } from "react";
import BudgetList from "@/components/budget-list";

const PERIODS = [
  { label: "Periode 1 (Mei–Okt 2026)", months: ["2026-05","2026-06","2026-07","2026-08","2026-09","2026-10"] },
  { label: "Periode 2 (Nov 2026–Apr 2027)", months: ["2026-11","2026-12","2027-01","2027-02","2027-03","2027-04"] },
];

export default function Page() {
  const [periodIdx, setPeriodIdx] = useState(0);
  return <BudgetList period={PERIODS[periodIdx]} periodIdx={periodIdx} onPeriodChange={setPeriodIdx} periods={PERIODS} />;
}
