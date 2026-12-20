// File Path: app/api/reviews/route.ts
import { NextRequest, NextResponse } from "next/server";
import { normalizeSystemSettings } from "@/lib/systemSettings";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { sanitizeInput } from "@/lib/validationGuard";
import { getMasterSiteInfoRow, saveMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { rateLimiter } from "@/lib/rateLimiter";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

function normalizeReviewItem(r: any, metaMap: Map<string, any>) {
  const id = String(r.id);
  const meta = metaMap.get(id) || {};
  const isApproved =
    meta.is_approved !== undefined
      ? Boolean(meta.is_approved)
      : r.is_approved !== undefined
      ? Boolean(r.is_approved)
      : r.status !== "rejected" && r.status !== "pending";

  return {
    id,
    product_id: String(r.product_id || meta.product_id || ""),
    user_name: r.user_name || r.author_name || meta.user_name || "خریدار محصول",
    author_name: r.author_name || r.user_name || meta.user_name || "خریدار محصول",
    rating: Math.max(1, Math.min(5, Number(r.rating ?? meta.rating ?? 5))),
    comment: r.comment || r.content || r.body || meta.comment || "",
    admin_reply: r.admin_reply || meta.admin_reply || "",
    is_approved: isApproved,
    status: isApproved ? "approved" : "pending",
    created_at: r.created_at || meta.created_at || new Date().toISOString(),
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = (
      searchParams.get("productId") ||
      searchParams.get("product_id") ||
      ""
    ).trim();

    let q1 = supabaseAdmin.from("reviews").select("*").order("created_at", { ascending: false }).limit(300);
    let q2 = supabaseAdmin.from("product_reviews").select("*").order("created_at", { ascending: false }).limit(300);
    if (productId && productId !== "default") {
      q1 = q1.eq("product_id", productId);
      q2 = q2.eq("product_id", productId);
    }
    const [r1, r2, siteRow] = await Promise.all([q1, q2, getMasterSiteInfoRow()]);

    const layoutCfg = siteRow?.homepage_layout_config || {};
    const storedMetaList: any[] = Array.isArray(layoutCfg.reviews_metadata_store)
      ? layoutCfg.reviews_metadata_store
      : [];
    const metaMap = new Map<string, any>();
    for (const m of storedMetaList) {
      if (m && m.id) metaMap.set(String(m.id), m);
    }

    const combinedMap = new Map<string, any>();
    for (const item of [...(r1.data || []), ...(r2.data || []), ...storedMetaList]) {
      if (!item || !item.id) continue;
      const norm = normalizeReviewItem(item, metaMap);
      if (!norm.comment) continue;
      combinedMap.set(norm.id, norm);
    }

    let allReviews = Array.from(combinedMap.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    if (productId && productId !== "default") {
      allReviews = allReviews.filter(
        (r) => String(r.product_id) === String(productId)
      );
    }

    const approvedList = allReviews.filter((r) => r.is_approved !== false);

    const totalCount = approvedList.length;
    const satisfiedCount = approvedList.filter(
      (r) => Number(r.rating || 5) >= 4
    ).length;
    const satisfactionPercent =
      totalCount > 0 ? Math.round((satisfiedCount / totalCount) * 100) : 0;
    const averageRating =
      totalCount > 0
        ? Number(
            (
              approvedList.reduce(
                (acc: number, r: any) => acc + Number(r.rating || 5),
                0
              ) / totalCount
            ).toFixed(1)
          )
        : 0;

    return NextResponse.json(
      {
        success: true,
        reviews: approvedList,
        data: approvedList,
        stats: {
          totalCount,
          satisfiedCount,
          satisfactionPercent,
          averageRating,
        },
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err: any) {
    return NextResponse.json({
      success: true,
      reviews: [],
      data: [],
      stats: {
        totalCount: 0,
        satisfiedCount: 0,
        satisfactionPercent: 0,
        averageRating: 0,
      },
      message: err.message,
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
    const rateCheck = await rateLimiter.checkLimit(
      clientIp,
      "submit_product_review",
      5,
      10
    );

    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "تعداد ارسال دیدگاه بیش از حد مجاز است. لطفاً دقایقی دیگر تلاش کنید.",
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const productId = String(body.product_id || body.productId || "").trim();
    const userName = sanitizeInput(
      body.user_name || body.author_name || body.name || "خریدار محصول"
    );
    const comment = sanitizeInput(body.comment || body.content || body.body || "");
    const rating = Math.max(1, Math.min(5, Number(body.rating || 5)));

    if (!productId || !comment || comment.length < 3) {
      return NextResponse.json(
        {
          success: false,
          message: "لطفاً متن دیدگاه خود را به صورت کامل وارد کنید (حداقل ۳ کاراکتر).",
        },
        { status: 400 }
      );
    }

    const siteRow = await getMasterSiteInfoRow().catch(() => null);
    const sys = normalizeSystemSettings(siteRow?.homepage_layout_config || {}, siteRow);
    if (!sys.reviewsEnabled) {
      return NextResponse.json(
        { success: false, message: "ثبت دیدگاه جدید در حال حاضر توسط مدیریت غیرفعال است." },
        { status: 403 }
      );
    }
    const autoApprove = sys.reviewsAutoApprove !== false;
    const reviewStatus = autoApprove ? "approved" : "pending";

    const reviewId = randomUUID();
    const nowIso = new Date().toISOString();

    const fullPayload = {
      id: reviewId,
      product_id: productId,
      user_name: userName,
      rating,
      comment,
      is_approved: autoApprove,
      status: reviewStatus,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const minimalPayload = {
      id: reviewId,
      product_id: productId,
      user_name: userName,
      rating,
      comment,
      created_at: nowIso,
    };

    const { error: err1 } = await supabaseAdmin.from("reviews").insert([fullPayload]);
    if (err1) {
      await supabaseAdmin.from("reviews").insert([minimalPayload]);
    }

    const { error: err2 } = await supabaseAdmin
      .from("product_reviews")
      .insert([minimalPayload]);
    if (err2) {
      await supabaseAdmin.from("product_reviews").insert([fullPayload]);
    }

    try {
      const layoutCfg = siteRow?.homepage_layout_config || {};
      const list = Array.isArray(layoutCfg.reviews_metadata_store)
        ? layoutCfg.reviews_metadata_store
        : [];
      list.unshift({
        ...fullPayload,
        admin_reply: "",
      });
      await saveMasterSiteInfoRow(
        siteRow,
        {
          ...layoutCfg,
          reviews_metadata_store: list.slice(0, 500),
        },
        {}
      );
    } catch {}

    return NextResponse.json({
      success: true,
      pendingModeration: !autoApprove,
      review: fullPayload,
      message: autoApprove
        ? "✓ دیدگاه و امتیاز شما با موفقیت ثبت شد و زیر محصول نمایش داده می‌شود."
        : "✓ دیدگاه شما ثبت شد و پس از تأیید مدیریت زیر محصول نمایش داده می‌شود.",
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}