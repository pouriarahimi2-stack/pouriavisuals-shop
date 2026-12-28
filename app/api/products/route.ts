// File Path: app/api/products/route.ts
import { unstable_cache } from "next/cache";
import { revalidateStorefront, PRODUCTS_CACHE_TAG } from "@/lib/revalidateStore";
import { COOKIE_NAME } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { verifyAdminSession } from "@/lib/authSecurityHelper";
import { unpackProductRow, packProductDescription } from "@/lib/productUnpacker";
import { triggerBackInStockNotifications } from "@/lib/backInStockService";
import { releaseExpiredPendingOrders } from "@/lib/inventoryReleaser";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function filterRealUrls(arr: unknown[]): string[] {
  return arr
    .map((x) => String(x || "").trim())
    .filter((s) => {
      if (!s) return false;
      if (s.startsWith("data:")) return false;
      if (s.length > 600 && !s.includes("/")) return false;
      return true;
    });
}

const NOCACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
};

const PRIVATE_NOCACHE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
};

const PUBLIC_CDN_HEADERS = {
  "Cache-Control": "public, max-age=0, must-revalidate, s-maxage=30, stale-while-revalidate=60",
  "CDN-Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
};

let lastExpiredSweepAt = 0;
const EXPIRED_SWEEP_INTERVAL_MS = 120_000;

function maybeReleaseExpiredOrders() {
  const now = Date.now();
  if (now - lastExpiredSweepAt > EXPIRED_SWEEP_INTERVAL_MS) {
    lastExpiredSweepAt = now;
    releaseExpiredPendingOrders({ maxAgeMinutes: 15 }).catch(() => {});
  }
}

function toPublicProductItem(item: Record<string, any>) {
  return {
    id: item.id,
    title: item.title,
    name: item.name,
    ...(item.slug !== undefined ? { slug: item.slug } : {}),
    sku: item.sku,
    brand: item.brand,
    category: item.category,
    price: item.price,
    discount_price: item.discount_price,
    discountPrice: item.discountPrice,
    stock: item.stock,
    is_available: item.is_available,
    isAvailable: item.isAvailable,
    image: item.image,
    image_url: item.image_url,
    images: item.images,
    description: item.description,
    short_description: item.short_description,
    warranty: item.warranty,
    meta_title: item.meta_title,
    meta_description: item.meta_description,
    specs: item.specs,
    color_options: item.color_options,
    shipping_type: item.shipping_type,
    ...(item.variants !== undefined ? { variants: item.variants } : {}),
    ...(item.tags !== undefined ? { tags: item.tags } : {}),
    ...(item.is_featured !== undefined ? { is_featured: item.is_featured } : {}),
    ...(item.featured !== undefined ? { featured: item.featured } : {}),
    ...(item.rating !== undefined ? { rating: item.rating } : {}),
    ...(item.reviews_count !== undefined ? { reviews_count: item.reviews_count } : {}),
    ...(item.created_at !== undefined ? { created_at: item.created_at } : {}),
    ...(item.updated_at !== undefined ? { updated_at: item.updated_at } : {}),
  };
}

async function fetchPublicProductsFromDb(): Promise<Record<string, any>[]> {
  const { data, error } = await supabaseAdmin
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data || []).map((row) => toPublicProductItem(unpackProductRow(row)));
}

const getCachedPublicProducts = unstable_cache(
  async () => fetchPublicProductsFromDb(),
  ["public-products-v1"],
  {
    revalidate: 60,
    tags: [PRODUCTS_CACHE_TAG],
  }
);

export async function GET(req: NextRequest) {
  try {
    maybeReleaseExpiredOrders();

    const hasAdminCookie = Boolean(
      req.cookies.get(COOKIE_NAME)?.value ||
        req.cookies.get("axon_admin_session")?.value
    );

    if (hasAdminCookie) {
      const adminSession = await verifyAdminSession(req).catch(() => null);
      if (adminSession) {
        const { data, error } = await supabaseAdmin
          .from("products")
          .select("*")
          .order("created_at", { ascending: false });

        if (error) throw error;
        const unpackedAdmin = (data || []).map((row) => unpackProductRow(row));
        return NextResponse.json(
          { success: true, data: unpackedAdmin, products: unpackedAdmin },
          { headers: PRIVATE_NOCACHE_HEADERS }
        );
      }
    }

    const bypassEdge =
      req.nextUrl.searchParams.has("fresh") || req.nextUrl.searchParams.has("t");
    const publicProducts = await getCachedPublicProducts();

    return NextResponse.json(
      { success: true, data: publicProducts },
      { headers: bypassEdge ? NOCACHE_HEADERS : PUBLIC_CDN_HEADERS }
    );
  } catch (err: any) {
    console.error("[GET /api/products]", err);
    return NextResponse.json(
      { success: false, data: [], products: [], message: "خطا در دریافت لیست محصولات." },
      { status: 500, headers: NOCACHE_HEADERS }
    );
  }
}

async function _orig_POST(req: NextRequest) {
  try {
    if (!(await verifyAdminSession(req))) {
      return NextResponse.json({ success: false, message: "دسترسی غیرمجاز." }, { status: 401 });
    }

    let body: Record<string, any>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ success: false, message: "JSON payload نامعتبر است." }, { status: 400 });
    }

    const cleanTitle = String(body.title || body.name || "").trim();
    if (!cleanTitle) {
      return NextResponse.json({ success: false, message: "عنوان کالا الزامی است." }, { status: 400 });
    }

    const rawId = String(body.id || "").trim();
    const productId = UUID_REGEX.test(rawId) ? rawId : randomUUID();

    const rawImages = Array.isArray(body.images)
      ? filterRealUrls(body.images)
      : [];

    const primaryImageRaw = String(body.image || body.image_url || rawImages[0] || "").trim();
    const primaryImage = primaryImageRaw.startsWith("data:")
      ? (rawImages[0] || "/placeholder.png")
      : (primaryImageRaw || "/placeholder.png");

    const imagesList = Array.from(new Set([primaryImage, ...rawImages].filter(Boolean)));

    const basePrice = Math.max(0, Number(body.price || 0));
    const rawDiscountPrice =
      body.discountPrice && Number(body.discountPrice) > 0
        ? Number(body.discountPrice)
        : body.discount_price && Number(body.discount_price) > 0
        ? Number(body.discount_price)
        : null;

    const discountPrice =
      rawDiscountPrice !== null && (basePrice === 0 || rawDiscountPrice < basePrice)
        ? rawDiscountPrice
        : null;

    const effectivePrice = discountPrice && discountPrice < basePrice ? discountPrice : basePrice;
    const purchasePrice =
      body.purchase_price !== undefined && body.purchase_price !== "" && Number(body.purchase_price) >= 0
        ? Number(body.purchase_price)
        : Math.round(effectivePrice * 0.7);

    const numericStock = body.stock !== undefined ? Math.max(0, Number(body.stock)) : 10;

    const cleanDesc = String(body.description || "")
      .replace(/<!--MEDIA_METADATA:[\s\S]*?-->/g, "")
      .trim();

    const cleanWarranty = String(body.warranty ?? "")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();

    const cleanBrand = String(body.brand ?? "")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();

    const cleanColorOptions = Array.isArray(body.color_options)
      ? body.color_options.filter(
          (co: any) => co && typeof co.name === "string" && typeof co.hex === "string"
        )
      : [];

    const mediaMeta: Record<string, unknown> = {
      images: imagesList,
      specs: typeof body.specs === "object" && body.specs ? body.specs : {},
      warranty: cleanWarranty,
      sku: String(body.sku || "SKU-" + productId.slice(-6).toUpperCase()).trim(),
      brand: cleanBrand,
      purchase_price: purchasePrice,
      discount_price: discountPrice,
      color_options: cleanColorOptions,
      meta_title: String(body.meta_title || cleanTitle).trim(),
      meta_description: String(body.meta_description || cleanDesc.slice(0, 155)).trim(),
      short_description: String(body.short_description || cleanDesc.slice(0, 140)).trim(),
    };

    const packagedDescription = packProductDescription(cleanDesc, mediaMeta);

    const safePayload: Record<string, any> = {
      id: productId,
      title: cleanTitle,
      name: cleanTitle,
      category: String(body.category || "کالای دیجیتال").trim(),
      price: basePrice,
      discount_price: discountPrice,
      stock: numericStock,
      is_available: body.is_available !== undefined ? Boolean(body.is_available) : numericStock > 0,
      image_url: primaryImage,
      description: packagedDescription,
      color_options: cleanColorOptions,
      updated_at: new Date().toISOString(),
      discount_start_date:
        typeof body !== "undefined" && body.discount_start_date
          ? new Date(body.discount_start_date).toISOString()
          : undefined,
      discount_end_date:
        typeof body !== "undefined" && body.discount_end_date
          ? new Date(body.discount_end_date).toISOString()
          : undefined,
      media_gallery:
        typeof body !== "undefined" && Array.isArray(body.media_gallery)
          ? body.media_gallery
          : undefined,
      specs_jsonb:
        typeof body !== "undefined" && typeof body.specs === "object"
          ? body.specs
          : undefined,
      purchase_price: purchasePrice,
      shipping_type: (() => {
        const stMap: Record<string, "post" | "tipax" | "both"> = {
          post: "post",
          tipax: "tipax",
          both: "both",
          "فقط پست": "post",
          پست: "post",
          "فقط تیپاکس": "tipax",
          تیپاکس: "tipax",
          "پست و تیپاکس": "both",
          "هر دو": "both",
        };
        return stMap[String(body.shipping_type || "").trim()] || "both";
      })(),
    };

    const { data: existing } = await supabaseAdmin
      .from("products")
      .select("id, stock")
      .eq("id", productId)
      .maybeSingle();

    let savedRecord: any = null;

    if (existing) {
      const prevStock = Math.max(0, Number(existing.stock || 0));
      const { data, error } = await supabaseAdmin
        .from("products")
        .update(safePayload)
        .eq("id", productId)
        .select()
        .single();
      if (error) {
        console.error("[POST /api/products UPDATE]", JSON.stringify(error));
        throw new Error(error.message || "خطا در به‌روزرسانی محصول");
      }
      savedRecord = data;

      if (prevStock <= 0 && numericStock > 0) {
        await triggerBackInStockNotifications(
          productId,
          cleanTitle,
          numericStock
        );
      }
    } else {
      safePayload.created_at = new Date().toISOString();
      const { data, error } = await supabaseAdmin
        .from("products")
        .insert([safePayload])
        .select()
        .single();
      if (error) {
        console.error("[POST /api/products INSERT]", JSON.stringify(error));
        throw new Error(error.message || "خطا در ثبت محصول جدید");
      }
      savedRecord = data;
    }

    const unpacked = unpackProductRow(savedRecord);
    return NextResponse.json({
      success: true,
      data: unpacked,
      product: unpacked,
      message: "✓ محصول با موفقیت در کاتالوگ و انبار ذخیره شد.",
    });
  } catch (err: any) {
    console.error("[POST /api/products CATCH]", err?.message, err?.stack);
    return NextResponse.json(
      { success: false, message: err?.message || "خطای سرور داخلی" },
      { status: 500 }
    );
  }
}

async function _orig_PUT(req: NextRequest) {
  return POST(req);
}

async function _orig_DELETE(req: NextRequest) {
  try {
    if (!(await verifyAdminSession(req))) {
      return NextResponse.json({ success: false, message: "دسترسی غیرمجاز." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, message: "شناسه کالا الزامی است." }, { status: 400 });
    }

    const { error } = await supabaseAdmin.from("products").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({ success: true, message: "کالا با موفقیت از کاتالوگ حذف شد." });
  } catch (err: any) {
    console.error("[DELETE /api/products]", err?.message);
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
