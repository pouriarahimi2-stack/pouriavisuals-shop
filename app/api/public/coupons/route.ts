// File Path: app/api/public/coupons/route.ts
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";

export const dynamic = "force-dynamic";

function toPublicCoupon(c: any) {
  return {
    id: c.id,
    code: c.code,
    ...(c.title !== undefined ? { title: c.title } : {}),
    ...(c.description !== undefined ? { description: c.description } : {}),
    ...(c.discount_type !== undefined ? { discount_type: c.discount_type } : {}),
    ...(c.discount_value !== undefined ? { discount_value: c.discount_value } : {}),
    ...(c.discount_percent !== undefined ? { discount_percent: c.discount_percent } : {}),
    ...(c.discount_amount !== undefined ? { discount_amount: c.discount_amount } : {}),
    ...(c.max_discount !== undefined ? { max_discount: c.max_discount } : {}),
    ...(c.max_discount_amount !== undefined ? { max_discount_amount: c.max_discount_amount } : {}),
    ...(c.min_order_amount !== undefined ? { min_order_amount: c.min_order_amount } : {}),
    ...(c.min_purchase !== undefined ? { min_purchase: c.min_purchase } : {}),
    ...(c.starts_at !== undefined ? { starts_at: c.starts_at } : {}),
    ...(c.expires_at !== undefined ? { expires_at: c.expires_at } : {}),
    ...(c.usage_limit !== undefined ? { usage_limit: c.usage_limit } : {}),
    ...(c.times_used !== undefined ? { times_used: c.times_used } : {}),
    ...(c.used_count !== undefined ? { used_count: c.used_count } : {}),
    ...(c.target_type !== undefined ? { target_type: c.target_type } : {}),
    ...(c.target_id !== undefined ? { target_id: c.target_id } : {}),
    is_active: c.is_active !== false,
    ...(c.created_at !== undefined ? { created_at: c.created_at } : {}),
  };
}

export async function GET() {
  try {
    // استفاده از select("*") در سطح کوئری برای سازگاری با نام ستون‌های متغیر و اعمال لیست سفید در خروجی
    const { data: coupons, error } = await supabaseAdmin
      .from("coupons")
      .select("*")
      .eq("is_active", true)
      .limit(100);

    if (error) {
      console.error("Supabase Database Error in /api/public/coupons:", error);
      throw error;
    }

    const nowMs = Date.now();
    const validCoupons = (coupons || [])
      .filter((c: any) => {
        const isStarted = !c.starts_at || new Date(c.starts_at).getTime() <= nowMs;
        const isNotExpired = !c.expires_at || new Date(c.expires_at).getTime() > nowMs;
        const used = Number(c.times_used ?? c.used_count ?? 0);
        const limit = Number(c.usage_limit || 0);
        const hasCapacity = limit <= 0 || used < limit;
        return isStarted && isNotExpired && hasCapacity;
      })
      .map(toPublicCoupon);

    return NextResponse.json(
      { success: true, coupons: validCoupons },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (err: any) {
    console.error("API 500 Error (/api/public/coupons):", err?.message || err);
    return NextResponse.json(
      { success: false, coupons: [], message: "خطا در دریافت کدهای تخفیف." },
      { status: 500 }
    );
  }
}
