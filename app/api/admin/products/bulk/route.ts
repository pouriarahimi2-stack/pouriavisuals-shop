// File Path: app/api/admin/products/bulk/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";
import { revalidateStorefront } from "@/lib/revalidateStore";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { requireAdmin } from "@/lib/authSecurityHelper";
import { unpackProductRow, packProductDescription } from "@/lib/productUnpacker";
import { triggerBackInStockNotifications } from "@/lib/backInStockService";

export const dynamic = "force-dynamic";

function roundToStep(num: number, step: number): number {
  if (num <= 0) return 0;
  if (!Number.isFinite(step) || step <= 1) return Math.round(num);
  return Math.round(num / step) * step;
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  try {
    const body = await req.json();
    const {
      operation,
      categoryFilter = "all",
      percentChange = 0,
      fixedChange = 0,
      stockValue = 10,
      stockDelta = 0,
      targetMarginPercent = 20,
      roundPrices = true,
      roundingStep,
      respectProfitGuard = true,
    } = body;

    const [siteRow, prodQuery] = await Promise.all([
      getMasterSiteInfoRow().catch(() => null),
      supabaseAdmin.from("products").select("*").limit(2000),
    ]);
    const sys = normalizeSystemSettings(siteRow?.homepage_layout_config || {}, siteRow);
    const effectiveRoundingStep = !roundPrices
      ? 0
      : roundingStep !== undefined && Number.isFinite(Number(roundingStep))
      ? Math.max(0, Number(roundingStep))
      : Math.max(0, Number(sys.priceRoundingStep ?? 1000));
    const guardEnabled = respectProfitGuard !== false && Boolean(sys.blockBelowCostPricing);
    const minMarginPct = Math.max(0, Number(sys.minProfitMarginPercent ?? 0));

    const { data: allRows, error } = prodQuery;

    if (error || !allRows) {
      return NextResponse.json(
        { success: false, message: "خطا در دریافت لیست محصولات از دیتابیس." },
        { status: 500 }
      );
    }

    const targets = allRows.filter((row: any) => {
      if (categoryFilter === "all") return true;
      return String(row.category || "").trim() === String(categoryFilter).trim();
    });

    if (targets.length === 0) {
      return NextResponse.json(
        { success: false, message: "هیچ محصولی در این دسته‌بندی یافت نشد." },
        { status: 400 }
      );
    }

    let updatedCount = 0;
    const skippedBelowCostTitles: string[] = [];
    const BATCH_SIZE = 20;

    for (let i = 0; i < targets.length; i += BATCH_SIZE) {
      const batch = targets.slice(i, i + BATCH_SIZE);

      const results = await Promise.all(
        batch.map(async (rawRow: any) => {
          const unpacked = unpackProductRow(rawRow);
          const prevStock = Math.max(0, Number(rawRow.stock ?? 0));
          const purchasePrice = Math.max(0, Number(unpacked.purchase_price ?? rawRow.purchase_price ?? 0));
          let nextPrice = Math.max(0, Number(rawRow.price || 0));
          let nextDiscount =
            rawRow.discount_price && Number(rawRow.discount_price) > 0
              ? Number(rawRow.discount_price)
              : null;
          let nextStock = prevStock;
          let modifiesPrice = false;

          if (operation === "percent_price") {
            modifiesPrice = true;
            const factor = 1 + Number(percentChange) / 100;
            if (nextPrice > 0) {
              nextPrice = roundToStep(Math.max(0, Math.round(nextPrice * factor)), effectiveRoundingStep);
            }
            if (nextDiscount !== null && nextDiscount > 0) {
              nextDiscount = roundToStep(Math.max(0, Math.round(nextDiscount * factor)), effectiveRoundingStep);
            }
          } else if (operation === "fixed_price") {
            modifiesPrice = true;
            const delta = Number(fixedChange);
            if (nextPrice > 0) {
              nextPrice = roundToStep(Math.max(0, nextPrice + delta), effectiveRoundingStep);
            }
            if (nextDiscount !== null && nextDiscount > 0) {
              nextDiscount = roundToStep(Math.max(0, nextDiscount + delta), effectiveRoundingStep);
            }
          } else if (operation === "set_margin_from_cost") {
            modifiesPrice = true;
            if (purchasePrice > 0) {
              const marginFactor = 1 + Number(targetMarginPercent) / 100;
              nextPrice = roundToStep(Math.max(0, Math.round(purchasePrice * marginFactor)), effectiveRoundingStep);
            }
          } else if (operation === "set_stock") {
            nextStock = Math.max(0, Number(stockValue));
          } else if (operation === "adjust_stock_delta") {
            nextStock = Math.max(0, prevStock + Number(stockDelta || 0));
          } else if (operation === "clear_discounts") {
            nextDiscount = null;
          }

          if (guardEnabled && modifiesPrice && purchasePrice > 0) {
            const minAllowedPrice = Math.ceil(purchasePrice * (1 + minMarginPct / 100));
            if (nextPrice > 0 && nextPrice < minAllowedPrice) {
              skippedBelowCostTitles.push(String(rawRow.title || rawRow.name || rawRow.id));
              return false;
            }
            if (nextDiscount !== null && nextDiscount < minAllowedPrice) {
              nextDiscount = null;
            }
          }

          if (
            nextDiscount !== null &&
            (nextDiscount <= 0 || (nextPrice > 0 && nextDiscount >= nextPrice))
          ) {
            nextDiscount = null;
          }

          const updatedMeta = {
            images: unpacked.images || [unpacked.image || "/placeholder.png"],
            specs: unpacked.specs || {},
            warranty: unpacked.warranty ?? "",
            sku: unpacked.sku,
            brand: unpacked.brand || "",
            purchase_price: unpacked.purchase_price ?? 0,
            discount_price: nextDiscount,
            color_options: Array.isArray(unpacked.color_options) ? unpacked.color_options : [],
            meta_title: unpacked.meta_title || rawRow.title,
            meta_description: unpacked.meta_description || "",
            short_description: unpacked.short_description || "",
          };

          const packagedDesc = packProductDescription(
            unpacked.description || "",
            updatedMeta
          );

          const { error: upErr } = await supabaseAdmin
            .from("products")
            .update({
              price: nextPrice,
              discount_price: nextDiscount,
              stock: nextStock,
              is_available: nextStock > 0,
              description: packagedDesc,
              updated_at: new Date().toISOString(),
            })
            .eq("id", rawRow.id);

          if (!upErr && prevStock <= 0 && nextStock > 0) {
            await triggerBackInStockNotifications(
              rawRow.id,
              rawRow.title || rawRow.name || "محصول",
              nextStock
            );
          }

          return !upErr;
        })
      );

      updatedCount += results.filter(Boolean).length;
    }

    if (updatedCount > 0) {
      try { revalidateStorefront(); } catch {}
    }
    const skippedNote =
      skippedBelowCostTitles.length > 0
        ? ` (🛡️ ${skippedBelowCostTitles.length} کالا به دلیل گارد حداقل حاشیه سود/زیر قیمت خرید محافظت و رد شدند)`
        : "";
    return NextResponse.json({
      success: true,
      updatedCount,
      skippedBelowCostCount: skippedBelowCostTitles.length,
      skippedTitles: skippedBelowCostTitles.slice(0, 15),
      appliedRoundingStep: effectiveRoundingStep,
      message: `✓ عملیات دسته‌جمعی روی ${updatedCount} محصول انجام شد.${skippedNote}`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || "خطا در عملیات دسته‌جمعی." },
      { status: 500 }
    );
  }
}