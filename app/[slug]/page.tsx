// File Path: app/[slug]/page.tsx
import React from "react";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseServer";
import ModularPageRenderer from "@/components/modular/ModularPageRenderer";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

interface SlugPageProps {
  params: Promise<{ slug: string }>;
}

const CHROME_BLOCK_TYPES = new Set([
  "HeaderCapsuleBar",
  "GlobalFooterBlock",
  "GlobalHeaderMount",
  "GlobalFooterMount",
]);

function extractPuck(rec: any) {
  if (rec?.puck_data && Array.isArray(rec.puck_data.content)) return rec.puck_data;
  if (rec?.blocks && Array.isArray(rec.blocks.content)) return rec.blocks;
  return null;
}

async function resolveModularPage(cleanSlug: string) {
  const [{ data: dbPage }, siteRow] = await Promise.all([
    supabaseAdmin
      .from("modular_pages")
      .select("*")
      .eq("slug", cleanSlug)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    getMasterSiteInfoRow(),
  ]);

  const backupMap = siteRow?.homepage_layout_config?.modular_pages_map;
  const rawBackup =
    backupMap && typeof backupMap === "object" ? backupMap[cleanSlug] : null;
  const backupPage = rawBackup && !rawBackup._deleted ? rawBackup : null;

  let resolvedPage: any = null;
  if (dbPage && backupPage) {
    const dbTs = new Date(dbPage.updated_at || dbPage.created_at || 0).getTime();
    const mapTs = new Date(backupPage.updated_at || backupPage.created_at || 0).getTime();
    const dbPuck = extractPuck(dbPage);
    const mapPuck = extractPuck(backupPage);
    const preferMap = mapTs >= dbTs || (!dbPuck && Boolean(mapPuck));
    resolvedPage = {
      ...dbPage,
      ...backupPage,
      slug: cleanSlug,
      title: preferMap ? backupPage.title || dbPage.title : dbPage.title || backupPage.title,
      meta_title: backupPage.meta_title || dbPage.meta_title || "",
      meta_description: backupPage.meta_description || dbPage.meta_description || "",
      is_published: preferMap
        ? backupPage.is_published !== false
        : dbPage.is_published !== false,
      puck_data: preferMap ? mapPuck || dbPuck : dbPuck || mapPuck,
    };
  } else if (backupPage) {
    resolvedPage = {
      slug: cleanSlug,
      ...backupPage,
      puck_data: extractPuck(backupPage),
    };
  } else if (dbPage) {
    resolvedPage = {
      ...dbPage,
      slug: cleanSlug,
      puck_data: extractPuck(dbPage),
    };
  }

  return { pageRecord: resolvedPage, siteRow };
}

export async function generateMetadata({
  params,
}: SlugPageProps): Promise<Metadata> {
  const { slug } = await params;
  const cleanSlug = decodeURIComponent(String(slug || ""))
    .trim()
    .toLowerCase();

  const { pageRecord, siteRow } = await resolveModularPage(cleanSlug);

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

  if (!pageRecord || pageRecord.is_published === false) {
    return {
      title: "صفحه مورد نظر یافت نشد",
      robots: { index: false, follow: false },
    };
  }

  const pageTitle = pageRecord.meta_title || pageRecord.title || cleanSlug;
  const pageDesc =
    pageRecord.meta_description || sys.meta_description || sys.description;

  return {
    title: pageTitle,
    description: pageDesc,
    robots: {
      index: allowIndex,
      follow: allowIndex,
      googleBot: { index: allowIndex, follow: allowIndex },
    },
    alternates: {
      canonical: `${baseUrl}/${encodeURIComponent(cleanSlug)}`,
    },
  };
}

export default async function DynamicSlugPage({ params }: SlugPageProps) {
  const { slug } = await params;
  const cleanSlug = decodeURIComponent(String(slug || ""))
    .trim()
    .toLowerCase();

  const { pageRecord } = await resolveModularPage(cleanSlug);

  const blocks = Array.isArray(pageRecord?.puck_data?.content)
    ? pageRecord.puck_data.content.filter(
        (b: any) => !CHROME_BLOCK_TYPES.has(String(b?.type || ""))
      )
    : [];

  if (pageRecord && pageRecord.is_published !== false && blocks.length > 0) {
    return <ModularPageRenderer initialPage={pageRecord} slug={cleanSlug} />;
  }

  notFound();
}
