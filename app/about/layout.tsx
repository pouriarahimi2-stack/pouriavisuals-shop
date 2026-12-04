// File Path: app/about/layout.tsx
import React from "react";
import type { Metadata } from "next";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";

export async function generateMetadata(): Promise<Metadata> {
  const siteRow = await getMasterSiteInfoRow().catch(() => null);
  const sys = normalizeSystemSettings(
    siteRow?.homepage_layout_config || {},
    siteRow
  );
  const baseUrl = (sys.canonicalBaseUrl || "https://axoncore.ir").replace(
    /\/+$/,
    ""
  );
  const siteName = sys.site_name || "آکسون کور";
  const allowIndex = !sys.noIndex;

  return {
    title: "درباره ما، تضمین اصالت کالا و مجوزهای رسمی",
    description: `آشنایی با فروشگاه ${siteName}، تعهد تضمین ۱۰۰٪ اصالت فیزیکی کالا، ارسال سریع سراسری و پشتیبانی تخصصی تجهیزات تکنولوژی.`,
    robots: {
      index: allowIndex,
      follow: allowIndex,
      googleBot: { index: allowIndex, follow: allowIndex },
    },
    alternates: { canonical: `${baseUrl}/about` },
    openGraph: {
      title: `درباره ${siteName} | تضمین اصالت کالا`,
      description: `مرجع تخصصی عرضه تجهیزات تکنولوژی، لوازم جانبی اورجینال و گجت‌های هوشمند با تضمین اصالت.`,
      url: `${baseUrl}/about`,
      siteName,
      type: "website",
    },
  };
}

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}