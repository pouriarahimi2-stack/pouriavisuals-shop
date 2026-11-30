// File Path: app/admin/login/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import { soundEngine } from "@/lib/soundEngine";
import Link from "next/link";
import AnimatedLogo from "@/components/AnimatedLogo";

export default function AdminLoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setHydrated(true);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    setErrorMessage("");

    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      setErrorMessage("نام کاربری و کلمه عبور را وارد نمایید.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: cleanUser, password: cleanPass }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        soundEngine.playSuccess();
        document.cookie =
          "admin_logged_in=true; path=/; max-age=" +
          7 * 24 * 60 * 60 +
          "; SameSite=Lax";
        if (data.token) {
          document.cookie =
            "admin_session_token=" +
            data.token +
            "; path=/; max-age=" +
            7 * 24 * 60 * 60 +
            "; SameSite=Lax";
        }
        if (data.user?.role === "superadmin" && data.user?.ui_theme) {
          try {
            localStorage.setItem(
              "axon_superadmin_panel_theme_v2026",
              data.user.ui_theme
            );
          } catch {}
        }
        window.location.assign("/admin/dashboard");
      } else {
        setErrorMessage(data.message || "نام کاربری یا رمز عبور اشتباه است.");
      }
    } catch {
      setErrorMessage("خطا در برقراری ارتباط با سرور.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950 font-sans select-text text-white overflow-hidden"
      dir="rtl"
    >
      <div className="relative w-full max-w-md p-8 sm:p-10 rounded-[2.5rem] bg-slate-900/95 border border-slate-800 backdrop-blur-2xl shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-slate-800/80 border border-slate-700/70 flex items-center justify-center p-1.5 shadow-md">
            <AnimatedLogo
              variant="header"
              size={48}
              borderRadius="14px"
              fallback={<span className="text-2xl">🛡️</span>}
            />
          </div>
          <h1 className="text-lg font-black tracking-tight">
            ورود به پیشخوان مدیریت
          </h1>
          <p className="text-xs text-slate-400 font-medium">
            شناسه کاربری و کلمه عبور یا پین اختصاصی خود را وارد نمایید
          </p>
        </div>

        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs font-bold text-center animate-fadeIn">
            ⚠️ {errorMessage}
          </div>
        )}

        <form
          onSubmit={handleLogin}
          data-hydrated={hydrated ? "true" : "false"}
          className="space-y-4 text-xs"
        >
          <div className="space-y-1.5">
            <label className="font-bold text-slate-300 block">
              نام کاربری (Username):
            </label>
            <input
              type="text"
              name="username"
              autoComplete="username"
              required
              dir="ltr"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin / نام کاربری..."
              className="w-full p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700 font-mono font-bold text-xs outline-none focus:border-blue-500 transition text-white text-center"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-300 block">
              کلمه عبور / پین امنیتی (Password / PIN):
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                required
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="رمز عبور..."
                className="w-full p-3.5 pl-12 rounded-2xl bg-slate-800/80 border border-slate-700 font-mono font-bold text-xs outline-none focus:border-blue-500 transition text-white text-center"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400 hover:text-white transition cursor-pointer"
                title={showPassword ? "مخفی کردن رمز" : "نمایش رمز"}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs transition shadow-xl shadow-blue-600/30 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <span>
                {loading ? "در حال اعتبارسنجی..." : "ورود به پیشخوان 🚀"}
              </span>
            </button>
          </div>
        </form>

        <div className="pt-2 border-t border-slate-800 text-center">
          <Link
            href="/"
            className="text-[11px] text-slate-400 hover:text-white transition"
          >
            ← بازگشت به صفحه اصلی فروشگاه
          </Link>
        </div>
      </div>
    </div>
  );
}