"use client";

import dynamic from "next/dynamic";
import { Toaster } from "@/components/ui/toast";

const DashboardLayout = dynamic(() => import("@/components/sidebar"), { ssr: false });

export default function FinanceLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout>{children}<Toaster /></DashboardLayout>;
}