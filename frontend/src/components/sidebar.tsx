"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LayoutDashboard,
  Clock,
  DollarSign,
  MessageSquare,
  Users,
  Settings,
  AlertCircle,
  LogOut,
  Menu,
  ChevronLeft,
  Briefcase,
  FileText,
  BarChart3,
  Bell,
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const navByRole: Record<string, NavItem[]> = {
  Employee: [
    { label: "Dashboard", href: "/pegawai", icon: <LayoutDashboard className="w-5 h-5" /> },
    { label: "Absensi", href: "/pegawai/absensi", icon: <Clock className="w-5 h-5" /> },
    { label: "Pengajuan", href: "/pegawai/pengajuan", icon: <FileText className="w-5 h-5" /> },
    { label: "Kinerja", href: "/pegawai/kinerja", icon: <BarChart3 className="w-5 h-5" /> },
    { label: "Gaji", href: "/pegawai/gaji", icon: <DollarSign className="w-5 h-5" /> },
    { label: "Chat AI", href: "/pegawai/chat", icon: <MessageSquare className="w-5 h-5" /> },
    { label: "Profil", href: "/pegawai/profil", icon: <Users className="w-5 h-5" /> },
  ],
  HRD: [
    { label: "Dashboard", href: "/hrd", icon: <LayoutDashboard className="w-5 h-5" /> },
    { label: "Karyawan", href: "/hrd/karyawan", icon: <Users className="w-5 h-5" /> },
    { label: "Absensi", href: "/hrd/absensi", icon: <Clock className="w-5 h-5" /> },
    { label: "Pengajuan", href: "/hrd/pengajuan", icon: <FileText className="w-5 h-5" /> },
    { label: "Rekrutmen", href: "/hrd/rekrutmen", icon: <Briefcase className="w-5 h-5" /> },
    { label: "Pelatihan", href: "/hrd/pelatihan", icon: <FileText className="w-5 h-5" /> },
    { label: "Penilaian", href: "/hrd/penilaian", icon: <BarChart3 className="w-5 h-5" /> },
    { label: "Isu", href: "/hrd/isu", icon: <AlertCircle className="w-5 h-5" /> },
    { label: "SOP", href: "/hrd/sop", icon: <FileText className="w-5 h-5" /> },
    { label: "Gaji Saya", href: "/pegawai/gaji", icon: <DollarSign className="w-5 h-5" /> },
    { label: "Chat AI", href: "/hrd/chat", icon: <MessageSquare className="w-5 h-5" /> },
  ],
  Finance: [
    { label: "Dashboard", href: "/finance", icon: <LayoutDashboard className="w-5 h-5" /> },
    { label: "Penggajian", href: "/finance/penggajian", icon: <DollarSign className="w-5 h-5" /> },
    { label: "Promosi", href: "/finance/promosi", icon: <BarChart3 className="w-5 h-5" /> },
    { label: "Reimburse & Dana", href: "/finance/reimburse", icon: <FileText className="w-5 h-5" /> },
    { label: "Vendor", href: "/finance/vendor", icon: <Users className="w-5 h-5" /> },
    { label: "Pajak", href: "/finance/pajak", icon: <AlertCircle className="w-5 h-5" /> },
    { label: "Anggaran", href: "/finance/anggaran", icon: <BarChart3 className="w-5 h-5" /> },
    { label: "Keuangan", href: "/finance/keuangan", icon: <BarChart3 className="w-5 h-5" /> },
    { label: "Gaji Saya", href: "/pegawai/gaji", icon: <DollarSign className="w-5 h-5" /> },
    { label: "Chat AI", href: "/finance/chat", icon: <MessageSquare className="w-5 h-5" /> },
  ],
  Admin: [
    { label: "Dashboard", href: "/admin", icon: <LayoutDashboard className="w-5 h-5" /> },
    { label: "Karyawan", href: "/admin/karyawan", icon: <Users className="w-5 h-5" /> },
    { label: "Absensi", href: "/admin/absensi", icon: <Clock className="w-5 h-5" /> },
    { label: "Penggajian", href: "/admin/penggajian", icon: <DollarSign className="w-5 h-5" /> },
    { label: "Keuangan", href: "/admin/keuangan", icon: <Briefcase className="w-5 h-5" /> },
    { label: "Gaji Saya", href: "/pegawai/gaji", icon: <DollarSign className="w-5 h-5" /> },
    { label: "Chat AI", href: "/admin/chat", icon: <MessageSquare className="w-5 h-5" /> },
    { label: "Pengaturan", href: "/admin/pengaturan", icon: <Settings className="w-5 h-5" /> },
  ],
};

const roleBadgeColor: Record<string, string> = {
  Admin: "bg-red-100 text-red-700",
  HRD: "bg-blue-100 text-blue-700",
  Finance: "bg-emerald-100 text-emerald-700",
  Employee: "bg-amber-100 text-amber-700",
};

function SidebarContent({
  collapsed,
  navItems,
  role,
  userName,
  userEmail,
  onNavigate,
  onLogout,
}: {
  collapsed: boolean;
  navItems: NavItem[];
  role: string;
  userName: string;
  userEmail: string;
  onNavigate?: () => void;
  onLogout?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();

  function handleNav(href: string) {
    router.push(href);
    onNavigate?.();
  }

  function handleLogout() {
    onNavigate?.();
    onLogout?.();
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-4 py-5">
        <div className="flex-shrink-0 w-10 h-10 bg-white/10 overflow-hidden flex items-center justify-center">
          <img src="/logo.png" alt="Logo" className="w-8 h-8 object-contain" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <h1 className="font-bold text-slate-100 text-lg leading-tight">SmartHR</h1>
            <p className="text-xs text-slate-400">Tirta</p>
          </div>
        )}
      </div>

      <Separator className="bg-slate-600/30" />

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const baseRoute = navItems[0]?.href || "";
          const isActive = item.href === baseRoute
            ? pathname === item.href
            : pathname.startsWith(item.href);
          return (
            <button
              key={item.href}
              onClick={() => handleNav(item.href)}
              title={collapsed ? item.label : undefined}
              className={cn(
                "w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150",
                isActive
                  ? "bg-teal-500/90 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-600/40 hover:text-slate-100"
              )}
            >
              {item.icon}
              {!collapsed && <span>{item.label}</span>}
            </button>
          );
        })}
      </nav>

      <Separator className="bg-slate-600/30" />

      <div className="px-3 py-3">
        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn(
              "w-full flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-slate-600/40 transition-colors cursor-pointer",
              collapsed && "justify-center"
            )}
          >
            <Avatar className="w-8 h-8">
              <AvatarFallback className="bg-teal-500 text-white text-xs font-semibold">
                {userName?.charAt(0)?.toUpperCase() || "U"}
              </AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="flex-1 text-left overflow-hidden">
                <p className="text-sm font-medium text-slate-200 truncate">{userName}</p>
                <p className="text-xs text-slate-400 truncate">{userEmail}</p>
              </div>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="px-2 py-1.5">
              <p className="font-medium">{userName}</p>
              <p className="text-xs text-muted-foreground">{userEmail}</p>
              <span className={cn("inline-block mt-1 text-xs px-2 py-0.5 rounded-full font-medium", roleBadgeColor[role] || "bg-gray-100 text-gray-700")}>
                {role}
              </span>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive focus:text-destructive cursor-pointer" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-2" />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, isLoading } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadNotif, setUnreadNotif] = useState(0);
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      window.location.href = "/login";
    }
  }, [isLoading, user]);

  useEffect(() => {
    if (!user) return;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
    const token = localStorage.getItem("access_token");
    if (!token) return;
    const fetchUnread = () => {
      fetch(`${apiUrl}/api/notifications/unread-count`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(r => r.json())
        .then(d => setUnreadNotif(d.count || 0))
        .catch(() => {});
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, [user]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm">Memuat...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const role = user.role || "Employee";
  const userName = user.email?.split("@")[0] || "User";
  const userEmail = user.email || "";
  const navItems = navByRole[role] || navByRole.Employee;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Floating sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col fixed top-3 bottom-3 left-3 z-30 bg-gradient-to-b from-slate-700 to-slate-800 rounded-2xl shadow-2xl shadow-slate-900/10 transition-all duration-300",
          collapsed ? "w-[68px]" : "w-60"
        )}
      >
        <div className="flex-1 overflow-hidden rounded-2xl">
          <SidebarContent collapsed={collapsed} navItems={navItems} role={role} userName={userName} userEmail={userEmail} onLogout={logout} />
        </div>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-2.5 top-8 w-5 h-5 bg-slate-600 ring-1 ring-slate-500/50 rounded-full flex items-center justify-center hover:bg-slate-500 transition-colors"
        >
          <ChevronLeft className={cn("w-3 h-3 text-slate-300 transition-transform", collapsed && "rotate-180")} />
        </button>
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0 bg-slate-800 border-slate-700/50">
          <SheetTitle className="sr-only">Menu Navigasi</SheetTitle>
          <SidebarContent collapsed={false} navItems={navItems} role={role} userName={userName} userEmail={userEmail} onNavigate={() => setMobileOpen(false)} onLogout={logout} />
        </SheetContent>
      </Sheet>

      {/* Main content */}
      <div
        className={cn(
          "transition-all duration-300",
          collapsed ? "lg:ml-[86px]" : "lg:ml-[258px]"
        )}
      >
        {/* Mobile header */}
        <header className="lg:hidden sticky top-0 z-20 bg-white/80 backdrop-blur-md border-b border-slate-200 px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)}>
            <Menu className="w-5 h-5" />
          </Button>
          <img src="/logo.png" alt="SmartHR" className="h-6 object-contain" />
          <span className={cn("ml-auto text-xs px-2 py-0.5 rounded-full font-medium", roleBadgeColor[role])}>
            {role}
          </span>
          <button onClick={() => router.push("/pegawai/pengajuan")} className="relative p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
            <Bell className="w-5 h-5" />
            {unreadNotif > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                {unreadNotif > 9 ? "9+" : unreadNotif}
              </span>
            )}
          </button>
        </header>

        <main className="p-4 md:p-6 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}