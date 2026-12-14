// File Path: app/unsubscribe/page.tsx
"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function UnsubscribeContent() {
  const params = useSearchParams();
  const initialEmail = params?.get("email") || "";
  const token = params?.get("token") || "";

  const [email, setEmail] = useState(initialEmail);
  const [status, setStatus] = useState<"idle" | "loading" | "unsubscribed" | "resubscribed" | "error">("idle");
  const [message, setMessage] = useState("");

  const submitAction = async (targetEmail: string, action: "unsubscribe" | "resubscribe") => {
    if (!targetEmail.trim()) return;
    setStatus("loading");
    try {
      const res = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail.trim(), token, action }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setStatus(action === "unsubscribe" ? "unsubscribed" : "resubscribed");
        setMessage(json.message);
      } else {
        setStatus("error");
        setMessage(json.message || "خطا در ثبت درخواست.");
      }
    } catch {
      setStatus("error");
      setMessage("خطا در برقراری ارتباط با سرور.");
    }
  };

  useEffect(() => {
    if (initialEmail && token) {
      submitAction(initialEmail, "unsubscribe");
    }
  }, [initialEmail, token]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className="max-w-md mx-auto px-4 py-16 font-sans select-text text-[var(--text-primary)]"
      dir="rtl"
    >
      <div className="p-7 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-xl space-y-5 text-center">
        <div className="text-4xl">✉️</div>
        <h1 className="text-lg font-black">مدیریت اشتراک ایمیل‌های اطلاع‌رسانی</h1>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          در صورت عدم تمایل به دریافت خبرنامه و ایمیل‌های تبلیغاتی، نشانی ایمیل خود را در کادر زیر تایید کنید.
        </p>

        <input
          type="email"
          dir="ltr"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full p-3.5 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono text-xs text-center outline-none focus:border-[var(--accent-blue)]"
        />

        {message && (
          <div
            className={
              "p-3 rounded-2xl text-xs font-bold " +
              (status === "error"
                ? "bg-rose-500/15 text-rose-500 border border-rose-500/30"
                : "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30")
            }
          >
            {message}
          </div>
        )}

        <div className="flex flex-col gap-2.5 text-xs font-black">
          <button
            type="button"
            disabled={status === "loading" || !email.trim()}
            onClick={() => submitAction(email, "unsubscribe")}
            className="w-full py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50 transition"
          >
            {status === "loading" ? "در حال پردازش..." : "لغو اشتراک ایمیل"}
          </button>

          {status === "unsubscribed" && (
            <button
              type="button"
              onClick={() => submitAction(email, "resubscribe")}
              className="w-full py-2.5 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] text-[var(--accent-blue)] cursor-pointer"
            >
              اشتباه شد؟ بازگردانی اشتراک ایمیل
            </button>
          )}

          <Link
            href="/"
            className="text-[11px] text-[var(--text-secondary)] hover:underline pt-2"
          >
            بازگشت به صفحه اصلی فروشگاه
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs">در حال بارگذاری...</div>}>
      <UnsubscribeContent />
    </Suspense>
  );
}
