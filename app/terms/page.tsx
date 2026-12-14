// File Path: app/terms/page.tsx
import React from "react";
import type { Metadata } from "next";
import LegalDocumentView from "@/components/LegalDocumentView";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "قوانین و مقررات استفاده از سایت | Terms of Service",
  description: "قوانین و شرایط استفاده از خدمات، خرید آنلاین و شرایط سنی کاربران در فروشگاه آکسون کور.",
};

export default async function LegalPage() {
  const row = await getMasterSiteInfoRow().catch(() => null);
  const sys = normalizeSystemSettings(row?.homepage_layout_config || {}, row);
  return <LegalDocumentView docType="terms" initialSettings={sys} />;
}
