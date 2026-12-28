// File Path: app/api/categories/route.ts
import { unstable_cache } from "next/cache";
import { revalidateStorefront, CATEGORIES_CACHE_TAG, PRODUCTS_CACHE_TAG } from "@/lib/revalidateStore";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { verifyAdminSession } from "@/lib/authSecurityHelper";

export const dynamic = "force-dynamic";

function makeCategorySlug(input: string): string {
  return String(input || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const NOCACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
};

const PUBLIC_CDN_HEADERS = {
  "Cache-Control": "public, max-age=0, must-revalidate, s-maxage=60, stale-while-revalidate=120",
  "CDN-Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
};

async function fetchCategoriesFromDb(): Promise<any[]> {
  const [{ data: categories, error }, { data: prodRows }] = await Promise.all([
    supabaseAdmin.from("categories").select("*").order("created_at", { ascending: true }),
    supabaseAdmin.from("products").select("category"),
  ]);

  if (error) {
    console.warn("Categories table warning:", error.message);
  }

  const combined: any[] = Array.isArray(categories)
    ? categories.map((c: any) => ({
        id: c.id,
        name: c.name || c.title || "",
        title: c.title || c.name || "",
        slug: c.slug || makeCategorySlug(String(c.name || c.title || "")) || "category",
        description: c.description ?? null,
        icon: c.icon || "📁",
        ...(c.image_url !== undefined ? { image_url: c.image_url } : {}),
        ...(c.sort_order !== undefined ? { sort_order: c.sort_order } : {}),
        is_active: c.is_active !== false,
        ...(c.created_at !== undefined ? { created_at: c.created_at } : {}),
      }))
    : [];
  const seenNames = new Set<string>(
    combined.map((c: any) => String(c.name || c.title || "").trim())
  );

  // ادغام خودکار دسته‌بندی‌های ثبت‌شده روی کالاهای کاتالوگ
  (prodRows || []).forEach((row: any) => {
    const catName = String(row?.category || "").trim();
    if (catName && !seenNames.has(catName)) {
      seenNames.add(catName);
      const slug = makeCategorySlug(catName) || "category";
      combined.push({
        id: "cat_" + slug,
        name: catName,
        title: catName,
        slug,
        description: null,
        icon: "📁",
        is_active: true,
      });
    }
  });

  return combined;
}

const getCachedPublicCategories = unstable_cache(
  async () => fetchCategoriesFromDb(),
  ["public-categories-v1"],
  {
    revalidate: 120,
    tags: [CATEGORIES_CACHE_TAG, PRODUCTS_CACHE_TAG],
  }
);

export async function GET(req: NextRequest) {
  try {
    const bypassEdge =
      req.nextUrl.searchParams.has("fresh") || req.nextUrl.searchParams.has("t");
    const combined = await getCachedPublicCategories();

    return NextResponse.json(
      {
        success: true,
        categories: combined,
        data: combined,
      },
      { headers: bypassEdge ? NOCACHE_HEADERS : PUBLIC_CDN_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { success: false, message: "خطا در دریافت دسته‌بندی‌ها." },
      { status: 500, headers: NOCACHE_HEADERS }
    );
  }
}

async function _orig_POST(req: NextRequest) {
  try {
    const session = await verifyAdminSession(req);
    if (!session) {
      return NextResponse.json({ success: false, message: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const body = await req.json();
    const name = String(body.name || body.title || "").trim();

    if (!name) {
      return NextResponse.json(
        { success: false, message: "نام دسته‌بندی الزامی است." },
        { status: 400 }
      );
    }

    const slug = makeCategorySlug(body.slug || name);

    const payload = {
      name,
      title: name,
      slug,
      description: body.description ? String(body.description).trim() : null,
      icon: body.icon || "📁",
      is_active: body.is_active !== false,
      updated_at: new Date().toISOString(),
    };

    if (body.id && !String(body.id).startsWith("cat_")) {
      const { data: updated, error } = await supabaseAdmin
        .from("categories")
        .update(payload)
        .eq("id", body.id)
        .select()
        .single();

      if (error) throw error;
      return NextResponse.json({
        success: true,
        message: "دسته‌بندی با موفقیت به‌روزرسانی شد.",
        category: updated,
        data: updated,
      });
    } else {
      const { data: inserted, error } = await supabaseAdmin
        .from("categories")
        .insert([{ ...payload, created_at: new Date().toISOString() }])
        .select()
        .single();

      if (error) throw error;
      return NextResponse.json({
        success: true,
        message: "دسته‌‌بندی جدید با موفقیت ایجاد شد.",
        category: inserted,
        data: inserted,
      });
    }
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

async function _orig_PUT(req: NextRequest) {
  return POST(req);
}

async function _orig_DELETE(req: NextRequest) {
  try {
    const session = await verifyAdminSession(req);
    if (!session) {
      return NextResponse.json({ success: false, message: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, message: "شناسه دسته‌بندی الزامی است." },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin.from("categories").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({ success: true, message: "دسته‌بندی با موفقیت حذف شد." });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(...args: Parameters<typeof _orig_POST>) {
  const res = await _orig_POST(...args);
  if (res && res.status >= 200 && res.status < 300) {
    revalidateStorefront("products");
  }
  return res;
}

export async function PUT(...args: Parameters<typeof _orig_PUT>) {
  const res = await _orig_PUT(...args);
  if (res && res.status >= 200 && res.status < 300) {
    revalidateStorefront("products");
  }
  return res;
}

export async function DELETE(...args: Parameters<typeof _orig_DELETE>) {
  const res = await _orig_DELETE(...args);
  if (res && res.status >= 200 && res.status < 300) {
    revalidateStorefront("products");
  }
  return res;
}
