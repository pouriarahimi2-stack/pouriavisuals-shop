// File Path: app/api/admin/financial/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";
import { revalidateStorefront } from "@/lib/revalidateStore";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { requireAdmin } from "@/lib/authSecurityHelper";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "monthly";
  const month =
    searchParams.get("month") || new Date().toISOString().slice(0, 7);
  try {
    if (type === "monthly") {
      const [year, mon] = month.split("-").map(Number);
      const startDate = new Date(year, mon - 1, 1).toISOString();
      const endDate = new Date(year, mon, 1).toISOString();
      const { data: orders } = await supabaseAdmin
        .from("orders")
        .select("*")
        .gte("created_at", startDate)
        .lt("created_at", endDate)
        .order("created_at", { ascending: true })
        .limit(3000);
      const all = orders || [];
      const paid = all.filter((o: any) =>
        ["paid", "delivered", "shipped", "processing"].includes(
          String(o.payment_status || o.status || "").toLowerCase()
        )
      );
      const cancelled = all.filter(
        (o: any) =>
          String(o.payment_status || o.status || "").toLowerCase() ===
          "cancelled"
      );
      const totalRevenue = paid.reduce(
        (s: number, o: any) =>
          s + Number(o.final_amount || o.total_amount || o.total_price || 0),
        0
      );
      const avgOrder =
        paid.length > 0 ? Math.round(totalRevenue / paid.length) : 0;
      const dailyMap: Record<string, number> = {};
      paid.forEach((o: any) => {
        const day = String(o.created_at || "").slice(0, 10);
        if (day) {
          dailyMap[day] =
            (dailyMap[day] || 0) +
            Number(o.final_amount || o.total_amount || o.total_price || 0);
        }
      });
      const dailyRevenue = Object.entries(dailyMap)
        .map(([date, revenue]) => ({ date, revenue }))
        .sort((a, b) => a.date.localeCompare(b.date));
      const productSales: Record<
        string,
        { title: string; qty: number; revenue: number }
      > = {};
      paid.forEach((o: any) => {
        (Array.isArray(o.items) ? o.items : []).forEach((item: any) => {
          const key = item.id || item.productId || item.title;
          if (!productSales[key])
            productSales[key] = {
              title: item.title || "—",
              qty: 0,
              revenue: 0,
            };
          productSales[key].qty += Number(item.quantity || 1);
          productSales[key].revenue +=
            Number(item.discountPrice || item.discount_price || item.price || 0) *
            Number(item.quantity || 1);
        });
      });
      const topProducts = Object.values(productSales)
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 10);
      return NextResponse.json({
        success: true,
        month,
        stats: {
          totalOrders: all.length,
          paidOrders: paid.length,
          cancelledOrders: cancelled.length,
          pendingOrders: all.length - paid.length - cancelled.length,
          totalRevenue,
          avgOrder,
          successRate:
            all.length > 0 ? Math.round((paid.length / all.length) * 100) : 0,
        },
        dailyRevenue,
        topProducts,
        orders: all,
      });
    }
    if (type === "inventory") {
      const [{ data: products }, siteRow] = await Promise.all([
        supabaseAdmin
          .from("products")
          .select("*")
          .order("stock", { ascending: true })
          .limit(2000),
        getMasterSiteInfoRow().catch(() => null),
      ]);
      const sys = normalizeSystemSettings(siteRow?.homepage_layout_config || {}, siteRow);
      const lowThreshold = Math.max(0, Number(sys.lowStockThreshold ?? 5));
      const all = products || [];
      const totalValue = all.reduce(
        (s: number, p: any) =>
          s + Number(p.price || 0) * Math.max(0, Number(p.stock || 0)),
        0
      );
      return NextResponse.json({
        success: true,
        products: all,
        stats: {
          totalProducts: all.length,
          inStock: all.filter((p: any) => Number(p.stock) > 0).length,
          outOfStock: all.filter((p: any) => Number(p.stock) <= 0).length,
          lowStock: all.filter(
            (p: any) => Number(p.stock) > 0 && Number(p.stock) <= lowThreshold
          ).length,
          lowStockThreshold: lowThreshold,
          totalInventoryValue: totalValue,
        },
      });
    }
    if (type === "customers") {
      const [{ data: orders }, siteRow] = await Promise.all([
        supabaseAdmin
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(5000),
        getMasterSiteInfoRow().catch(() => null),
      ]);
      const sys = normalizeSystemSettings(siteRow?.homepage_layout_config || {}, siteRow);
      const vipThreshold = Math.max(0, Number(sys.vipCustomerThreshold ?? 5000000));
      const customerMap: Record<string, any> = {};
      (orders || []).forEach((o: any) => {
        const phone = o.phone || o.customer_phone || "unknown";
        if (!customerMap[phone])
          customerMap[phone] = {
            phone,
            name: o.customer_name || "نامشخص",
            totalOrders: 0,
            paidOrders: 0,
            totalSpent: 0,
            lastOrderAt: o.created_at,
            firstOrderAt: o.created_at,
          };
        const c = customerMap[phone];
        c.totalOrders++;
        if (
          ["paid", "delivered", "shipped", "processing"].includes(
            String(o.payment_status || o.status || "").toLowerCase()
          )
        ) {
          c.paidOrders++;
          c.totalSpent += Number(
            o.final_amount || o.total_amount || o.total_price || 0
          );
        }
        if (o.created_at > c.lastOrderAt) c.lastOrderAt = o.created_at;
        if (o.created_at < c.firstOrderAt) c.firstOrderAt = o.created_at;
      });
      const customers = Object.values(customerMap)
        .map((c: any) => ({ ...c, isVip: c.totalSpent >= vipThreshold }))
        .sort((a: any, b: any) => b.totalSpent - a.totalSpent);
      return NextResponse.json({ success: true, customers });
    }
    return NextResponse.json(
      { success: false, message: "type نامعتبر" },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;
  try {
    const { productId, addStock, newStock } = await req.json();
    if (!productId)
      return NextResponse.json(
        { success: false, message: "productId الزامی" },
        { status: 400 }
      );
    const { data: current } = await supabaseAdmin
      .from("products")
      .select("stock,title")
      .eq("id", productId)
      .single();
    const finalStock =
      newStock !== undefined
        ? Number(newStock)
        : Number(current?.stock || 0) + Number(addStock || 0);
    const { error } = await supabaseAdmin
      .from("products")
      .update({
        stock: Math.max(0, finalStock),
        is_available: finalStock > 0,
      })
      .eq("id", productId);
    if (error) throw error;
    try {
      const prevStk = Math.max(0, Number(current?.stock || 0));
      const safeFinal = Math.max(0, finalStock);
      const diff = safeFinal - prevStk;
      if (diff !== 0) {
        await supabaseAdmin.from("inventory_logs").insert([{
          id: "fin_adj_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          product_id: String(productId),
          product_title: String(current?.title || "کالا"),
          change_type: diff > 0 ? "restock" : "adjustment",
          quantity: Math.abs(diff),
          cost_price: 0,
          supplier: "اصلاح سریع بخش مالی",
          reference_note: `تغییر موجودی از ${prevStk} به ${safeFinal}`,
          created_at: new Date().toISOString(),
        }]);
      }
      revalidateStorefront();
    } catch {}
    return NextResponse.json({
      success: true,
      newStock: finalStock,
      message:
        "✓ موجودی " +
        (current?.title || "") +
        " به " +
        finalStock +
        " عدد بروزرسانی شد.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  }
}