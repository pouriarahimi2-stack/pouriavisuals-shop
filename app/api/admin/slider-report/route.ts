// File Path: app/api/admin/slider-report/route.ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { requireAdmin } from "@/lib/authSecurityHelper";
import { revalidateStorefront } from "@/lib/revalidateStore";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: orders, error } = await supabaseAdmin
      .from("orders")
      .select("items")
      .gte("created_at", sevenDaysAgo)
      .limit(2000);

    if (error) throw error;

    const salesCount: Record<string, number> = {};
    if (orders) {
      for (const order of orders) {
        if (Array.isArray(order.items)) {
          for (const item of order.items) {
            const pid = item?.productId || item?.product_id || item?.id;
            if (pid) {
              salesCount[String(pid)] =
                (salesCount[String(pid)] || 0) + Math.max(1, Number(item.quantity) || 1);
            }
          }
        }
      }
    }

    const sortedIds = Object.entries(salesCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map((e) => e[0]);

    let topProducts: any[] = [];
    if (sortedIds.length > 0) {
      const { data: prods } = await supabaseAdmin
        .from("products")
        .select("id, title, image, images, price, category")
        .in("id", sortedIds)
        .limit(20);

      if (prods) {
        topProducts = sortedIds
          .map((id) => {
            const p = prods.find((x) => String(x.id) === String(id));
            if (!p) return null;
            return {
              ...p,
              sales_last_7_days: salesCount[id],
            };
          })
          .filter(Boolean);
      }
    }

    return NextResponse.json({ success: true, topProducts });
  } catch (e: any) {
    return NextResponse.json({ success: false, message: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  try {
    let body: any = null;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "فرمت JSON درخواست نامعتبر است." },
        { status: 400 }
      );
    }

    if (!body || !Array.isArray(body.approvedBanners)) {
      return NextResponse.json(
        { success: false, message: "فهرست بنرهای تاییدشده معتبر نیست." },
        { status: 400 }
      );
    }

    const { data: siteInfo } = await supabaseAdmin
      .from("site_info")
      .select("id, homepage_layout_config")
      .limit(1)
      .maybeSingle();

    if (siteInfo) {
      const config = siteInfo.homepage_layout_config || {};
      config.approvedSliderBanners = body.approvedBanners.slice(0, 50);

      await supabaseAdmin
        .from("site_info")
        .update({ homepage_layout_config: config })
        .eq("id", siteInfo.id);
      try {
        revalidateStorefront("banners");
      } catch {}
    }

    return NextResponse.json({
      success: true,
      message: "اسلایدر با موفقیت آپدیت شد و در صفحه اصلی قرار گرفت.",
    });
  } catch (e: any) {
    return NextResponse.json({ success: false, message: e.message }, { status: 500 });
  }
}
