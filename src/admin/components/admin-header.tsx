"use client";

import { Bell, CheckCheck, ChevronDown, LogOut, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  FormEvent,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { apiGet, apiPatch } from "@/lib/admin-api";
import { clearAuth } from "@/lib/client-auth";
import { ThemeToggle } from "@/components/theme-toggle";

type Props = { title: string; subtitle?: string };

function QuickSearchForm() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [q, setQ] = useState("");

  useEffect(() => {
    setQ(searchParams.get("q") ?? "");
  }, [searchParams]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (pathname.startsWith("/tours")) {
      const p = new URLSearchParams(searchParams.toString());
      if (term) p.set("q", term);
      else p.delete("q");
      p.delete("page");
      const s = p.toString();
      router.push(s ? `/tours?${s}` : "/tours");
      return;
    }
    if (term) {
      router.push(`/tours?q=${encodeURIComponent(term)}`);
    } else {
      router.push("/tours");
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="relative hidden min-w-0 sm:block"
      role="search"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        name="q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Tìm tour theo tên…"
        autoComplete="off"
        className="h-10 w-48 rounded-xl border border-slate-200/90 bg-slate-50/90 pl-9 pr-3 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 transition focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 lg:w-64"
        aria-label="Tìm nhanh tour"
      />
    </form>
  );
}

function AccountMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 rounded-full p-0.5 ring-2 ring-white transition hover:ring-sky-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Tài khoản admin"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-xs font-semibold text-white shadow-md">
          AD
        </span>
        <ChevronDown
          className={`hidden h-4 w-4 text-slate-500 transition sm:block ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 min-w-[12rem] rounded-xl border border-slate-200/90 bg-white py-1 shadow-lg ring-1 ring-slate-900/5"
        >
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-slate-700 transition hover:bg-slate-50"
            onClick={() => {
              setOpen(false);
              clearAuth();
              window.location.href = "/login";
            }}
          >
            <LogOut className="h-4 w-4 shrink-0 text-slate-500" />
            Đăng xuất
          </button>
        </div>
      ) : null}
    </div>
  );
}

type AdminNotif = {
  id: number;
  title: string | null;
  content: string | null;
  isRead: boolean;
  createdAtUtc: string | null;
};

function formatNotifTime(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AdminNotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminNotif[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const loadUnread = useCallback(async () => {
    const res = await apiGet<{ count: number }>("/notifications/unread-count");
    if (res.ok && typeof res.data?.count === "number") {
      setUnread(res.data.count);
    }
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    const [listRes, countRes] = await Promise.all([
      apiGet<AdminNotif[]>("/notifications?limit=15"),
      apiGet<{ count: number }>("/notifications/unread-count"),
    ]);
    setLoading(false);
    if (listRes.ok && Array.isArray(listRes.data)) {
      setItems(listRes.data);
    }
    if (countRes.ok && typeof countRes.data?.count === "number") {
      setUnread(countRes.data.count);
    }
  }, []);

  useEffect(() => {
    void loadUnread();
    const timer = setInterval(() => void loadUnread(), 30000);
    return () => clearInterval(timer);
  }, [loadUnread]);

  useEffect(() => {
    if (!open) return;
    void loadList();
    function onDoc(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open, loadList]);

  async function markOne(id: number) {
    setItems((prev) =>
      prev.map((x) => (x.id === id ? { ...x, isRead: true } : x)),
    );
    setUnread((c) => Math.max(0, c - 1));
    await apiPatch(`/notifications/${id}/read`, {});
  }

  async function markAll() {
    setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
    setUnread(0);
    await apiPatch("/notifications/read-all", {});
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50/80 text-slate-500 shadow-sm transition hover:border-sky-200 hover:bg-sky-50/80 hover:text-sky-700 dark:border-slate-600 dark:bg-slate-800/80 dark:text-slate-400 dark:hover:border-sky-500/50"
        aria-label="Thông báo"
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Thông báo ({unread} chưa đọc)
            </p>
            {items.length > 0 && unread > 0 ? (
              <button
                type="button"
                onClick={() => void markAll()}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Đọc tất cả
              </button>
            ) : null}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {loading && items.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-400">
                Đang tải thông báo...
              </p>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-slate-400">
                Chưa có thông báo nào.
              </p>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.isRead) void markOne(n.id);
                  }}
                  className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                    !n.isRead ? "bg-sky-50/60 dark:bg-sky-950/20" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {n.title ?? "Thông báo hệ thống"}
                    </span>
                    {!n.isRead ? (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-sky-600" />
                    ) : null}
                  </div>
                  {n.content ? (
                    <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                      {n.content}
                    </p>
                  ) : null}
                  {n.createdAtUtc ? (
                    <span className="text-[11px] text-slate-400">
                      {formatNotifTime(n.createdAtUtc)}
                    </span>
                  ) : null}
                </button>
              ))
            )}
          </div>

          <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-center dark:border-slate-800 dark:bg-slate-800/40">
            <Link
              href="/bookings"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              Xem quản lý booking →
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AdminHeader({ title, subtitle }: Props) {
  return (
    <header className="sticky top-0 z-30 flex h-[4.25rem] shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-md supports-[backdrop-filter]:bg-white/75 dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">
      <div className="min-w-0">
        <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-0.5 truncate text-sm text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <Suspense
          fallback={
            <div
              className="hidden h-10 w-48 animate-pulse rounded-xl bg-slate-100 sm:block lg:w-64"
              aria-hidden
            />
          }
        >
          <QuickSearchForm />
        </Suspense>
        <ThemeToggle />
        <AdminNotificationBell />
        <AccountMenu />
      </div>
    </header>
  );
}
