"use client";

import dynamic from "next/dynamic";

const DashboardLayout = dynamic(() => import("@/components/sidebar"), { ssr: false });

export default function EmployeeLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>;
}