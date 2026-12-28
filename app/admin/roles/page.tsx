// File Path: app/admin/roles/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import { adminConfirm } from "@/lib/adminDialog";
import { soundEngine } from "@/lib/soundEngine";
import { supabase } from "@/lib/supabase";
import { canRoleWriteModule } from "@/lib/roleWriteFirewall";
import TelegramNotificationsManager from "@/components/admin/TelegramNotificationsManager";

interface AdminUserItem {
  id: string;
  username: string;
  full_name: string;
  role: string;
  ui_theme?: "dark" | "light";
  permissions: string[];
  created_at?: string;
}

const ALL_PERMISSIONS = [
  { id: "dashboard", label: "📊 داشبورد و آمار زنده" },
  { id: "orders", label: "📦 مدیریت سفارشات و بارنامه" },
  { id: "products", label: "🛍️ کاتالوگ محصولات و قیمت‌ها" },
  { id: "inventory", label: "🏭 انبارداری و موجودی" },
  { id: "financial", label: "💳 امور مالی و حسابداری" },
  { id: "reports", label: "📈 گزارش‌های مالی و گردش ماهانه" },
  { id: "customers", label: "👥 مشتریان (CRM) و پیامک" },
  { id: "coupons", label: "🏷️ کدهای تخفیف و کمپین‌ها" },
  { id: "appearance", label: "🎨 استودیوی ظاهر، هدر و فوتر" },
  { id: "pages", label: "⚡ صفحه‌ساز ماژولار" },
  { id: "menu", label: "🧭 منوهای درختی و دسته‌بندی‌ها" },
  { id: "styles", label: "✨ هویت بصری، فونت‌ها و CSS" },
  { id: "banners", label: "🖼️ مدیریت بنرها و اسلایدر" },
  { id: "blog", label: "📚 مجله و مقالات سئو" },
  { id: "news", label: "📡 رادار اخبار تکنولوژی" },
  { id: "seo", label: "🚀 دستیار تخصصی سئو" },
  { id: "ai", label: "🤖 سوئیت هوش مصنوعی و کوپایلوت" },
  { id: "messages", label: "📩 تیکت‌ها و پیام‌های کاربران" },
  { id: "reviews", label: "⭐ دیدگاه‌ها و نظرات" },
  { id: "settings", label: "⚙️ تنظیمات کلان و حالت تعمیرات" },
  { id: "backup", label: "💾 بکاپ روزانه و بازگردانی دیتابیس" },
  { id: "audit_logs", label: "🛡️ لاگ‌های امنیتی" },
];

const ROLE_LABELS_FA: Record<string, string> = {
  superadmin: "👑 مدیر ارشد کل سیستم",
  content_seo_manager: "🚀 کارشناس محتوا و سئو",
  order_manager: "💳 پشتیبان سفارشات و مالی",
  product_manager: "📦 مدیر کاتالوگ و انبار",
  viewer_reporter: "👁️ بیننده و گزارش‌دهنده",
};

export default function AdminRolesPage() {
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState("product_manager");
  const [uiTheme, setUiTheme] = useState<"dark" | "light">("dark");
  const [selectedPerms, setSelectedPerms] = useState<string[]>([
    "dashboard",
    "products",
    "inventory",
    "orders",
  ]);

  const fetchAdmins = async () => {
    try {
      const res = await fetch("/api/admin/users?t=" + Date.now(), {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.users)) {
        setUsers(json.users);
      }
    } catch (e) {
      console.error("Failed to fetch admins:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
    const onHeaderThemeToggle = () => fetchAdmins();
    window.addEventListener("axon_admin_theme_reload_list", onHeaderThemeToggle);
    const channel = supabase
      .channel("realtime-admin-roles-users")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "admin_users" },
        () => {
          fetchAdmins();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "site_info" },
        () => {
          fetchAdmins();
        }
      )
      .subscribe();
    return () => {
      window.removeEventListener("axon_admin_theme_reload_list", onHeaderThemeToggle);
      supabase.removeChannel(channel);
    };
  }, []);

  const applyPresetByRole = (newRole: string) => {
    soundEngine.playClick();
    setRole(newRole);
    if (newRole === "superadmin") {
      setSelectedPerms(ALL_PERMISSIONS.map((p) => p.id));
    } else if (newRole === "product_manager") {
      setSelectedPerms([
        "dashboard",
        "products",
        "inventory",
        "menu",
        "banners",
        "reviews",
        "messages",
      ]);
    } else if (newRole === "order_manager") {
      setSelectedPerms([
        "dashboard",
        "orders",
        "inventory",
        "customers",
        "financial",
        "reports",
        "coupons",
        "messages",
      ]);
    } else if (newRole === "content_seo_manager") {
      setSelectedPerms([
        "dashboard",
        "blog",
        "news",
        "seo",
        "ai",
        "pages",
        "appearance",
        "styles",
        "messages",
      ]);
    } else if (newRole === "viewer_reporter") {
      setSelectedPerms(["dashboard", "reports", "financial", "audit_logs"]);
    }
  };

  const togglePermission = (permId: string) => {
    soundEngine.playClick();
    setSelectedPerms((prev) =>
      prev.includes(permId)
        ? prev.filter((id) => id !== permId)
        : [...prev, permId]
    );
  };

  const resetForm = () => {
    soundEngine.playClick();
    setEditingId(null);
    setUsername("");
    setFullName("");
    setPassword("");
    setShowPassword(false);
    setRole("product_manager");
    setUiTheme("dark");
    setSelectedPerms(["dashboard", "products", "inventory", "orders"]);
  };

  const handleSelectEdit = (u: AdminUserItem) => {
    soundEngine.playClick();
    setEditingId(u.id);
    setUsername(u.username);
    setFullName(u.full_name || u.username);
    setPassword("");
    setShowPassword(false);
    setRole(u.role || "product_manager");
    setUiTheme(u.ui_theme === "light" ? "light" : "dark");
    if (
      u.role === "superadmin" ||
      (u.permissions && u.permissions.includes("all"))
    ) {
      setSelectedPerms(ALL_PERMISSIONS.map((p) => p.id));
    } else {
      setSelectedPerms(
        Array.isArray(u.permissions) ? u.permissions : ["dashboard"]
      );
    }
  };

  const handleQuickToggleUserTheme = async (u: AdminUserItem) => {
    soundEngine.playClick();
    const nextTheme: "dark" | "light" =
      u.ui_theme === "light" ? "dark" : "light";
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_user_theme",
          id: u.id,
          username: u.username,
          ui_theme: nextTheme,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        soundEngine.playSuccess();
        setUsers(json.users || []);
        if (u.role === "superadmin" && typeof window !== "undefined") {
          localStorage.setItem("axon_superadmin_panel_theme_v2026", nextTheme);
          window.dispatchEvent(
            new CustomEvent("axon_admin_theme_changed", { detail: nextTheme })
          );
        }
        setFeedback({ type: "success", text: json.message });
        setTimeout(() => setFeedback(null), 3500);
      }
    } catch {}
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPerms.length === 0) {
      setFeedback({
        type: "error",
        text: "لطفاً حداقل یک دسترسی برای این نقش انتخاب نمایید.",
      });
      return;
    }
    soundEngine.playClick();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId || undefined,
          username: username.trim(),
          full_name: fullName.trim() || username.trim(),
          password: password.trim() || undefined,
          role,
          ui_theme: uiTheme,
          permissions: selectedPerms,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        soundEngine.playSuccess();
        if (role === "superadmin" && typeof window !== "undefined") {
          localStorage.setItem("axon_superadmin_panel_theme_v2026", uiTheme);
          window.dispatchEvent(
            new CustomEvent("axon_admin_theme_changed", { detail: uiTheme })
          );
        }
        setFeedback({
          type: "success",
          text:
            json.message ||
            "✓ حساب مدیر ثبت شد و تنظیمات نقش و تم پنل با موفقیت اعمال گردید.",
        });
        resetForm();
        await fetchAdmins();
      } else {
        setFeedback({
          type: "error",
          text: json.message || json.error || "خطا در ثبت مدیر.",
        });
      }
    } catch {
      setFeedback({ type: "error", text: "خطا در ارتباط با سرور." });
    } finally {
      setSaving(false);
      setTimeout(() => setFeedback(null), 4000);
    }
  };

  const handleDeleteAdmin = async (id: string, name: string) => {
    if (!(await adminConfirm("آیا از حذف کامل حساب زیرمجموعه «" + name + "» اطمینان دارید؟")))
      return;
    soundEngine.playClick();
    try {
      const res = await fetch("/api/admin/users?id=" + encodeURIComponent(id), {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        soundEngine.playSuccess();
        setFeedback({ type: "success", text: json.message });
        if (editingId === id) resetForm();
        await fetchAdmins();
      } else {
        setFeedback({
          type: "error",
          text: json.message || "خطا در حذف مدیر.",
        });
      }
    } catch {}
  };

  const isEditingMaster =
    editingId === "master-superadmin" || username.trim().toLowerCase() === "admin";

  return (
    <div className="space-y-6 font-sans select-text text-[var(--text-primary)]" dir="rtl">
      <div className="p-5 sm:p-6 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-base sm:text-xl font-black text-[var(--accent-blue)] flex items-center gap-2">
            <span>🛡️</span> مدیریت نقش‌ها، زیرمجموعه‌ها، سطح دسترسی و تم پنل (RBAC)
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1 font-medium leading-relaxed">
            مدیر ارشد در بالای پنل خود قابلیت تغییر آزادانه تم دارک/لایت را دارد و برای سایر نقش‌ها می‌تواند تم پنل و منوهای مجازشان را از همین بخش تعیین کند.
          </p>
        </div>
        {editingId && (
          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2.5 rounded-2xl bg-[var(--accent-blue)] text-white text-xs font-black shadow-md cursor-pointer shrink-0"
          >
            + ایجاد زیرمجموعه جدید
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={
            "p-4 rounded-2xl text-xs font-bold animate-fadeIn " +
            (feedback.type === "success"
              ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-500"
              : "bg-rose-500/15 border border-rose-500/30 text-rose-500")
          }
        >
          {feedback.text}
        </div>
      )}

      {/* گرید ۱۲ ستونی استاندارد: ۶ ستون فرم تعریف/ویرایش نقش و ۶ ستون لیست مدیران فعال */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-xs">
        <form
          onSubmit={handleSaveAdmin}
          className="lg:col-span-6 p-5 sm:p-6 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-xl space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
            <h2 className="font-black text-sm text-[var(--accent-blue)]">
              {editingId
                ? `✏️ ویرایش زیرمجموعه و دسترسی‌ها (@${username})`
                : "➕ افزودن زیرمجموعه مدیریتی جدید"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] font-bold text-rose-400 hover:underline cursor-pointer"
              >
                انصراف از ویرایش ✕
              </button>
            )}
          </div>

          {/* گرید ۲ ستونه متقارن برای فیلدهای فرم */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                نام کاربری (لاتین) *
              </label>
              <input
                type="text"
                required
                dir="ltr"
                disabled={isEditingMaster}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Mis_Mardali"
                className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono font-bold outline-none focus:border-[var(--accent-blue)] disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                عنوان / نام کامل *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: کارشناس محتوا و سئو"
                className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-[var(--accent-blue)]"
              />
            </div>

            <div>
              <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                {editingId ? "رمز عبور جدید (در صورت نیاز به تغییر):" : "کلمه عبور امنیتی *"}
              </label>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? "text" : "password"}
                  required={!editingId}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full p-3 pl-10 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono outline-none focus:border-[var(--accent-blue)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-3 text-slate-400 hover:text-[var(--text-primary)] cursor-pointer"
                  title="نمایش / مخفی‌سازی رمز"
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
            </div>

            <div>
              <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                انتخاب نقش سازمانی:
              </label>
              <select
                value={role}
                disabled={isEditingMaster}
                onChange={(e) => applyPresetByRole(e.target.value)}
                className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none cursor-pointer disabled:opacity-60"
              >
                <option value="superadmin">👑 مدیر ارشد کل سیستم (Super Admin)</option>
                <option value="content_seo_manager">🚀 کارشناس محتوا و سئو (Content & SEO)</option>
                <option value="order_manager">💳 پشتیبان سفارشات و مالی (Order Support)</option>
                <option value="product_manager">📦 مدیر کاتالوگ و انبار (Product Manager)</option>
                <option value="viewer_reporter">👁️ بیننده و گزارش‌دهنده (Viewer & Reporter)</option>
              </select>
            </div>

            {/* انتخاب تم پنل برای این نقش توسط مدیر ارشد */}
            <div className="sm:col-span-2 p-3.5 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] space-y-2">
              <label className="block font-black text-[var(--accent-blue)]">
                🎨 انتخاب تم ظاهری پنل مدیریت برای این کاربر / نقش:
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setUiTheme("dark");
                  }}
                  className={
                    "p-3 rounded-xl border font-black flex items-center justify-center gap-2 transition cursor-pointer " +
                    (uiTheme === "dark"
                      ? "bg-slate-900 text-sky-400 border-sky-500 shadow-md"
                      : "bg-[var(--modal-bg)] text-[var(--text-secondary)] border-[var(--card-border)]")
                  }
                >
                  <span>🌙</span>
                  <span>تم تیره (Dark Mode)</span>
                  {uiTheme === "dark" && <span>✓</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setUiTheme("light");
                  }}
                  className={
                    "p-3 rounded-xl border font-black flex items-center justify-center gap-2 transition cursor-pointer " +
                    (uiTheme === "light"
                      ? "bg-white text-amber-600 border-amber-500 shadow-md"
                      : "bg-[var(--modal-bg)] text-[var(--text-secondary)] border-[var(--card-border)]")
                  }
                >
                  <span>☀️</span>
                  <span>تم روشن (Light Mode)</span>
                  {uiTheme === "light" && <span>✓</span>}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[var(--card-border)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-black text-[var(--accent-blue)]">
                ☑️ منوهای مجاز قابل مشاهده برای این نقش ({selectedPerms.length} از{" "}
                {ALL_PERMISSIONS.length}):
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedPerms(ALL_PERMISSIONS.map((p) => p.id));
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 font-bold text-[10px] cursor-pointer hover:bg-emerald-500 hover:text-white transition"
                >
                  انتخاب همه ✓
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedPerms(["dashboard"]);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-500 font-bold text-[10px] cursor-pointer hover:bg-rose-500 hover:text-white transition"
                >
                  فقط داشبورد
                </button>
              </div>
            </div>

            {/* گرید ۲ ستونه استاندارد برای نمایش کامل عنوان منو و سطح دسترسی */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto p-1">
              {ALL_PERMISSIONS.map((perm) => {
                const isChecked = selectedPerms.includes(perm.id);
                const canWriteThisModule = canRoleWriteModule(role, perm.id);

                return (
                  <button
                    key={perm.id}
                    type="button"
                    onClick={() => togglePermission(perm.id)}
                    className={
                      "w-full p-2.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 text-right select-none " +
                      (isChecked
                        ? "bg-[var(--accent-blue)]/15 border-[var(--accent-blue)] font-black text-[var(--text-primary)] shadow-sm"
                        : "bg-[var(--input-bg)] border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--accent-blue)]/50")
                    }
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={
                          "w-4 h-4 rounded flex items-center justify-center border shrink-0 transition " +
                          (isChecked
                            ? "bg-[var(--accent-blue)] border-[var(--accent-blue)] text-white text-[10px]"
                            : "bg-[var(--modal-bg)] border-slate-400/60")
                        }
                      >
                        {isChecked ? "✓" : ""}
                      </span>
                      <span className="truncate text-[11px]">{perm.label}</span>
                    </div>

                    {isChecked && (
                      <span
                        className={
                          "px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 " +
                          (canWriteThisModule
                            ? "bg-emerald-500/20 text-emerald-500"
                            : "bg-amber-500/20 text-amber-500")
                        }
                      >
                        {canWriteThisModule ? "✏️ انجام کار" : "👁️ فقط مشاهده"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-4 rounded-2xl bg-[var(--accent-blue)] text-white font-black text-xs shadow-xl hover:opacity-90 transition cursor-pointer disabled:opacity-50"
          >
            {saving
              ? "در حال ذخیره در دیتابیس..."
              : editingId
              ? "💾 بروزرسانی نقش، تم پنل و محدودیت منوهای این مدیر"
              : "💾 ثبت مدیر جدید و اعمال تم و محدودیت دسترسی"}
          </button>
        </form>

        {/* ستون چپ (۶ ستون): لیست مدیران و زیرمجموعه‌های فعال */}
        <div className="lg:col-span-6 p-5 sm:p-6 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-xl space-y-4 h-fit">
          <h2 className="font-black text-sm border-b border-[var(--card-border)] pb-3">
            👥 لیست مدیران و زیرمجموعه‌های فعال ({users.length})
          </h2>
          {loading ? (
            <div className="py-12 text-center text-slate-400">
              در حال بارگذاری لیست مدیران...
            </div>
          ) : (
            <div className="space-y-3.5">
              {users.map((u) => {
                const userTheme = u.ui_theme === "light" ? "light" : "dark";
                const isMasterOwner =
                  u.username.toLowerCase() === "admin" ||
                  u.id === "master-superadmin";

                return (
                  <div
                    key={u.id}
                    className={
                      "p-4 rounded-2xl border space-y-3 transition " +
                      (editingId === u.id
                        ? "bg-[var(--accent-blue)]/10 border-[var(--accent-blue)]"
                        : "bg-[var(--input-bg)] border-[var(--card-border)]")
                    }
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-black text-sm">
                            {u.full_name || u.username}
                          </h4>
                          {isMasterOwner && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 text-[10px] font-black">
                              🔒 مالک اصلی سیستم
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          <span className="font-mono text-[11px] font-bold text-[var(--accent-blue)]">
                            @{u.username}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-400 text-[10px] font-bold">
                            {ROLE_LABELS_FA[u.role] || u.role}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickToggleUserTheme(u)}
                            className={
                              "px-2.5 py-0.5 rounded-md text-[10px] font-black border cursor-pointer transition " +
                              (userTheme === "light"
                                ? "bg-amber-500/15 border-amber-500/40 text-amber-500"
                                : "bg-slate-800 border-slate-600 text-sky-400")
                            }
                            title="کلیک برای تغییر فوری تم پنل این کاربر بین تیره و روشن"
                          >
                            {userTheme === "light"
                              ? "☀️ تم روشن (Light)"
                              : "🌙 تم تیره (Dark)"}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectEdit(u)}
                          className="px-3 py-1.5 rounded-xl bg-[var(--modal-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] font-bold cursor-pointer"
                        >
                          ✏️ ویرایش دسترسی و تم
                        </button>
                        {!isMasterOwner && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAdmin(u.id, u.username)}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500 hover:text-white font-bold cursor-pointer transition"
                            title="حذف زیرمجموعه"
                          >
                            🗑️
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--card-border)]">
                      {(u.permissions || []).map((pId) => {
                        const found = ALL_PERMISSIONS.find((x) => x.id === pId);
                        const isWritable = canRoleWriteModule(u.role, pId);
                        return (
                          <span
                            key={pId}
                            className="px-2.5 py-1 rounded-lg bg-[var(--modal-bg)] border border-[var(--card-border)] text-[10px] font-bold flex items-center gap-1"
                          >
                            <span>
                              {pId === "all"
                                ? "👑 دسترسی کامل به تمام ماژول‌های سایت"
                                : found
                                ? found.label
                                : pId}
                            </span>
                            {pId !== "all" && u.role !== "superadmin" && (
                              <span
                                className={
                                  isWritable ? "text-emerald-500" : "text-amber-500"
                                }
                              >
                                ({isWritable ? "انجام کار" : "فقط مشاهده"})
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <TelegramNotificationsManager users={users} />
    </div>
  );
}