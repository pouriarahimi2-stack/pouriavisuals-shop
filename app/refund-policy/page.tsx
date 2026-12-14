// File Path: app/refund-policy/page.tsx
import React from "react";
import type { Metadata } from "next";
import LegalDocumentView from "@/components/LegalDocumentView";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "سیاست بازگشت وجه و مرجوعی کالا | Refund Policy",
  description: "شرایط ۷ روز ضمانت بازگشت کالا و نحوه استرداد وجه به حساب مشتری در فروشگاه آکسون کور.",
};

export default async function LegalPage() {
  const row = await getMasterSiteInfoRow().catch(() => null);
  const sys = normalizeSystemSettings(row?.homepage_layout_config || {}, row);
  return <LegalDocumentView docType="refund" initialSettings={sys} />;
}
