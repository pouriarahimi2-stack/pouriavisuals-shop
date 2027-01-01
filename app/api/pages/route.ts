// File Path: app/api/pages/route.ts
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { verifyAdminSession } from "@/lib/authSecurityHelper";
import { getMasterSiteInfoRow, saveMasterSiteInfoRow } from "@/lib/siteInfoPersistence";

export const dynamic = "force-dynamic";

function sanitizeSlug(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "")
    .replace(/[^a-z0-9\u0600-\u06FF-_]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function extractNormalizedPuckData(rec: any): any {
  if (rec?.puck_data && Array.isArray(rec.puck_data.content)) {
    return rec.puck_data;
  }
  if (rec?.blocks && typeof rec.blocks === "object" && Array.isArray(rec.blocks.content)) {
    return rec.blocks;
  }
  return null;
}

function mergePageRecords(dbRec: any, mapRec: any, slugKey?: string): any {
  const cleanMap = mapRec && !mapRec._deleted ? mapRec : null;
  if (!dbRec && !cleanMap) return null;
  if (!dbRec) {
    const puck = extractNormalizedPuckData(cleanMap);
    return {
      slug: slugKey || cleanMap.slug,
      ...cleanMap,
      ...(puck ? { puck_data: puck } : {}),
    };
  }
  if (!cleanMap) {
    const puck = extractNormalizedPuckData(dbRec);
    return {
      ...dbRec,
      ...(puck ? { puck_data: puck } : {}),
    };
  }

  const dbTs = new Date(dbRec.updated_at || dbRec.created_at || 0).getTime();
  const mapTs = new Date(cleanMap.updated_at || cleanMap.created_at || 0).getTime();
  const dbPuck = extractNormalizedPuckData(dbRec);
  const mapPuck = extractNormalizedPuckData(cleanMap);
  const preferMap = mapTs >= dbTs || (!dbPuck && Boolean(mapPuck));

  return {
    ...dbRec,
    ...cleanMap,
    id: dbRec.id || cleanMap.id,
    slug: cleanMap.slug || dbRec.slug || slugKey,
    title: preferMap ? cleanMap.title || dbRec.title : dbRec.title || cleanMap.title,
    meta_title: cleanMap.meta_title ?? dbRec.meta_title ?? "",
    meta_description: cleanMap.meta_description ?? dbRec.meta_description ?? "",
    override_default:
      typeof cleanMap.override_default === "boolean"
        ? cleanMap.override_default
        : Boolean(dbRec.override_default),
    is_published: preferMap
      ? cleanMap.is_published !== false
      : dbRec.is_published !== false,
    puck_data: (preferMap ? mapPuck || dbPuck : dbPuck || mapPuck) || { content: [], root: {} },
    updated_at: mapTs >= dbTs ? cleanMap.updated_at : dbRec.updated_at,
  };
}

function triggerPageRevalidate(cleanSlug: string) {
  try {
    revalidatePath("/");
    revalidatePath("/sitemap.xml");
    if (cleanSlug && cleanSlug !== "home") {
      revalidatePath("/" + cleanSlug);
      revalidatePath("/[slug]", "page");
    }
  } catch {}
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawSlug = searchParams.get("slug");
    const id = searchParams.get("id");

    const [session, siteRow] = await Promise.all([
      verifyAdminSession(req).catch(() => null),
      getMasterSiteInfoRow(),
    ]);
    const isAdmin = Boolean(session);
    const backupMap: Record<string, any> =
      siteRow?.homepage_layout_config?.modular_pages_map || {};

    if (rawSlug || id) {
      const cleanSlug = rawSlug ? sanitizeSlug(rawSlug) : "";
      let query = supabaseAdmin.from("modular_pages").select("*");
      if (
        id &&
        !id.startsWith("core_") &&
        !id.startsWith("page_") &&
        !id.startsWith("camp_") &&
        !id.startsWith("mod_")
      ) {
        query = query.eq("id", id);
      } else if (cleanSlug) {
        query = query.eq("slug", cleanSlug);
      }

      const { data: dbPage } = await query
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const resolvedSlug = cleanSlug || String(dbPage?.slug || "");
      let resolvedPage = mergePageRecords(
        dbPage,
        resolvedSlug ? backupMap[resolvedSlug] : null,
        resolvedSlug
      );

      if (resolvedPage && !isAdmin && resolvedPage.is_published === false) {
        resolvedPage = null;
      }

      return NextResponse.json(
        { success: true, page: resolvedPage, data: resolvedPage },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    const { data: dbPages } = await supabaseAdmin
      .from("modular_pages")
      .select("*")
      .order("created_at", { ascending: false });

    const dbBySlug = new Map<string, any>();
    (dbPages || []).forEach((p: any) => {
      const s = sanitizeSlug(p?.slug || "");
      if (s && !dbBySlug.has(s)) dbBySlug.set(s, p);
    });

    const allSlugs = new Set<string>([
      ...Array.from(dbBySlug.keys()),
      ...Object.keys(backupMap).map((k) => sanitizeSlug(k)).filter(Boolean),
    ]);

    const pagesList: any[] = [];
    for (const slugKey of allSlugs) {
      const mapEntry = backupMap[slugKey];
      if (mapEntry && mapEntry._deleted) continue;
      const merged = mergePageRecords(dbBySlug.get(slugKey), mapEntry, slugKey);
      if (!merged) continue;
      if (!isAdmin && merged.is_published === false) continue;
      pagesList.push(merged);
    }

    pagesList.sort((a, b) => {
      const ta = new Date(a.updated_at || a.created_at || 0).getTime();
      const tb = new Date(b.updated_at || b.created_at || 0).getTime();
      return tb - ta;
    });

    return NextResponse.json(
      { success: true, pages: pagesList, data: pagesList },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session: any = await verifyAdminSession(req);
    if (!session) {
      return NextResponse.json({ success: false, message: "دسترسی غیرمجاز." }, { status: 401 });
    }
    if (String(session.role || "").toLowerCase() === "viewer_reporter") {
      return NextResponse.json(
        { success: false, message: "⛔ نقش بیننده مجاز به ویرایش یا ایجاد صفحه نیست." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const title = String(body.title || body.slug || "").trim();
    const rawSlug = String(body.slug || title).trim();

    if (!title || !rawSlug) {
      return NextResponse.json(
        { success: false, message: "عنوان و نامک (Slug) صفحه الزامی هستند." },
        { status: 400 }
      );
    }

    const cleanSlug = sanitizeSlug(rawSlug) || "home";
    const nowIso = new Date().toISOString();
    const metaTitle = String(body.meta_title || "").trim();
    const metaDescription = String(body.meta_description || "").trim();
    const isPublished = body.is_published !== false;
    const overrideDefault = Boolean(body.override_default);
    const puckData = body.puck_data || body.data || { content: [], root: {} };

    const dbPayloadPrimary = {
      title,
      slug: cleanSlug,
      puck_data: puckData,
      meta_description: metaDescription,
      is_published: isPublished,
      updated_at: nowIso,
    };

    const dbPayloadFallback = {
      title,
      slug: cleanSlug,
      blocks: puckData,
      meta_description: metaDescription,
      is_published: isPublished,
      updated_at: nowIso,
    };

    let existingId: string | null = null;
    if (
      body.id &&
      !String(body.id).startsWith("core_") &&
      !String(body.id).startsWith("page_") &&
      !String(body.id).startsWith("camp_") &&
      !String(body.id).startsWith("mod_")
    ) {
      existingId = String(body.id);
    } else {
      const { data: existingBySlug } = await supabaseAdmin
        .from("modular_pages")
        .select("id")
        .eq("slug", cleanSlug)
        .limit(1)
        .maybeSingle();
      if (existingBySlug?.id) {
        existingId = String(existingBySlug.id);
      }
    }

    let savedRecord: any = null;
    if (existingId) {
      const { data: u1, error: e1 } = await supabaseAdmin
        .from("modular_pages")
        .update(dbPayloadPrimary)
        .eq("id", existingId)
        .select()
        .maybeSingle();
      if (!e1 && u1) {
        savedRecord = u1;
      } else {
        const { data: u2 } = await supabaseAdmin
          .from("modular_pages")
          .update(dbPayloadFallback)
          .eq("id", existingId)
          .select()
          .maybeSingle();
        if (u2) savedRecord = u2;
      }
    } else {
      const { data: i1, error: e1 } = await supabaseAdmin
        .from("modular_pages")
        .insert([{ ...dbPayloadPrimary, created_at: nowIso }])
        .select()
        .maybeSingle();
      if (!e1 && i1) {
        savedRecord = i1;
      } else {
        const { data: i2 } = await supabaseAdmin
          .from("modular_pages")
          .insert([{ ...dbPayloadFallback, created_at: nowIso }])
          .select()
          .maybeSingle();
        if (i2) savedRecord = i2;
      }
    }

    const canonicalRecord = {
      id: savedRecord?.id || existingId || "mod_" + cleanSlug,
      title,
      slug: cleanSlug,
      meta_title: metaTitle,
      meta_description: metaDescription,
      puck_data: puckData,
      is_published: isPublished,
      override_default: overrideDefault,
      updated_at: nowIso,
      created_at: savedRecord?.created_at || nowIso,
      _deleted: false,
    };

    try {
      const siteRow = await getMasterSiteInfoRow();
      const layoutCfg = siteRow?.homepage_layout_config || {};
      const map = { ...(layoutCfg.modular_pages_map || {}) };
      canonicalRecord.created_at =
        savedRecord?.created_at || map[cleanSlug]?.created_at || nowIso;
      map[cleanSlug] = canonicalRecord;
      await saveMasterSiteInfoRow(siteRow, { ...layoutCfg, modular_pages_map: map }, {});
    } catch {}

    triggerPageRevalidate(cleanSlug);

    return NextResponse.json(
      {
        success: true,
        message: existingId
          ? "✓ صفحه با موفقیت به‌روزرسانی و منتشر شد."
          : "✓ صفحه جدید با موفقیت ایجاد و ذخیره شد.",
        page: canonicalRecord,
        data: canonicalRecord,
      },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  return POST(req);
}

export async function PATCH(req: NextRequest) {
  return POST(req);
}

export async function DELETE(req: NextRequest) {
  try {
    const session: any = await verifyAdminSession(req);
    if (!session) {
      return NextResponse.json({ success: false, message: "دسترسی غیرمجاز." }, { status: 401 });
    }
    if (String(session.role || "").toLowerCase() === "viewer_reporter") {
      return NextResponse.json(
        { success: false, message: "⛔ نقش بیننده مجاز به حذف صفحه نیست." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const slug = searchParams.get("slug");

    if (!id && !slug) {
      return NextResponse.json(
        { success: false, message: "شناسه یا نامک صفحه الزامی است." },
        { status: 400 }
      );
    }

    if (
      id &&
      !id.startsWith("core_") &&
      !id.startsWith("page_") &&
      !id.startsWith("camp_") &&
      !id.startsWith("mod_")
    ) {
      await supabaseAdmin.from("modular_pages").delete().eq("id", id);
    }

    const cleanSlug = slug ? sanitizeSlug(slug) : "";
    if (cleanSlug) {
      await supabaseAdmin.from("modular_pages").delete().eq("slug", cleanSlug);
      try {
        const siteRow = await getMasterSiteInfoRow();
        const layoutCfg = siteRow?.homepage_layout_config || {};
        if (layoutCfg.modular_pages_map && layoutCfg.modular_pages_map[cleanSlug]) {
          const map = { ...layoutCfg.modular_pages_map };
          delete map[cleanSlug];
          await saveMasterSiteInfoRow(siteRow, { ...layoutCfg, modular_pages_map: map }, {});
        }
      } catch {}
      triggerPageRevalidate(cleanSlug);
    }

    return NextResponse.json(
      { success: true, message: "✓ صفحه با موفقیت حذف / به حالت پیش‌فرض بازگردانی شد." },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
