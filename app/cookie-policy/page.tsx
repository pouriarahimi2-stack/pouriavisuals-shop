// File Path: app/cookie-policy/page.tsx
import React from "react";
import type { Metadata } from "next";
import LegalDocumentView from "@/components/LegalDocumentView";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "سیاست کوکی‌ها | Cookie Policy",
  description: "توضیحات شفاف درباره کوکی‌های ضروری و تحلیلی و نحوه کنترل رضایت کوکی‌ها در آکسون کور.",
};

export default async function LegalPage() {
  const row = await getMasterSiteInfoRow().catch(() => null);
  const sys = normalizeSystemSettings(row?.homepage_layout_config || {}, row);
  return <LegalDocumentView docType="cookie" initialSettings={sys} />;
}
