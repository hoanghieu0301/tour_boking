"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { AdminHeader } from "@/components/admin-header";
import type { AdminUser, UserRole, UserStatus } from "@/lib/api-types";
import {
  createAdminUser,
  deleteUser,
  fetchUsers,
  unwrapUserList,
  updateUser,
} from "@/lib/admin-api";
import { AdminPagination } from "@/components/admin-pagination";
import { errorMessage } from "@/lib/format";

function nameOf(u: AdminUser) {
  const first = u.firstName?.trim() ?? "";
  const last = u.lastName?.trim() ?? "";
  const full = `${first} ${last}`.trim();
  return full || u.email;
}

function statusBadge(status: UserStatus) {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "INACTIVE":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "BANNED":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

function roleBadge(role: UserRole) {
  if (role === "ADMIN") return "bg-sky-50 text-sky-700 border-sky-200";
  if (role === "STAFF") return "bg-amber-50 text-amber-800 border-amber-200";
  return "bg-violet-50 text-violet-700 border-violet-200";
}

function roleLabel(role: UserRole) {
  if (role === "ADMIN") return "ADMIN (Quản trị)";
  if (role === "STAFF") return "STAFF (Nhân viên)";
  return "USER (Khách hàng)";
}

type Props = {
  mode: "users" | "staff";
};

export function UserManagementView({ mode }: Props) {
  const isStaffMode = mode === "staff";
  const pageTitle = isStaffMode ? "Quản lý nhân viên" : "Quản lý người dùng";
  const pageSub = isStaffMode
    ? "Quản lý tài khoản Nhân viên (STAFF) và Quản trị viên (ADMIN)"
    : "Quản lý tài khoản khách hàng (USER)";

  const [rows, setRows] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Popup Thêm mới
  const [createOpen, setCreateOpen] = useState(false);
  const [createErr, setCreateErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>(
    isStaffMode ? "STAFF" : "USER",
  );

  // Popup Sửa
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("USER");
  const [editStatus, setEditStatus] = useState<UserStatus>("ACTIVE");
  const [editErr, setEditErr] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(async () => {
    setErr(null);
    setLoading(true);
    const res = await fetchUsers({
      page: String(page),
      pageSize: String(pageSize),
      ...(isStaffMode ? { roles: "ADMIN,STAFF" } : { role: "USER" }),
      ...(search.trim() ? { search: search.trim() } : {}),
    });
    if (res.ok) {
      const { items, total: t } = unwrapUserList(res.data);
      setRows(items);
      setTotal(t);
    } else setErr(errorMessage(res.body, res.status));
    setLoading(false);
  }, [page, pageSize, isStaffMode, search]);

  useEffect(() => {
    void load();
  }, [load]);

  function openCreatePopup() {
    setCreateErr(null);
    setNewEmail("");
    setNewFirstName("");
    setNewLastName("");
    setNewPhone("");
    setNewPassword("");
    setNewRole(isStaffMode ? "STAFF" : "USER");
    setCreateOpen(true);
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreateErr(null);
    const email = newEmail.trim().toLowerCase();
    const firstName = newFirstName.trim();
    const lastName = newLastName.trim();
    const password = newPassword.trim();
    const rawPhone = newPhone.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setCreateErr("Email không hợp lệ.");
      return;
    }
    if (!firstName || !lastName) {
      setCreateErr("Vui lòng nhập đầy đủ họ và tên.");
      return;
    }
    if (rawPhone) {
      const p = rawPhone.replace(/[\s.-]/g, "").replace(/^\+84/, "0");
      if (!/^0[0-9]{9,10}$/.test(p)) {
        setCreateErr("Số điện thoại Việt Nam không hợp lệ.");
        return;
      }
    }
    if (password.length < 8) {
      setCreateErr("Mật khẩu phải có ít nhất 8 ký tự.");
      return;
    }

    setCreating(true);
    const res = await createAdminUser({
      email,
      firstName,
      lastName,
      phone: rawPhone || undefined,
      password,
      role: newRole,
    });
    setCreating(false);

    if (!res.ok) {
      setCreateErr(errorMessage(res.body, res.status));
      return;
    }

    setCreateOpen(false);
    setSuccessMsg(`Đã tạo tài khoản ${email} (${newRole}) thành công.`);
    setTimeout(() => setSuccessMsg(null), 4000);
    await load();
  }

  function openEditPopup(u: AdminUser) {
    setEditUser(u);
    setEditFirstName(u.firstName ?? "");
    setEditLastName(u.lastName ?? "");
    setEditRole(u.role);
    setEditStatus(u.status);
    setEditErr(null);
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editUser) return;
    setEditErr(null);
    if (!editFirstName.trim() || !editLastName.trim()) {
      setEditErr("Vui lòng nhập đầy đủ họ và tên.");
      return;
    }

    setSavingEdit(true);
    const res = await updateUser(editUser.id, {
      firstName: editFirstName.trim(),
      lastName: editLastName.trim(),
      role: editRole,
      status: editStatus,
    });
    setSavingEdit(false);

    if (!res.ok) {
      setEditErr(errorMessage(res.body, res.status));
      return;
    }

    setEditUser(null);
    setSuccessMsg(`Đã cập nhật tài khoản ${editUser.email}.`);
    setTimeout(() => setSuccessMsg(null), 4000);
    await load();
  }

  async function handleDelete(id: number, email: string) {
    if (
      !window.confirm(
        `Chuyển tài khoản "${email}" sang trạng thái INACTIVE?`,
      )
    ) {
      return;
    }
    setDeletingId(id);
    setErr(null);
    const res = await deleteUser(id);
    setDeletingId(null);
    if (!res.ok) {
      setErr(errorMessage(res.body, res.status));
      return;
    }
    await load();
  }

  return (
    <>
      <AdminHeader title={pageTitle} subtitle={pageSub} />
      <main className="flex-1 space-y-4 overflow-auto p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setSearch(searchInput);
            }}
            className="flex flex-1 items-center gap-2 max-w-md"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm email, họ tên, SĐT…"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-10 rounded-lg bg-slate-800 px-4 text-sm font-medium text-white hover:bg-slate-700"
            >
              Tìm
            </button>
          </form>

          <button
            type="button"
            onClick={openCreatePopup}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-4 text-sm font-semibold text-white shadow-sm hover:from-sky-500 hover:to-indigo-500"
          >
            <Plus className="h-4 w-4" />
            {isStaffMode ? "Thêm nhân viên" : "Thêm người dùng"}
          </button>
        </div>

        {err ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {err}
          </div>
        ) : null}
        {successMsg ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {successMsg}
          </div>
        ) : null}

        {loading ? (
          <p className="py-12 text-center text-slate-500">Đang tải…</p>
        ) : rows.length === 0 ? (
          <p className="py-12 text-center text-slate-500">
            {isStaffMode
              ? "Chưa có nhân viên nào."
              : "Chưa có người dùng nào."}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Họ tên</th>
                  <th className="px-4 py-3 font-medium">Vai trò (Role)</th>
                  <th className="px-4 py-3 font-medium">Trạng thái</th>
                  <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b border-slate-100 last:border-0 hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {u.email}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {nameOf(u)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${roleBadge(u.role)}`}
                      >
                        {roleLabel(u.role)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadge(u.status)}`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEditPopup(u)}
                          className="inline-flex rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-sky-600"
                          aria-label="Sửa"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === u.id}
                          onClick={() => void handleDelete(u.id, u.email)}
                          className="inline-flex rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-red-600 disabled:opacity-50"
                          aria-label="Xóa"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <AdminPagination
              page={page}
              pageSize={pageSize}
              total={total}
              itemsLabel={isStaffMode ? "nhân viên" : "người dùng"}
              onPageChange={setPage}
              onPageSizeChange={(n) => {
                setPageSize(n);
                setPage(1);
              }}
            />
          </div>
        )}
      </main>

      {/* Popup Thêm mới */}
      {createOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onMouseDown={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                {isStaffMode ? "Thêm nhân viên mới" : "Thêm người dùng mới"}
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {createErr ? (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                  {createErr}
                </p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Họ *
                  </label>
                  <input
                    required
                    value={newFirstName}
                    onChange={(e) => setNewFirstName(e.target.value)}
                    placeholder="Nguyễn"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Tên *
                  </label>
                  <input
                    required
                    value={newLastName}
                    onChange={(e) => setNewLastName(e.target.value)}
                    placeholder="Văn A"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="nhanvien@tourdulich.io.vn"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="0901234567"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Vai trò (Role) *
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    {isStaffMode ? (
                      <>
                        <option value="STAFF">STAFF (Nhân viên)</option>
                        <option value="ADMIN">ADMIN (Quản trị viên)</option>
                      </>
                    ) : (
                      <>
                        <option value="USER">USER (Khách hàng)</option>
                        <option value="STAFF">STAFF (Nhân viên)</option>
                      </>
                    )}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Mật khẩu (tối thiểu 8 ký tự) *
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                >
                  {creating ? "Đang tạo…" : "Tạo tài khoản"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Popup Sửa tài khoản */}
      {editUser ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onMouseDown={() => setEditUser(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Cập nhật tài khoản
              </h2>
              <button
                type="button"
                onClick={() => setEditUser(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              {editErr ? (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                  {editErr}
                </p>
              ) : null}
              <p className="text-xs text-slate-500">
                Email: <strong className="text-slate-800">{editUser.email}</strong>
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Họ *
                  </label>
                  <input
                    required
                    value={editFirstName}
                    onChange={(e) => setEditFirstName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Tên *
                  </label>
                  <input
                    required
                    value={editLastName}
                    onChange={(e) => setEditLastName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Vai trò (Role)
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="USER">USER (Khách hàng)</option>
                    <option value="STAFF">STAFF (Nhân viên)</option>
                    <option value="ADMIN">ADMIN (Quản trị viên)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Trạng thái
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as UserStatus)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                    <option value="BANNED">BANNED</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditUser(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                >
                  {savingEdit ? "Đang lưu…" : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
