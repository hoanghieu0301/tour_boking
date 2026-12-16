"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  BarChart3,
  MapPinned,
  CalendarCheck,
  CreditCard,
  Users,
  UserCog,
  Truck,
  Layers,
  Star,
  TicketPercent,
  BadgeDollarSign,
  Newspaper,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

const nav = [
  { href: "/", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/statistics", label: "Thống kê báo cáo", icon: BarChart3 },
  { href: "/tours", label: "Quản lý tour", icon: MapPinned },
  { href: "/pricing", label: "Quản lý giá vé", icon: BadgeDollarSign },
  { href: "/catalog", label: "Quản lý danh mục", icon: Layers },
  { href: "/bookings", label: "Quản lý booking", icon: CalendarCheck },
  { href: "/payments", label: "Quản lý thanh toán", icon: CreditCard },
  { href: "/reviews", label: "Quản lý đánh giá", icon: Star },
  { href: "/vouchers", label: "Mã giảm giá", icon: TicketPercent },
  { href: "/news", label: "Quản lý tin tức", icon: Newspaper },
  { href: "/users", label: "Quản lý người dùng", icon: Users },
  { href: "/staff", label: "Quản lý nhân viên", icon: UserCog },
  { href: "/suppliers", label: "Quản lý cung cấp", icon: Truck },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("admin_sidebar_collapsed") === "1") {
        setCollapsed(true);
      }
    } catch {
      // ignore
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("admin_sidebar_collapsed", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  return (
    <aside
      className={`sticky top-0 flex h-screen shrink-0 flex-col overflow-y-auto overflow-x-hidden border-r border-white/[0.06] bg-[#0b0f19] text-slate-100 shadow-[4px_0_32px_-8px_rgba(0,0,0,0.45)] transition-[width] duration-200 ${
        collapsed ? "w-[4.75rem]" : "w-[17.5rem]"
      }`}
    >
      {/* Glow trang trí — kiểu dashboard hiện đại */}
      <div
        className="pointer-events-none absolute -right-px top-0 h-72 w-72 rounded-full bg-sky-500/15 blur-[100px]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute bottom-0 left-0 h-48 w-48 rounded-full bg-indigo-600/10 blur-[80px]"
        aria-hidden
      />

      <div className={`relative border-b border-white/[0.06] pb-5 pt-6 ${collapsed ? "px-3" : "px-4"}`}>
        <div className={`flex items-center ${collapsed ? "flex-col gap-2.5" : "justify-between gap-2"}`}>
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative shrink-0">
              <div className="absolute -inset-0.5 rounded-2xl bg-gradient-to-br from-sky-400/40 to-indigo-600/40 blur-sm" />
              <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg ring-1 ring-white/20">
                <MapPinned className="h-5 w-5" strokeWidth={2} />
              </div>
            </div>
            {!collapsed ? (
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[15px] font-semibold tracking-tight text-white">
                    Tour Admin
                  </p>
                  <span className="shrink-0 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-emerald-300/90">
                    Admin
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                  Quản trị tour &amp; booking
                </p>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
            aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-300 transition hover:bg-white/[0.12] hover:text-white"
          >
            {collapsed ? (
              <ChevronsRight className="h-4 w-4" />
            ) : (
              <ChevronsLeft className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      <nav className={`relative flex flex-1 flex-col gap-1 py-4 ${collapsed ? "px-2" : "px-3"}`}>
        {!collapsed ? (
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            Menu
          </p>
        ) : null}
        {nav.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              className={`group relative flex items-center rounded-xl py-2 text-[13px] font-medium transition-all duration-200 ${
                collapsed ? "justify-center px-2" : "gap-3 pl-3 pr-3"
              } ${
                active
                  ? "bg-white/[0.08] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] ring-1 ring-white/[0.08]"
                  : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
              }`}
            >
              {active ? (
                <span
                  className="absolute left-0 top-1/2 h-8 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-sky-400 to-indigo-500 shadow-[0_0_12px_rgba(56,189,248,0.5)]"
                  aria-hidden
                />
              ) : null}
              <span
                className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  active
                    ? "bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/25"
                    : "bg-white/[0.04] text-slate-500 group-hover:bg-white/[0.07] group-hover:text-slate-300"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
              </span>
              {!collapsed ? (
                <span className="relative min-w-0 flex-1 truncate">{label}</span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
