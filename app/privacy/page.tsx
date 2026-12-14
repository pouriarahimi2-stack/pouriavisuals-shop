// File Path: app/privacy/page.tsx
import React from "react";
import type { Metadata } from "next";
import LegalDocumentView from "@/components/LegalDocumentView";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "سیاست حفظ حریم خصوصی | Privacy Policy",
  description: "سیاست حفظ حریم خصوصی کاربران، نحوه حفاظت از داده‌های شخصی و حق حذف اطلاعات در فروشگاه آکسون کور.",
};

export default async function LegalPage() {
  const row = await getMasterSiteInfoRow().catch(() => null);
  const sys = normalizeSystemSettings(row?.homepage_layout_config || {}, row);
  return <LegalDocumentView docType="privacy" initialSettings={sys} />;
}
