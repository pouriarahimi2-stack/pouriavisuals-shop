// File Path: components/CookieConsentBanner.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSiteInfo } from "@/context/SiteInfoContext";
import { soundEngine } from "@/lib/soundEngine";

export const COOKIE_CONSENT_STORAGE_KEY = "axon_cookie_consent_v1";

export interface CookieConsentPreferences {
  necessary: boolean;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string;
}

export function readStoredCookieConsent(): CookieConsentPreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null) {
      return {
        necessary: true,
        analytics: Boolean(parsed.analytics),
        marketing: Boolean(parsed.marketing),
        updatedAt: String(parsed.updatedAt || new Date().toISOString()),
      };
    }
  } catch {}
  return null;
}

export default function CookieConsentBanner() {
  const { siteInfo } = useSiteInfo();
  const layoutCfg = siteInfo?.homepage_layout_config || {};
  const sys =
    siteInfo?.settings ||
    siteInfo?.system_settings ||
    layoutCfg?.system_settings ||
    {};

  const bannerEnabled = sys.cookieConsentEnabled !== false;
  const bannerTitle = String(
    sys.cookieBannerTitle || "احترام به حریم خصوصی و تنظیمات کوکی‌ها"
  ).trim();
  const bannerText = String(
    sys.cookieBannerText ||
      "ما برای عملکرد صحیح سبد خرید، امنیت حساب کاربری و بهبود تجربه شما از کوکی‌ها استفاده می‌کنیم. کوکی‌های تحلیلی تنها با اجازه شما فعال می‌شوند."
  ).trim();

  const [isOpen, setIsOpen] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [analyticsAllowed, setAnalyticsAllowed] = useState(false);
  const [marketingAllowed, setMarketingAllowed] = useState(false);

  useEffect(() => {
    const existing = readStoredCookieConsent();
    if (existing) {
      setAnalyticsAllowed(existing.analytics);
      setMarketingAllowed(existing.marketing);
      setIsOpen(false);
    } else if (bannerEnabled) {
      setIsOpen(true);
    }

    const handleOpenSettings = () => {
      const current = readStoredCookieConsent();
      if (current) {
        setAnalyticsAllowed(current.analytics);
        setMarketingAllowed(current.marketing);
      }
      setShowCustomize(true);
      setIsOpen(true);
    };

    window.addEventListener("axon_open_cookie_settings", handleOpenSettings);
    return () =>
      window.removeEventListener("axon_open_cookie_settings", handleOpenSettings);
  }, [bannerEnabled]);

  const savePreferences = (analytics: boolean, marketing: boolean) => {
    soundEngine.playClick();
    const prefs: CookieConsentPreferences = {
      necessary: true,
      analytics,
      marketing,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(prefs));
      document.cookie = `axon_cookie_consent=${
        analytics ? "all" : "essential"
      }; Path=/; Max-Age=15552000; SameSite=Lax`;
    } catch {}
    setAnalyticsAllowed(analytics);
    setMarketingAllowed(marketing);
    setIsOpen(false);
    setShowCustomize(false);
    window.dispatchEvent(
      new CustomEvent("axon_cookie_consent_updated", { detail: prefs })
    );
  };

  if (!isOpen) return null;

  return (
    <aside
      role="region"
      aria-label="اعلان رضایت کوکی‌ها"
      dir="rtl"
      className="fixed bottom-20 md:bottom-4 inset-x-3 sm:inset-x-6 max-w-4xl mx-auto z-[90] p-4 sm:p-5 rounded-3xl bg-[var(--modal-bg)] backdrop-blur-2xl border border-[var(--card-border)] shadow-2xl text-[var(--text-primary)] font-sans space-y-3.5 animate-fadeIn"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-[var(--accent-blue)]">
            <span>🍪</span>
            <h2>{bannerTitle}</h2>
          </div>
          <p className="text-[11px] sm:text-xs text-[var(--text-secondary)] leading-relaxed font-medium">
            {bannerText}{" "}
            <Link
              href="/cookie-policy"
              className="text-[var(--accent-blue)] font-bold underline hover:opacity-80"
            >
              مطالعه سیاست کوکی‌ها
            </Link>{" "}
            و{" "}
            <Link
              href="/privacy"
              className="text-[var(--accent-blue)] font-bold underline hover:opacity-80"
            >
              حریم خصوصی
            </Link>
            .
          </p>
        </div>

        {/* دکمه‌های هم‌وزن بدون الگوی فریبنده */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-black">
          <button
            type="button"
            onClick={() => savePreferences(false, false)}
            className="px-4 py-2.5 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] text-[var(--text-primary)] cursor-pointer transition"
          >
            فقط کوکی‌های ضروری
          </button>
          <button
            type="button"
            onClick={() => setShowCustomize((v) => !v)}
            className="px-3.5 py-2.5 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] text-[var(--text-secondary)] cursor-pointer transition"
          >
            {showCustomize ? "بستن تنظیمات" : "تنظیمات"}
          </button>
          <button
            type="button"
            onClick={() => savePreferences(true, true)}
            className="px-4 py-2.5 rounded-2xl bg-[var(--accent-blue)] text-white shadow-md hover:opacity-90 cursor-pointer transition"
          >
            پذیرش همه کوکی‌ها
          </button>
        </div>
      </div>

      {showCustomize && (
        <div className="pt-3 border-t border-[var(--card-border)] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] flex items-center justify-between">
            <div>
              <div className="font-black">کوکی‌های ضروری</div>
              <div className="text-[10px] text-[var(--text-secondary)]">
                سبد خرید، ورود و امنیت
              </div>
            </div>
            <span className="text-[10px] font-black text-emerald-500 bg-emerald-500/15 px-2 py-1 rounded-lg">
              همیشه فعال
            </span>
          </div>

          <label className="p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] flex items-center justify-between cursor-pointer">
            <div>
              <div className="font-black">کوکی‌های تحلیلی</div>
              <div className="text-[10px] text-[var(--text-secondary)]">
                Google Analytics / GTM
              </div>
            </div>
            <input
              type="checkbox"
              checked={analyticsAllowed}
              onChange={(e) => setAnalyticsAllowed(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent-blue)] cursor-pointer"
            />
          </label>

          <div className="p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] flex items-center justify-between gap-2">
            <label className="flex items-center justify-between flex-1 cursor-pointer">
              <div>
                <div className="font-black">شخصی‌سازی</div>
                <div className="text-[10px] text-[var(--text-secondary)]">
                  پیشنهادهای مرتبط
                </div>
              </div>
              <input
                type="checkbox"
                checked={marketingAllowed}
                onChange={(e) => setMarketingAllowed(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent-blue)] cursor-pointer"
              />
            </label>
            <button
              type="button"
              onClick={() => savePreferences(analyticsAllowed, marketingAllowed)}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-black text-[11px] cursor-pointer shrink-0"
            >
              ذخیره انتخاب
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
