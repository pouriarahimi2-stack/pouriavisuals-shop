// File Path: app/products/page.tsx
import React, { Suspense } from "react";
import { unpackProductRow } from "@/lib/productUnpacker";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";
import ProductsCatalogClient from "@/components/ProductsCatalogClient";

export const revalidate = 60;


export async function generateMetadata({
  searchParams,
}: {
  searchParams?: Promise<{ category?: string }>;
}): Promise<Metadata> {
  const resolvedParams = searchParams ? await searchParams : {};
  const category = String(resolvedParams?.category || "").trim();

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

  const pageTitle = category
    ? `خرید و قیمت انواع ${category} با ضمانت اصالت`
    : "کاتالوگ محصولات، گجت‌های هوشمند و تجهیزات تکنولوژی";
  const pageDesc = category
    ? `مشاهده مشخصات فنی، مقایسه و خرید آنلاین انواع ${category} با تضمین اصالت کالا و ارسال سریع از فروشگاه ${siteName}.`
    : `بررسی تخصصی، مقایسه قیمت و خرید آنلاین جدیدترین کالاهای دیجیتال، گجت‌های هوشمند و لوازم جانبی اورجینال در ${siteName}.`;
  const canonicalUrl = category
    ? `${baseUrl}/products?category=${encodeURIComponent(category)}`
    : `${baseUrl}/products`;

  return {
    title: pageTitle,
    description: pageDesc,
    robots: {
      index: allowIndex,
      follow: allowIndex,
      googleBot: { index: allowIndex, follow: allowIndex },
    },
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${pageTitle} | ${siteName}`,
      description: pageDesc,
      url: canonicalUrl,
      siteName,
      type: "website",
    },
  };
}

export default async function ProductsCatalogPage() {
  let products: any[] = [];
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
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });
      if (Array.isArray(data)) {
        products = data.map((row) => {
          const item = unpackProductRow(row);
          const {
            purchase_price: _p1,
            cost_price: _p2,
            buy_price: _p3,
            wholesale_price: _p4,
            admin_note: _p5,
            internal_note: _p6,
            ...publicItem
          } = item;
          return publicItem;
        });
      }
    }
  } catch (e) {
    console.error("Products SSR fetch error:", e);
  }

  const catalogJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `کاتالوگ محصولات ${siteName}`,
    url: `${baseUrl}/products`,
    numberOfItems: products.length,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: products.slice(0, 30).map((p: any, idx: number) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: `${baseUrl}/products/${encodeURIComponent(String(p.id))}`,
        name: p.title || p.name || "محصول دیجیتال",
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(catalogJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Suspense fallback={<div className="min-h-[70vh]" aria-hidden="true" />}>
        <ProductsCatalogClient initialProducts={products} />
      </Suspense>
    </>
  );
}