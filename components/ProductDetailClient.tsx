// File Path: components/ProductDetailClient.tsx
"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { soundEngine } from "@/lib/soundEngine";
import { ShieldCheck, Truck } from "lucide-react";
import { ProductReviews } from "@/components/ProductReviews";
import AddToCartButton from "@/components/AddToCartButton";
import { supabase } from "@/lib/supabase";
import { useCompare } from "@/context/CompareContext";

export default function ProductDetailClient({
  initialProduct,
  productId,
}: {
  initialProduct?: any;
  productId?: string;
}) {
  const { isInCompare, toggleCompareProduct, openCompareModal } = useCompare();
  const [product] = useState(initialProduct || {});
  const [selectedImg, setSelectedImg] = useState(0);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const inlineBuyRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const [targetedCoupon, setTargetedCoupon] = useState<{
    code: string;
    label: string;
    isProductSpecific: boolean;
  } | null>(null);
  const [copiedCoupon, setCopiedCoupon] = useState(false);

  const fetchApplicableCoupons = useCallback(async () => {
    try {
      const res = await fetch(`/api/public/coupons?t=${Date.now()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      const allActive = json.coupons || [];

      let usedLocal: string[] = [];
      try {
        usedLocal = JSON.parse(
          localStorage.getItem("axon_used_coupons") || "[]"
        );
      } catch {}

      const list = allActive.filter((c: any) => !usedLocal.includes(c.code));

      const prodId = String(product.id || productId);
      const prodCategory = String(product.category || "").trim();

      const specific = list.find(
        (c: any) =>
          c.target_type === "product" && String(c.target_id) === prodId
      );

      if (specific) {
        const isPct = (specific.discount_type || specific.type) === "percent";
        const val = Number(
          specific.discount_percent ??
            specific.value ??
            specific.discount_value ??
            0
        );
        setTargetedCoupon({
          code: specific.code,
          label: isPct
            ? `${val}٪ اختصاصی`
            : `${val.toLocaleString("fa-IR")} ت اختصاصی`,
          isProductSpecific: true,
        });
        return;
      }

      const catCoupon = list.find(
        (c: any) =>
          c.target_type === "category" &&
          String(c.target_id).trim() === prodCategory
      );

      if (catCoupon) {
        const isPct = (catCoupon.discount_type || catCoupon.type) === "percent";
        const val = Number(
          catCoupon.discount_percent ??
            catCoupon.value ??
            catCoupon.discount_value ??
            0
        );
        setTargetedCoupon({
          code: catCoupon.code,
          label: isPct
            ? `${val}٪ دسته‌بندی`
            : `${val.toLocaleString("fa-IR")} ت دسته‌بندی`,
          isProductSpecific: false,
        });
        return;
      }

      const globalCoupon = list.find((c: any) => c.target_type === "all");
      if (globalCoupon) {
        const isPct =
          (globalCoupon.discount_type || globalCoupon.type) === "percent";
        const val = Number(
          globalCoupon.discount_percent ??
            globalCoupon.value ??
            globalCoupon.discount_value ??
            0
        );
        setTargetedCoupon({
          code: globalCoupon.code,
          label: isPct
            ? `${val}٪ با کد`
            : `${val.toLocaleString("fa-IR")} ت با کد`,
          isProductSpecific: false,
        });
        return;
      }

      setTargetedCoupon(null);
    } catch {
      setTargetedCoupon(null);
    }
  }, [product.id, productId, product.category]);

  useEffect(() => {
    fetchApplicableCoupons();

    const channel = supabase
      .channel(`realtime-product-detail-${product.id || productId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "coupons" },
        () => {
          fetchApplicableCoupons();
        }
      )
      .subscribe();

    window.addEventListener("coupons_updated", fetchApplicableCoupons);

    return () => {
      window.removeEventListener("coupons_updated", fetchApplicableCoupons);
      supabase.removeChannel(channel);
    };
  }, [fetchApplicableCoupons, product.id, productId]);

  const handleCopyCoupon = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!targetedCoupon) return;
    soundEngine.playSuccess();
    navigator.clipboard?.writeText(targetedCoupon.code);
    setCopiedCoupon(true);
    setTimeout(() => setCopiedCoupon(false), 2000);
  };

  useEffect(() => {
    const el = inlineBuyRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowStickyBar(!entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [product.id]);

  if (!product.id)
    return (
      <div className="min-h-screen flex items-center justify-center font-bold">
        کالا یافت نشد.
      </div>
    );

  let rawDesc = String(product.description || "");
  let extractedImages: string[] = [];
  if (rawDesc.includes("MEDIA_METADATA")) {
    const parts = rawDesc.split(/<!--MEDIA_METADATA:|MEDIA_METADATA:/i);
    rawDesc = parts[0] ? parts[0].trim() : "";
    if (parts[1]) {
      try {
        const meta = JSON.parse(
          parts[1].replace(/-->[\s\S]*$/g, "").trim()
        );
        if (Array.isArray(meta.images)) extractedImages = meta.images;
      } catch {}
    }
  }

  const allImages = [
    product.image_url || product.image || "/placeholder.png",
    ...(product.images || []),
    ...extractedImages,
  ].filter((v, i, a) => a.indexOf(v) === i);

  const currentPrice = Number(product.discount_price || product.price || 0);
  const oldPrice = Number(product.price || 0);
  const hasDiscount = currentPrice > 0 && currentPrice < oldPrice;
  const isAvailable =
    Number(product.stock || 0) > 0 && product.is_available !== false;
  const discPct =
    hasDiscount && oldPrice > 0
      ? Math.round((1 - currentPrice / oldPrice) * 100)
      : 0;

  const warrantyText = product.warranty || "";
  const shippingText =
    product.shipping_type === "post"
      ? "پست پیشتاز"
      : product.shipping_type === "tipax"
      ? "تیپاکس (پس‌کرایه)"
      : "پست / تیپاکس";

  const compared = isInCompare(product.id);
  const comparablePayload = {
    ...product,
    image: allImages[0] || "/placeholder.png",
  };

  const handleGalleryTouchStart = (e: React.TouchEvent) => {
    if (allImages.length <= 1) return;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleGalleryTouchEnd = (e: React.TouchEvent) => {
    if (allImages.length <= 1 || touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta > 0) {
      setSelectedImg((prev) => (prev + 1) % allImages.length);
    } else {
      setSelectedImg((prev) => (prev - 1 + allImages.length) % allImages.length);
    }
  };

  return (
    <div
      className="min-h-screen text-[var(--text-primary)] font-sans pb-36 lg:pb-12"
      style={{ background: "var(--bg-primary)" }}
      dir="rtl"
    >
      <div
        className="max-w-6xl mx-auto lg:mt-6 overflow-hidden"
        style={{
          background: "var(--glass-bg)",
          backdropFilter: "blur(20px) saturate(180%)",
          WebkitBackdropFilter: "blur(20px) saturate(180%)",
          border: "1px solid var(--glass-border)",
          borderRadius: "2rem",
          boxShadow: "var(--glass-shadow)",
        }}
      >
        <div className="flex flex-col lg:flex-row">
          <div className="w-full lg:w-5/12 p-4 sm:p-6 flex flex-col gap-4 relative border-b lg:border-b-0 border-[var(--glass-border)]">
            {hasDiscount && (
              <span className="badge-capsule badge-discount self-start text-xs absolute top-7 right-7 z-10 shadow-lg">
                {`${discPct}٪ تخفیف ویژه`}
              </span>
            )}
            {isAvailable && Number(product.stock) <= 3 && (
              <span className="badge-capsule badge-warning self-start text-xs absolute top-7 left-7 z-10 shadow-lg">
                {`تنها ${product.stock} عدد در انبار`}
              </span>
            )}

            <div
              onTouchStart={handleGalleryTouchStart}
              onTouchEnd={handleGalleryTouchEnd}
              className="relative w-full aspect-square flex items-center justify-center rounded-2xl overflow-hidden mt-2 sm:mt-4 p-4 select-none touch-pan-y"
              style={{
                background: "var(--input-bg)",
                border: "1px solid var(--glass-border)",
              }}
            >
              <img
                src={allImages[selectedImg]}
                className="w-full h-full object-contain transition-transform duration-500 hover:scale-105"
                alt={product.title}
              />
              {allImages.length > 1 && (
                <span
                  className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-black"
                  style={{
                    background: "var(--glass-bg-strong)",
                    border: "1px solid var(--glass-border)",
                    color: "var(--text-primary)",
                  }}
                >
                  {`${(selectedImg + 1).toLocaleString("fa-IR")} / ${allImages.length.toLocaleString("fa-IR")}`}
                </span>
              )}
            </div>

            {allImages.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-none justify-center">
                {allImages.map((img: string, idx: number) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImg(idx)}
                    className="flex-shrink-0 w-16 h-16 sm:w-14 sm:h-14 rounded-xl p-1.5 transition-all cursor-pointer"
                    style={{
                      border:
                        idx === selectedImg
                          ? "2px solid var(--accent-blue)"
                          : "2px solid var(--glass-border)",
                      background: "var(--glass-bg)",
                      opacity: idx === selectedImg ? 1 : 0.65,
                    }}
                    aria-label={`نمایش تصویر ${idx + 1}`}
                  >
                    <img
                      src={img}
                      className="w-full h-full object-contain"
                      alt=""
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="w-full lg:w-7/12 p-5 sm:p-8 flex flex-col lg:border-r border-[var(--glass-border)]">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {product.category && (
                <span
                  className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-black"
                  style={{
                    background:
                      "linear-gradient(135deg,var(--accent-blue),var(--accent-violet))",
                    color: "#fff",
                  }}
                >
                  {product.category}
                </span>
              )}
              {product.brand && (
                <span
                  className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold border"
                  style={{
                    background: "var(--input-bg)",
                    borderColor: "var(--glass-border)",
                    color: "var(--text-secondary)",
                  }}
                >
                  {product.brand}
                </span>
              )}
              <span
                className={
                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black border " +
                  (isAvailable
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                    : "bg-rose-500/10 border-rose-500/30 text-rose-500")
                }
              >
                <span
                  className={
                    "w-1.5 h-1.5 rounded-full " +
                    (isAvailable ? "bg-emerald-500" : "bg-rose-500")
                  }
                />
                <span>{isAvailable ? "موجود در انبار" : "ناموجود"}</span>
              </span>
            </div>

            {targetedCoupon && (
              <div className="mb-4 inline-flex">
                <button
                  type="button"
                  onClick={handleCopyCoupon}
                  className={
                    "inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-mono font-black transition cursor-pointer shadow-md " +
                    (targetedCoupon.isProductSpecific
                      ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                      : "bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 hover:bg-emerald-500 hover:text-white")
                  }
                  title="کلیک برای کپی سریع کد تخفیف"
                >
                  <span className="text-base">🏷️</span>
                  <span>
                    {copiedCoupon ? "کد کپی شد ✓" : targetedCoupon.code}
                  </span>
                  <span className="font-sans font-bold opacity-90">
                    {`(${targetedCoupon.label})`}
                  </span>
                </button>
              </div>
            )}

            <h1
              className="text-xl sm:text-2xl lg:text-3xl font-black leading-snug"
              style={{ color: "var(--text-primary)" }}
            >
              {product.title}
            </h1>

            <div className="mt-5 space-y-2.5">
              {warrantyText && (
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                  <ShieldCheck
                    className="w-4 h-4 flex-shrink-0"
                    style={{ color: "var(--accent-cyan)" }}
                  />
                  <span style={{ color: "var(--text-secondary)" }}>
                    {warrantyText}
                  </span>
                </div>
              )}
              {shippingText && (
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                  <Truck
                    className="w-4 h-4 flex-shrink-0"
                    style={{ color: "var(--accent-blue)" }}
                  />
                  <span style={{ color: "var(--text-secondary)" }}>
                    {shippingText}
                  </span>
                </div>
              )}
            </div>

            {/* کارت خرید مستقیم در موبایل و تبلت (مرجع فعال‌سازی نوار چسبان هنگام اسکرول) */}
            <div
              ref={inlineBuyRef}
              className="lg:hidden mt-6 p-4 rounded-2xl space-y-3.5"
              style={{
                background: "var(--input-bg)",
                border: "1px solid var(--glass-border)",
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-col min-w-0">
                  {hasDiscount && (
                    <span
                      className="text-xs font-bold line-through"
                      style={{ color: "var(--text-secondary)" }}
                      suppressHydrationWarning
                    >
                      {`${oldPrice.toLocaleString("fa-IR")} تومان`}
                    </span>
                  )}
                  <span
                    className="text-2xl font-black truncate"
                    style={{ color: "var(--accent-blue)" }}
                    suppressHydrationWarning
                  >
                    {`${currentPrice.toLocaleString("fa-IR")} `}
                    <span
                      className="text-xs font-bold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      تومان
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleCompareProduct(comparablePayload)}
                    className={
                      "px-3 py-2 rounded-xl text-xs font-black border transition cursor-pointer flex items-center gap-1.5 " +
                      (compared
                        ? "bg-[var(--accent-blue)] text-white border-[var(--accent-blue)]"
                        : "bg-[var(--glass-bg)] border-[var(--card-border)] text-[var(--text-primary)]")
                    }
                  >
                    <span>⚖️</span>
                    <span>{compared ? "در مقایسه" : "مقایسه"}</span>
                  </button>
                  {compared && (
                    <button
                      type="button"
                      onClick={openCompareModal}
                      className="px-3 py-2 rounded-xl bg-[var(--accent-blue)]/15 text-[var(--accent-blue)] border border-[var(--accent-blue)]/30 text-xs font-black cursor-pointer"
                    >
                      جدول ←
                    </button>
                  )}
                </div>
              </div>

              <AddToCartButton product={product} showCounter={false} />
            </div>

            {rawDesc && (
              <div
                className="mt-6 pt-6"
                style={{ borderTop: "1px solid var(--glass-border)" }}
              >
                <p
                  className="text-sm leading-loose whitespace-pre-wrap"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {rawDesc}
                </p>
              </div>
            )}

            {/* قیمت + دکمه خرید + دکمه مقایسه فنی — دسکتاپ */}
            <div
              className="mt-auto hidden lg:flex flex-col gap-4 pt-8"
              style={{ borderTop: "1px solid var(--glass-border)" }}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col">
                  {hasDiscount && (
                    <span
                      className="text-sm font-bold line-through"
                      style={{ color: "var(--text-secondary)" }}
                      suppressHydrationWarning
                    >
                      {`${oldPrice.toLocaleString("fa-IR")} تومان`}
                    </span>
                  )}
                  <span
                    className="text-3xl font-black"
                    style={{ color: "var(--accent-blue)" }}
                    suppressHydrationWarning
                  >
                    {`${currentPrice.toLocaleString("fa-IR")} `}
                    <span
                      className="text-sm font-bold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      تومان
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCompareProduct(comparablePayload)}
                    className={
                      "px-4 py-2.5 rounded-2xl text-xs font-black border transition cursor-pointer flex items-center gap-1.5 " +
                      (compared
                        ? "bg-[var(--accent-blue)]/15 border-[var(--accent-blue)] text-[var(--accent-blue)]"
                        : "bg-[var(--input-bg)] border-[var(--card-border)] hover:border-[var(--accent-blue)] text-[var(--text-primary)]")
                    }
                  >
                    <span>⚖️</span>
                    <span>
                      {compared
                        ? "✓ افزوده شد به لیست مقایسه"
                        : "افزودن به مقایسه فنی"}
                    </span>
                  </button>

                  {compared && (
                    <button
                      type="button"
                      onClick={openCompareModal}
                      className="px-3.5 py-2.5 rounded-2xl bg-[var(--accent-blue)] text-white text-xs font-black cursor-pointer hover:opacity-90 transition"
                    >
                      جدول مقایسه ←
                    </button>
                  )}
                </div>
              </div>

              <AddToCartButton product={product} showCounter={false} />
            </div>
          </div>
        </div>

        <div
          className="p-5 sm:p-8"
          style={{
            borderTop: "1px solid var(--glass-border)",
            background: "rgba(0,0,0,0.02)",
          }}
        >
          <ProductReviews
            productId={product.id || productId}
            productTitle={product.title}
          />
        </div>
      </div>

      {/* نوار خرید چسبان موبایل و تبلت (فقط هنگام اسکرول و بدون همپوشانی با MobileBottomNav) */}
      <div
        aria-hidden={!showStickyBar}
        className={
          "lg:hidden fixed inset-x-0 z-40 px-3 py-2.5 transition-all duration-300 ease-out " +
          "bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] md:bottom-0 md:pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] " +
          (showStickyBar
            ? "translate-y-0 opacity-100 pointer-events-auto"
            : "translate-y-6 opacity-0 pointer-events-none")
        }
        style={{
          background: "var(--glass-bg-strong)",
          backdropFilter: "blur(24px) saturate(200%)",
          WebkitBackdropFilter: "blur(24px) saturate(200%)",
          borderTop: "1px solid var(--glass-border)",
          boxShadow: "0 -6px 28px var(--accent-glow)",
        }}
      >
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2.5">
          <div className="flex flex-col items-start min-w-0 shrink-0">
            {hasDiscount && (
              <span
                className="text-[10px] font-bold line-through leading-none"
                style={{ color: "var(--text-secondary)" }}
                suppressHydrationWarning
              >
                {oldPrice.toLocaleString("fa-IR")}
              </span>
            )}
            <span
              className="text-base font-black leading-tight"
              style={{ color: "var(--accent-blue)" }}
              suppressHydrationWarning
            >
              {`${currentPrice.toLocaleString("fa-IR")} `}
              <span
                className="text-[10px] font-bold"
                style={{ color: "var(--text-secondary)" }}
              >
                تومان
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => toggleCompareProduct(comparablePayload)}
            className={
              "w-11 h-11 rounded-xl border flex flex-col items-center justify-center text-[9px] font-black shrink-0 cursor-pointer transition " +
              (compared
                ? "bg-[var(--accent-blue)] text-white border-[var(--accent-blue)]"
                : "bg-[var(--input-bg)] border-[var(--card-border)] text-[var(--text-secondary)]")
            }
            title="مقایسه فنی کالا"
          >
            <span className="text-sm leading-none">⚖️</span>
            <span>{compared ? "✓" : "مقایسه"}</span>
          </button>

          <div className="flex-1 min-w-0">
            <AddToCartButton product={product} showCounter={false} />
          </div>
        </div>
      </div>
    </div>
  );
}
