// File Path: components/Footer.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, Link2, Headphones, ShieldCheck, Phone, MapPin } from "lucide-react";
import { useSiteInfo } from "@/context/SiteInfoContext";
import EnamadBadge from "@/components/EnamadBadge";
import AnimatedLogo from "@/components/AnimatedLogo";

export default function Footer() {
  const { siteInfo } = useSiteInfo();
  const [openMobileSection, setOpenMobileSection] = useState<string | null>(null);

  const toggleMobileSection = (key: string) => {
    setOpenMobileSection((prev) => (prev === key ? null : key));
  };

  const info = siteInfo || {};
  const layoutCfg = info?.homepage_layout_config || {};
  const persisted = layoutCfg?._persisted_identity || {};
  const sysSettings =
    info?.settings ||
    info?.system_settings ||
    layoutCfg?.system_settings ||
    {};
  const tbFooter =
    info?.theme_builder_config?.globalFooter ||
    layoutCfg?.theme_builder_config?.globalFooter ||
    {};
  const footerCfg = layoutCfg?.footer || {};

  const rawFooterLogo =
    sysSettings.footer_logo_url !== undefined &&
    String(sysSettings.footer_logo_url).trim() !== ""
      ? String(sysSettings.footer_logo_url)
      : tbFooter.footerLogoUrl !== undefined
      ? String(tbFooter.footerLogoUrl)
      : persisted.footer_logo_url !== undefined
      ? String(persisted.footer_logo_url)
      : String(info.footer_logo_url || info.footerLogoUrl || "");

  if (footerCfg.show === false) return null;

  const brandTitle =
    tbFooter.brandTitle !== undefined && String(tbFooter.brandTitle).trim() !== ""
      ? String(tbFooter.brandTitle).trim()
      : String(
          footerCfg.brandTitle ??
            sysSettings.site_name ??
            info.site_name ??
            ""
        ).trim();
  const brandSubtitle =
    tbFooter.brandSubtitle !== undefined &&
    String(tbFooter.brandSubtitle).trim() !== ""
      ? String(tbFooter.brandSubtitle).trim()
      : String(
          footerCfg.brandSubtitle ??
            sysSettings.tagline ??
            info.tagline ??
            ""
        ).trim();
  const brandDescription =
    tbFooter.brandDescription !== undefined &&
    String(tbFooter.brandDescription).trim() !== ""
      ? String(tbFooter.brandDescription).trim()
      : String(
          footerCfg.description ??
            sysSettings.description ??
            info.description ??
            ""
        ).trim();

  const footerLogoWidth = Number(
    tbFooter.footerLogoWidth || footerCfg.footerLogoWidth || 140
  );
  const footerLogoHeight = Number(
    tbFooter.footerLogoHeight || footerCfg.footerLogoHeight || 56
  );
  const footerLogoRadius = tbFooter.footerLogoRadius || "12px";
  const showFooterLogoBox = Boolean(tbFooter.showFooterLogoBox);

  const showTrustBadges =
    tbFooter.showTrustBadges !== undefined
      ? Boolean(tbFooter.showTrustBadges)
      : true;
  const badge1Text =
    tbFooter.badge1Text !== undefined
      ? String(tbFooter.badge1Text).trim()
      : "ضمانت اصالت کالا";
  const badge2Text =
    tbFooter.badge2Text !== undefined
      ? String(tbFooter.badge2Text).trim()
      : "ارسال سریع سراسری";

  const quickLinksTitle =
    tbFooter.quickLinksTitle !== undefined
      ? String(tbFooter.quickLinksTitle).trim()
      : "دسترسی سریع";
  const supportTitle =
    tbFooter.supportTitle !== undefined
      ? String(tbFooter.supportTitle).trim()
      : "مرکز ارتباط و پشتیبانی";

  const supportPhone = String(
    sysSettings.phone || tbFooter.supportPhone || footerCfg.supportPhone || info.phone || ""
  ).trim();
  const mobileSupport = String(
    sysSettings.mobile_support || persisted.mobile_support || info.mobile_support || ""
  ).trim();
  const supportEmail = String(
    sysSettings.email || tbFooter.supportEmail || footerCfg.supportEmail || info.email || ""
  ).trim();
  const warehouseAddress = String(
    sysSettings.address ||
      tbFooter.warehouseAddress ||
      footerCfg.warehouseAddress ||
      info.address ||
      ""
  ).trim();
  const postalCode = String(
    sysSettings.postal_code || persisted.postal_code || info.postal_code || ""
  ).trim();
  const legalEntityName = String(
    sysSettings.legal_entity_name || persisted.legal_entity_name || info.legal_entity_name || ""
  ).trim();
  const businessRegId = String(
    sysSettings.business_registration_id || persisted.business_registration_id || info.business_registration_id || ""
  ).trim();
  const workingHours = String(
    sysSettings.working_hours ||
      tbFooter.workingHours ||
      footerCfg.workingHours ||
      info.working_hours ||
      ""
  ).trim();

  const copyrightText = String(
    sysSettings.footer_text ||
      tbFooter.copyright ||
      footerCfg?.bottomBar?.copyrightText ||
      info.footer_text ||
      ""
  ).trim();

  const enamadEnabled =
    tbFooter.enamadEnabled !== undefined
      ? Boolean(tbFooter.enamadEnabled)
      : footerCfg.enamadEnabled !== undefined
      ? Boolean(footerCfg.enamadEnabled)
      : true;
  const enamadCode =
    sysSettings.enamadCode ||
    tbFooter.enamadCode ||
    footerCfg.enamadCode ||
    "7434404";
  const enamadLink = tbFooter.enamadLink || footerCfg.enamadLink || undefined;

  const socials = [
    {
      label: "اینستاگرام",
      url: sysSettings.instagram_url || persisted.instagram_url || info.instagram_url,
      icon: "📸",
    },
    {
      label: "تلگرام",
      url: sysSettings.telegram_url || persisted.telegram_url || info.telegram_url,
      icon: "✈️",
    },
    {
      label: "واتساپ",
      url: sysSettings.whatsapp_url || persisted.whatsapp_url || info.whatsapp_url,
      icon: "💬",
    },
    {
      label: "یوتیوب",
      url: sysSettings.youtube_url || persisted.youtube_url || info.youtube_url,
      icon: "▶️",
    },
    {
      label: "آپارات",
      url: sysSettings.aparat_url || persisted.aparat_url || info.aparat_url,
      icon: "🎬",
    },
  ].filter((s) => typeof s.url === "string" && s.url.trim().length > 0);

  const scaleMode = tbFooter.scaleMode || footerCfg.scaleMode || "normal";
  const paddingMode = tbFooter.paddingMode || footerCfg.paddingMode || "normal";

  const quickLinks: Array<{
    id?: string;
    title: string;
    url: string;
    show?: boolean;
  }> = Array.isArray(tbFooter.quickLinks)
    ? tbFooter.quickLinks.filter(
        (l: any) => l.show !== false && String(l.title || "").trim() !== ""
      )
    : [];
  const externalLinks: Array<{
    id?: string;
    title: string;
    url: string;
    show?: boolean;
  }> = Array.isArray(tbFooter.externalLinks)
    ? tbFooter.externalLinks.filter(
        (l: any) =>
          l.show !== false &&
          l.url !== "/api/torob" &&
          l.url !== "/sitemap.xml" &&
          String(l.title || "").trim() !== ""
      )
    : [];

  const columnOrder: string[] =
    Array.isArray(tbFooter.columnOrder) && tbFooter.columnOrder.length === 4
      ? tbFooter.columnOrder
      : ["brand", "quick_links", "support", "enamad"];

  const pyClass =
    paddingMode === "compact"
      ? "py-6 sm:py-8"
      : paddingMode === "relaxed"
      ? "py-10 sm:py-16"
      : "py-7 sm:py-12";
  const textScaleClass =
    scaleMode === "compact"
      ? "text-[11px]"
      : scaleMode === "large"
      ? "text-sm"
      : "text-xs";

  const primaryCallNumber = mobileSupport || supportPhone;
  const isQuickOpen = openMobileSection === "quick_links";
  const isSupportOpen = openMobileSection === "support";
  const isLegalOpen = openMobileSection === "legal";

  const renderColumn = (colKey: string) => {
    if (colKey === "brand") {
      return (
        <div key="col_brand" className="lg:col-span-4 space-y-3.5 md:space-y-4">
          <div className="flex flex-col md:flex-row md:flex-wrap items-center md:items-center gap-3 md:gap-4 text-center md:text-right">
            {rawFooterLogo.trim() !== "" && (
              <div
                className={
                  showFooterLogoBox
                    ? "p-2 rounded-2xl bg-[var(--glass-bg)] border border-[var(--card-border)] flex items-center justify-center overflow-hidden shrink-0 max-w-full shadow-sm"
                    : "flex items-center justify-center shrink-0 max-w-full bg-transparent"
                }
              >
                <AnimatedLogo
                  variant="footer"
                  srcOverride={rawFooterLogo}
                  width={footerLogoWidth}
                  height={footerLogoHeight}
                  borderRadius={String(footerLogoRadius)}
                  objectFit="contain"
                  className="transition-all duration-300 max-w-[220px] sm:max-w-full bg-transparent"
                />
              </div>
            )}
            {(brandTitle || brandSubtitle) && (
              <div className="min-w-0 md:min-w-[180px] flex-1">
                {brandTitle && (
                  <h3 className="text-base sm:text-lg font-black text-[var(--text-primary)]">
                    {brandTitle}
                  </h3>
                )}
                {brandSubtitle && (
                  <p className="text-xs text-[var(--text-secondary)] font-medium mt-0.5 leading-relaxed">
                    {brandSubtitle}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* دکمه‌های سریع تماس و نشانی در موبایل برای دسترسی آنی */}
          {(primaryCallNumber || warehouseAddress) && (
            <div className="flex md:hidden flex-wrap items-center justify-center gap-2 pt-0.5 text-[11px] font-bold">
              {primaryCallNumber && (
                <a
                  href={"tel:" + primaryCallNumber}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--modal-bg)] border border-[var(--card-border)] text-[var(--accent-blue)] shadow-sm"
                >
                  <Phone size={12} />
                  <span dir="ltr" className="font-mono font-black">
                    {primaryCallNumber}
                  </span>
                </a>
              )}
              {warehouseAddress && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--modal-bg)] border border-[var(--card-border)] text-[var(--text-secondary)] max-w-full truncate">
                  <MapPin size={12} className="shrink-0 text-[var(--accent-blue)]" />
                  <span className="truncate">{warehouseAddress}</span>
                </span>
              )}
            </div>
          )}

          {brandDescription && (
            <p className="hidden md:block text-xs text-[var(--text-secondary)] leading-relaxed text-justify font-medium">
              {brandDescription}
            </p>
          )}

          {showTrustBadges && (badge1Text || badge2Text) && (
            <div className="grid grid-cols-2 gap-2 md:gap-2.5 pt-0.5 text-[11px] font-bold">
              {badge1Text && (
                <div className="p-2.5 md:p-3 rounded-2xl bg-[var(--modal-bg)] border border-[var(--card-border)] flex items-center justify-center md:justify-start gap-2 text-[var(--text-primary)]">
                  <span>🛡️</span>
                  <span className="truncate">{badge1Text}</span>
                </div>
              )}
              {badge2Text && (
                <div className="p-2.5 md:p-3 rounded-2xl bg-[var(--modal-bg)] border border-[var(--card-border)] flex items-center justify-center md:justify-start gap-2 text-[var(--text-primary)]">
                  <span>🚀</span>
                  <span className="truncate">{badge2Text}</span>
                </div>
              )}
            </div>
          )}

          {socials.length > 0 && (
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-0.5">
              {socials.map((soc) => (
                <a
                  key={soc.label}
                  href={soc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-[var(--modal-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] text-[11px] font-bold flex items-center gap-1.5 transition"
                >
                  <span>{soc.icon}</span>
                  <span>{soc.label}</span>
                </a>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (colKey === "quick_links") {
      if (quickLinks.length === 0 && externalLinks.length === 0) return null;
      return (
        <div
          key="col_quick"
          className={
            "lg:col-span-3 md:space-y-3 rounded-2xl md:rounded-none border md:border-0 bg-[var(--modal-bg)] md:bg-transparent overflow-hidden transition-colors " +
            (isQuickOpen ? "border-[var(--accent-blue)]/45 " : "border-[var(--card-border)] ") +
            textScaleClass
          }
        >
          <button
            type="button"
            onClick={() => toggleMobileSection("quick_links")}
            aria-expanded={isQuickOpen}
            className="md:hidden w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right font-black text-xs text-[var(--text-primary)] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Link2 size={15} className="text-[var(--accent-blue)] shrink-0" />
              <span>{quickLinksTitle || "دسترسی سریع"}</span>
            </span>
            <ChevronDown
              size={16}
              className={
                "text-[var(--text-secondary)] transition-transform duration-200 shrink-0 " +
                (isQuickOpen ? "rotate-180 text-[var(--accent-blue)]" : "")
              }
            />
          </button>

          {quickLinksTitle && (
            <h4 className="hidden md:block font-black text-sm text-[var(--accent-blue)]">
              {quickLinksTitle}
            </h4>
          )}

          <div
            className={
              (isQuickOpen
                ? "block px-4 pb-4 pt-2 border-t border-[var(--card-border)]/70 "
                : "hidden ") + "md:block md:p-0 md:border-0"
            }
          >
            <ul className="space-y-2.5 md:space-y-2 font-bold text-[var(--text-secondary)]">
              {quickLinks.map((q, idx) => (
                <li key={q.id || idx}>
                  <Link
                    href={q.url || "/"}
                    className="hover:text-[var(--accent-blue)] transition block py-0.5"
                  >
                    {q.title}
                  </Link>
                </li>
              ))}
              {externalLinks.map((ext, i) => (
                <li key={ext.id || "ext_" + i}>
                  <a
                    href={ext.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[var(--accent-blue)] transition block py-0.5"
                  >
                    {"🔗 " + ext.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      );
    }

    if (colKey === "support") {
      const hasSupportInfo = Boolean(
        supportPhone || mobileSupport || supportEmail || warehouseAddress || workingHours
      );
      if (!hasSupportInfo) return null;
      return (
        <div
          key="col_support"
          className={
            "lg:col-span-3 md:space-y-3 rounded-2xl md:rounded-none border md:border-0 bg-[var(--modal-bg)] md:bg-transparent overflow-hidden transition-colors " +
            (isSupportOpen ? "border-[var(--accent-blue)]/45 " : "border-[var(--card-border)] ") +
            textScaleClass
          }
        >
          <button
            type="button"
            onClick={() => toggleMobileSection("support")}
            aria-expanded={isSupportOpen}
            className="md:hidden w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right font-black text-xs text-[var(--text-primary)] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Headphones size={15} className="text-[var(--accent-blue)] shrink-0" />
              <span>{supportTitle || "مرکز ارتباط و پشتیبانی"}</span>
            </span>
            <ChevronDown
              size={16}
              className={
                "text-[var(--text-secondary)] transition-transform duration-200 shrink-0 " +
                (isSupportOpen ? "rotate-180 text-[var(--accent-blue)]" : "")
              }
            />
          </button>

          {supportTitle && (
            <h4 className="hidden md:block font-black text-sm text-[var(--accent-blue)]">
              {supportTitle}
            </h4>
          )}

          <div
            className={
              (isSupportOpen
                ? "block px-4 pb-4 pt-2.5 border-t border-[var(--card-border)]/70 "
                : "hidden ") + "md:block md:p-0 md:border-0"
            }
          >
            <div className="space-y-2.5 text-[var(--text-secondary)] font-bold">
              {supportPhone && (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--input-bg)] md:bg-white md:dark:bg-slate-900 border border-[var(--card-border)]">
                  <span>تلفن پشتیبانی:</span>
                  <a
                    href={"tel:" + supportPhone}
                    dir="ltr"
                    className="font-mono font-black text-[var(--accent-blue)] hover:underline"
                  >
                    {supportPhone}
                  </a>
                </div>
              )}
              {mobileSupport && (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--input-bg)] md:bg-white md:dark:bg-slate-900 border border-[var(--card-border)]">
                  <span>موبایل / واتساپ:</span>
                  <a
                    href={"tel:" + mobileSupport}
                    dir="ltr"
                    className="font-mono font-black text-emerald-500 hover:underline"
                  >
                    {mobileSupport}
                  </a>
                </div>
              )}
              {supportEmail && (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--input-bg)] md:bg-white md:dark:bg-slate-900 border border-[var(--card-border)]">
                  <span>ایمیل رسمی:</span>
                  <a
                    href={"mailto:" + supportEmail}
                    dir="ltr"
                    className="font-mono text-[11px] text-[var(--text-primary)] hover:underline truncate max-w-[165px]"
                  >
                    {supportEmail}
                  </a>
                </div>
              )}
              {(warehouseAddress || workingHours) && (
                <div className="p-2.5 rounded-xl bg-[var(--input-bg)] md:bg-white md:dark:bg-slate-900 border border-[var(--card-border)] space-y-1">
                  {warehouseAddress && (
                    <div className="text-[var(--text-primary)]">
                      {"📍 نشانی: " + warehouseAddress + (postalCode ? " (کد پستی: " + postalCode + ")" : "")}
                    </div>
                  )}
                  {workingHours && (
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      {"🕒 ساعات کاری: " + workingHours}
                    </div>
                  )}
                  {(legalEntityName || businessRegId) && (
                    <div className="text-[11px] text-[var(--text-secondary)] pt-1 border-t border-[var(--card-border)]">
                      {(legalEntityName ? "🏢 صاحب امتیاز: " + legalEntityName : "") +
                        (legalEntityName && businessRegId ? " • " : "") +
                        (businessRegId ? "شناسه ثبت/صنفی: " + businessRegId : "")}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (colKey === "enamad") {
      return (
        <div
          key="col_enamad"
          className="lg:col-span-2 flex flex-col items-center justify-center space-y-2 pt-1 md:pt-0"
        >
          {enamadEnabled && (
            <div className="p-3 rounded-3xl bg-white dark:bg-slate-900 border border-[var(--card-border)] flex flex-col items-center justify-center shadow-sm">
              <EnamadBadge code={enamadCode} link={enamadLink} />
              <span className="text-[10px] font-bold text-[var(--text-secondary)] mt-1">
                نماد اعتماد الکترونیکی
              </span>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <footer
      className="mt-12 md:mt-16 border-t border-[var(--card-border)] bg-[var(--bg-secondary)] text-[var(--text-primary)] font-sans select-text pb-40 sm:pb-36 md:pb-24 lg:pb-10 transition-colors duration-300"
      dir="rtl"
    >
      <div className={"max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 md:space-y-10 " + pyClass}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 md:gap-8 items-start">
          {columnOrder.map((colKey) => renderColumn(colKey))}
        </div>

        {/* قوانین و تنظیمات کوکی: آکاردئون در موبایل، نوار افقی در دسکتاپ */}
        <div
          className={
            "rounded-2xl md:rounded-none border md:border-0 md:border-t bg-[var(--modal-bg)] md:bg-transparent overflow-hidden md:pt-5 transition-colors " +
            (isLegalOpen ? "border-[var(--accent-blue)]/45 md:border-[var(--card-border)]" : "border-[var(--card-border)]")
          }
        >
          <button
            type="button"
            onClick={() => toggleMobileSection("legal")}
            aria-expanded={isLegalOpen}
            className="md:hidden w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right font-black text-xs text-[var(--text-primary)] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <ShieldCheck size={15} className="text-[var(--accent-blue)] shrink-0" />
              <span>خدمات، قوانین و حریم خصوصی</span>
            </span>
            <ChevronDown
              size={16}
              className={
                "text-[var(--text-secondary)] transition-transform duration-200 shrink-0 " +
                (isLegalOpen ? "rotate-180 text-[var(--accent-blue)]" : "")
              }
            />
          </button>

          <div
            className={
              (isLegalOpen
                ? "flex flex-col px-4 pb-4 pt-3 border-t border-[var(--card-border)]/70 "
                : "hidden ") +
              "md:flex md:flex-row md:flex-wrap md:items-center md:justify-between md:p-0 md:border-0 gap-3 text-[11px] font-bold text-[var(--text-secondary)]"
            }
          >
            <div className="grid grid-cols-2 md:flex md:flex-wrap items-center gap-x-5 gap-y-2.5 md:gap-y-2">
              <Link href="/privacy" className="hover:text-[var(--accent-blue)] transition">
                سیاست حفظ حریم خصوصی
              </Link>
              <Link href="/terms" className="hover:text-[var(--accent-blue)] transition">
                قوانین استفاده از سایت
              </Link>
              <Link href="/refund-policy" className="hover:text-[var(--accent-blue)] transition">
                سیاست بازگشت وجه
              </Link>
              <Link href="/cookie-policy" className="hover:text-[var(--accent-blue)] transition">
                سیاست کوکی‌ها
              </Link>
            </div>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") {
                  window.dispatchEvent(new CustomEvent("axon_open_cookie_settings"));
                }
              }}
              className="self-start md:self-auto px-3 py-1.5 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] text-[var(--text-primary)] cursor-pointer transition"
            >
              🍪 تنظیمات کوکی‌ها
            </button>
          </div>
        </div>

        {copyrightText && (
          <div className="pt-4 md:pt-6 border-t border-[var(--card-border)] flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4 text-center sm:text-right text-[11px] sm:text-xs text-[var(--text-secondary)] font-bold">
            <p>{copyrightText}</p>
            <span className="font-mono text-[10px] sm:text-[11px] text-[var(--accent-blue)]">
              AXON CORE SECURE E-COMMERCE
            </span>
          </div>
        )}
      </div>
    </footer>
  );
}
