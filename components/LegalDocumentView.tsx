// File Path: components/LegalDocumentView.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSiteInfo } from "@/context/SiteInfoContext";
import { soundEngine } from "@/lib/soundEngine";
import {
  DEFAULT_PRIVACY_POLICY,
  DEFAULT_TERMS_OF_SERVICE,
  DEFAULT_REFUND_POLICY,
  DEFAULT_COOKIE_POLICY,
} from "@/lib/legalDefaults";

export type LegalDocType = "privacy" | "terms" | "refund" | "cookie";

const DOC_META: Record<
  LegalDocType,
  {
    title: string;
    subtitle: string;
    icon: string;
    fieldKey: string;
    fallbackText: string;
    href: string;
  }
> = {
  privacy: {
    title: "سیاست حفظ حریم خصوصی (Privacy Policy)",
    subtitle: "نحوه جمع‌آوری، حفاظت و حقوق کاربران در قبال داده‌های شخصی",
    icon: "🔒",
    fieldKey: "privacyPolicyContent",
    fallbackText: DEFAULT_PRIVACY_POLICY,
    href: "/privacy",
  },
  terms: {
    title: "قوانین و مقررات استفاده از سایت (Terms of Service)",
    subtitle: "ضوابط خرید آنلاین، شرایط سنی و تعهدات متقابل فروشگاه و خریدار",
    icon: "⚖️",
    fieldKey: "termsOfServiceContent",
    fallbackText: DEFAULT_TERMS_OF_SERVICE,
    href: "/terms",
  },
  refund: {
    title: "سیاست بازگشت کالا و استرداد وجه (Refund Policy)",
    subtitle: "شرایط مرجوعی کالا و نحوه و زمان‌بندی بازگرداندن وجه مشتری",
    icon: "💳",
    fieldKey: "refundPolicyContent",
    fallbackText: DEFAULT_REFUND_POLICY,
    href: "/refund-policy",
  },
  cookie: {
    title: "سیاست استفاده از کوکی‌ها (Cookie Policy)",
    subtitle: "شفاف‌سازی درباره کوکی‌های ضروری، تحلیلی و نحوه کنترل آن‌ها",
    icon: "🍪",
    fieldKey: "cookiePolicyContent",
    fallbackText: DEFAULT_COOKIE_POLICY,
    href: "/cookie-policy",
  },
};

export default function LegalDocumentView({
  docType,
  initialSettings,
}: {
  docType: LegalDocType;
  initialSettings?: Record<string, any>;
}) {
  const { siteInfo: rawSiteInfo } = useSiteInfo();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const siteInfo = mounted ? rawSiteInfo : null;
  const layoutCfg = siteInfo?.homepage_layout_config || {};
  const sys = {
    ...(initialSettings || {}),
    ...(layoutCfg?.system_settings || {}),
    ...(siteInfo?.settings || {}),
  };

  const meta = DOC_META[docType];
  const storeName = String(
    sys.site_name || siteInfo?.site_name || "آکسون کور | Axon Core"
  ).trim();
  const legalEntity = String(sys.legal_entity_name || "").trim();
  const regId = String(sys.business_registration_id || "").trim();
  const phone = String(sys.phone || siteInfo?.phone || "").trim();
  const email = String(sys.email || siteInfo?.email || "").trim();
  const address = String(sys.address || siteInfo?.address || "").trim();
  const postalCode = String(sys.postal_code || siteInfo?.postal_code || "").trim();

  const rawBody = String(sys[meta.fieldKey] || "").trim() || meta.fallbackText;
  const paragraphs = rawBody
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div
      className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 font-sans select-text text-[var(--text-primary)] space-y-6"
      dir="rtl"
    >
      {/* مسیر صفحه */}
      <nav
        aria-label="مسیر صفحه"
        className="flex items-center gap-2 text-xs text-[var(--text-secondary)] font-bold"
      >
        <Link href="/" className="hover:text-[var(--accent-blue)] transition">
          صفحه اصلی
        </Link>
        <span>/</span>
        <span className="text-[var(--text-primary)]">{meta.title}</span>
      </nav>

      {/* منوی جابجایی بین اسناد حقوقی */}
      <div className="flex flex-wrap gap-2 p-2 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] text-xs font-black">
        {(Object.keys(DOC_META) as LegalDocType[]).map((key) => {
          const item = DOC_META[key];
          const active = key === docType;
          return (
            <Link
              key={key}
              href={item.href}
              onClick={() => soundEngine.playClick()}
              className={
                "px-3.5 py-2 rounded-2xl transition flex items-center gap-1.5 " +
                (active
                  ? "bg-[var(--accent-blue)] text-white shadow-md"
                  : "bg-[var(--input-bg)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]")
              }
            >
              <span>{item.icon}</span>
              <span>{item.title.split("(")[0].trim()}</span>
            </Link>
          );
        })}
      </div>

      {/* بدنه اصلی سند */}
      <article className="p-6 sm:p-10 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-xl space-y-6">
        <header className="border-b border-[var(--card-border)] pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-blue)]/10 text-[var(--accent-blue)] text-[11px] font-black">
              <span>{meta.icon}</span>
              <span>{`سند رسمی ${storeName}`}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black leading-snug">
              {meta.title}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] font-medium">
              {meta.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => typeof window !== "undefined" && window.print()}
            className="px-4 py-2.5 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] text-xs font-bold cursor-pointer shrink-0 transition"
          >
            🖨️ چاپ / ذخیره PDF
          </button>
        </header>

        <div className="space-y-4 text-xs sm:text-sm leading-8 text-[var(--text-primary)] font-medium">
          {paragraphs.map((block, idx) => (
            <div
              key={idx}
              className="p-4 sm:p-5 rounded-2xl bg-[var(--input-bg)]/70 border border-[var(--card-border)] whitespace-pre-line"
            >
              {block}
            </div>
          ))}
        </div>

        {/* دکمه اقدام مرتبط با هر سند */}
        <div className="pt-2 flex flex-wrap items-center gap-3 text-xs font-black">
          {docType === "privacy" && (
            <Link
              href="/account"
              className="px-5 py-3 rounded-2xl bg-[var(--accent-blue)] text-white shadow-md hover:opacity-90 transition"
            >
              🗑️ مدیریت داده‌ها و ثبت درخواست حذف حساب کاربری
            </Link>
          )}
          {docType === "cookie" && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                if (typeof window !== "undefined") {
                  window.dispatchEvent(new CustomEvent("axon_open_cookie_settings"));
                }
              }}
              className="px-5 py-3 rounded-2xl bg-[var(--accent-blue)] text-white shadow-md hover:opacity-90 transition cursor-pointer"
            >
              🍪 تغییر تنظیمات کوکی‌های من
            </button>
          )}
          {docType === "refund" && (
            <Link
              href="/contact"
              className="px-5 py-3 rounded-2xl bg-[var(--accent-blue)] text-white shadow-md hover:opacity-90 transition"
            >
              📩 ثبت درخواست مرجوعی و پشتیبانی
            </Link>
          )}
        </div>

        {/* مشخصات هویتی کسب‌وکار */}
        <footer className="pt-5 border-t border-[var(--card-border)] text-xs text-[var(--text-secondary)] space-y-1.5">
          <div className="font-black text-[var(--text-primary)]">
            اطلاعات هویتی و پاسخگویی واحد صنفی:
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 font-bold">
            <span>{`نام فروشگاه: ${storeName}`}</span>
            {legalEntity && <span>{`صاحب امتیاز / شخص حقوقی: ${legalEntity}`}</span>}
            {regId && <span>{`شناسه ثبت / صنفی: ${regId}`}</span>}
            {phone && (
              <span>
                {`تلفن پشتیبانی: `}
                <a href={"tel:" + phone} dir="ltr" className="font-mono underline">
                  {phone}
                </a>
              </span>
            )}
            {email && (
              <span>
                {`ایمیل: `}
                <a href={"mailto:" + email} dir="ltr" className="font-mono underline">
                  {email}
                </a>
              </span>
            )}
          </div>
          {address && (
            <div className="font-bold">
              {`نشانی: ${address}${postalCode ? ` (کد پستی: ${postalCode})` : ""}`}
            </div>
          )}
        </footer>
      </article>
    </div>
  );
}
