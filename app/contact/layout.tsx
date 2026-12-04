// File Path: app/contact/layout.tsx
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
    title: "تماس با پشتیبانی، مشاوره خرید و ثبت تیکت",
    description: `ارتباط مستقیم با کارشناسان پشتیبانی و مشاوره تخصصی پیش از خرید ${siteName} از طریق تلفن، گفتگوی آنلاین و تیکت پیامکی.`,
    robots: {
      index: allowIndex,
      follow: allowIndex,
      googleBot: { index: allowIndex, follow: allowIndex },
    },
    alternates: { canonical: `${baseUrl}/contact` },
    openGraph: {
      title: `مرکز پشتیبانی و ارتباط با ${siteName}`,
      description: `پاسخگویی سریع تلفنی، آنلاین و پیامکی به سوالات و پیگیری سفارشات مشتریان ${siteName}.`,
      url: `${baseUrl}/contact`,
      siteName,
      type: "website",
    },
  };
}

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}