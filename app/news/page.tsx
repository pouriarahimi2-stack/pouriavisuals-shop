// File Path: app/news/page.tsx
import React from "react";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";
import TechNewsHubClient, { TechNewsItem } from "@/components/TechNewsHubClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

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
    title: "رادار اخبار فناوری، هوش مصنوعی و سخت‌افزار",
    description: `جدیدترین اخبار دنیای تکنولوژی، سخت‌افزار، هوش مصنوعی، گجت‌های هوشمند و نمایشگرها با تحلیل تخصصی در رادار خبری ${siteName}.`,
    robots: {
      index: allowIndex,
      follow: allowIndex,
      googleBot: { index: allowIndex, follow: allowIndex },
    },
    alternates: { canonical: `${baseUrl}/news` },
    openGraph: {
      title: `رادار اخبار فناوری و گجت‌های هوشمند | ${siteName}`,
      description: `پوشش زنده و تحلیلی تازه‌ترین رویدادهای دنیای فناوری در ${siteName}.`,
      url: `${baseUrl}/news`,
      siteName,
      type: "website",
    },
  };
}

export default async function TechNewsHubPage() {
  let initialNews: TechNewsItem[] = [];
  const siteRow = await getMasterSiteInfoRow().catch(() => null);
  const sys = normalizeSystemSettings(
    siteRow?.homepage_layout_config || {},
    siteRow
  );
  const baseUrl = (sys.canonicalBaseUrl || "https://axoncore.ir").replace(
    /\/+$/,
    ""
  );
  const siteName = sys.site_name || "آکسون کور | Axon Core";

  try {
    if (supabaseAdmin) {
      const { data } = await supabaseAdmin
        .from("tech_news")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40);

      if (Array.isArray(data)) {
        const seen = new Set<string>();
        for (const row of data) {
          const key = String(row.title || "").trim().toLowerCase();
          if (!key || seen.has(key)) continue;
          seen.add(key);
          initialNews.push({
            id: String(row.id),
            title: row.title || "خبر فناوری",
            slug: row.slug || String(row.id),
            summary: row.summary || "",
            content: row.content || "",
            category: row.category || "hardware",
            source_name: row.source_name || "AXON RADAR",
            image_url: row.image_url || "/placeholder.png",
            published_at: row.published_at,
            created_at: row.created_at,
          });
        }
      }
    }
  } catch (e) {
    console.error("News SSR fetch error:", e);
  }

  const newsJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `رادار اخبار فناوری ${siteName}`,
    url: `${baseUrl}/news`,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: initialNews.slice(0, 20).map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: `${baseUrl}/news/${encodeURIComponent(item.slug || item.id)}`,
        name: item.title,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(newsJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <TechNewsHubClient initialNews={initialNews} />
    </>
  );
}