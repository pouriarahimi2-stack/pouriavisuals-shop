// File Path: components/ProductComparisonModal.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { soundEngine } from "@/lib/soundEngine";
import { useCart } from "@/context/CartContext";

interface ProductComparisonModalProps {
  products: any[];
  isOpen: boolean;
  onClose: () => void;
  onRemoveProduct: (id: string) => void;
}

export default function ProductComparisonModal({
  products,
  isOpen,
  onClose,
  onRemoveProduct,
}: ProductComparisonModalProps) {
  const { addToCart, openCart } = useCart() as any;
  const [highlightDifferences, setHighlightDifferences] = useState(false);

  if (!isOpen || products.length === 0) return null;

  const getSpecs = (p: any): Record<string, string> => {
    if (p?.specs && typeof p.specs === "object") return p.specs;
    if (p?.specs_jsonb && typeof p.specs_jsonb === "object") return p.specs_jsonb;
    return {};
  };

  const allSpecKeys = Array.from(
    new Set(
      products.flatMap((p) =>
        Object.keys(getSpecs(p)).filter(
          (k) => k && k !== "brand" && String(getSpecs(p)[k] || "").trim() !== ""
        )
      )
    )
  );

  const getThumb = (p: any): string =>
    p.images?.[0] || p.image || p.image_url || "/placeholder.png";

  const getEffectivePrice = (p: any): number => {
    const base = Number(p.price || 0);
    const disc = Number(p.discount_price || p.discountPrice || 0);
    return disc > 0 && (base === 0 || disc < base) ? disc : base;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-xl font-sans select-text animate-fadeIn text-[var(--text-primary)]"
      dir="rtl"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] rounded-[2.5rem] bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-2xl flex flex-col justify-between overflow-hidden"
      >
        <header className="p-4 sm:p-5 border-b border-[var(--card-border)] flex flex-wrap items-center justify-between gap-3 bg-[var(--input-bg)]">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-[var(--accent-blue)]/15 text-[var(--accent-blue)] flex items-center justify-center text-sm md:text-xl font-black shadow-sm">
              ⚖️
            </span>
            <div>
              <h3 className="font-black text-sm sm:text-base">
                جدول مقایسه فنی و تخصصی کالاها
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] font-medium">
                مقایسه دقیق مشخصات فنی، برند، گارانتی و قیمت{" "}
                {products.length.toLocaleString("fa-IR")} محصول منتخب
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setHighlightDifferences(!highlightDifferences);
              }}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                highlightDifferences
                  ? "bg-amber-500 text-slate-950 border-amber-500 shadow-md"
                  : "bg-[var(--modal-bg)] border-[var(--card-border)] text-[var(--text-secondary)]"
              }`}
            >
              {highlightDifferences ? "✓ هایلایت تفاوت‌ها" : "هایلایت تفاوت‌ها"}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="w-9 h-9 rounded-2xl bg-[var(--modal-bg)] border border-[var(--card-border)] flex items-center justify-center text-xs font-bold hover:border-[var(--accent-blue)] transition cursor-pointer"
            >
              ✕
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-x-auto overflow-y-auto p-4 sm:p-6 text-xs">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[var(--card-border)]">
                <th className="p-3 text-right font-black text-[var(--text-secondary)] w-36 sm:w-44 sticky right-0 bg-[var(--modal-bg)] z-10">
                  مشخصات و کالا
                </th>
                {products.map((p) => {
                  const effectivePrice = getEffectivePrice(p);
                  const inStock =
                    p.is_available !== false &&
                    p.isAvailable !== false &&
                    (p.stock === undefined || Number(p.stock) > 0);
                  return (
                    <th key={p.id} className="p-3 text-center min-w-[200px]">
                      <div className="space-y-2.5 p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] relative">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onRemoveProduct(String(p.id));
                          }}
                          className="absolute top-2 right-2 w-6 h-6 rounded-full bg-rose-500/15 text-rose-500 hover:bg-rose-500 hover:text-white flex items-center justify-center font-bold text-[10px] transition cursor-pointer"
                          title="حذف از مقایسه"
                        >
                          ✕
                        </button>

                        <Link
                          href={`/products/${p.id}`}
                          onClick={onClose}
                          className="block space-y-2"
                        >
                          <img
                            src={getThumb(p)}
                            alt={p.title || p.name}
                            className="w-24 h-24 object-contain mx-auto rounded-xl p-1 bg-white/5"
                          />
                          <h4 className="font-extrabold text-xs text-[var(--text-primary)] line-clamp-2 leading-snug hover:text-[var(--accent-blue)] transition">
                            {p.title || p.name}
                          </h4>
                        </Link>

                        <div className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                          {effectivePrice.toLocaleString("fa-IR")} تومان
                        </div>

                        {inStock ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playAddToCart();
                              addToCart(
                                {
                                  id: p.id,
                                  title: p.title || p.name,
                                  price: p.price,
                                  discount_price:
                                    p.discount_price || p.discountPrice || null,
                                  image: getThumb(p),
                                  stock: p.stock ?? 10,
                                  quantity: 1,
                                },
                                false
                              );
                              onClose();
                              if (typeof openCart === "function") openCart();
                            }}
                            className="w-full py-2 rounded-xl bg-[var(--accent-blue)] text-white font-black text-[11px] shadow-md hover:opacity-90 transition cursor-pointer"
                          >
                            🛒 افزودن به سبد خرید
                          </button>
                        ) : (
                          <Link
                            href={`/products/${p.id}`}
                            onClick={onClose}
                            className="block w-full py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400 font-black text-[11px] text-center"
                          >
                            مشاهده صفحه کالا
                          </Link>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--card-border)] font-medium">
              <tr>
                <td className="p-3.5 font-black text-[var(--accent-blue)] sticky right-0 bg-[var(--modal-bg)]">
                  دسته‌بندی
                </td>
                {products.map((p) => (
                  <td key={p.id} className="p-3.5 text-center font-bold">
                    {p.category || "کالای منتخب"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-black text-[var(--text-secondary)] sticky right-0 bg-[var(--modal-bg)]">
                  برند سازنده
                </td>
                {products.map((p) => (
                  <td key={p.id} className="p-3.5 text-center font-bold">
                    {p.brand || getSpecs(p).brand || "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-black text-[var(--text-secondary)] sticky right-0 bg-[var(--modal-bg)]">
                  وضعیت موجودی
                </td>
                {products.map((p) => {
                  const inStock =
                    p.is_available !== false &&
                    p.isAvailable !== false &&
                    (p.stock === undefined || Number(p.stock) > 0);
                  return (
                    <td key={p.id} className="p-3.5 text-center font-bold">
                      {inStock ? (
                        <span className="text-emerald-500 font-bold">
                          موجود در انبار ✓
                        </span>
                      ) : (
                        <span className="text-rose-500 font-bold">ناموجود ✕</span>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="p-3.5 font-black text-[var(--text-secondary)] sticky right-0 bg-[var(--modal-bg)]">
                  گارانتی و اصالت
                </td>
                {products.map((p) => (
                  <td
                    key={p.id}
                    className="p-3.5 text-center font-medium leading-relaxed"
                  >
                    {p.warranty || "بررسی سلامت فیزیکی پیش از ارسال"}
                  </td>
                ))}
              </tr>

              {allSpecKeys.map((specKey) => {
                const values = products.map(
                  (p) => String(getSpecs(p)[specKey] || "—")
                );
                const hasDiff = new Set(values).size > 1;

                return (
                  <tr
                    key={specKey}
                    className={`transition ${
                      highlightDifferences && hasDiff
                        ? "bg-amber-500/10 dark:bg-amber-500/15"
                        : "hover:bg-[var(--input-bg)]"
                    }`}
                  >
                    <td className="p-3.5 font-bold text-[var(--text-secondary)] sticky right-0 bg-[var(--modal-bg)]">
                      {specKey}
                    </td>
                    {products.map((p) => (
                      <td
                        key={p.id}
                        className="p-3.5 text-center font-bold text-[var(--text-primary)]"
                      >
                        {String(getSpecs(p)[specKey] || "—")}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <footer className="p-4 border-t border-[var(--card-border)] flex justify-end bg-[var(--input-bg)]">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="px-6 py-2.5 rounded-2xl bg-[var(--modal-bg)] border border-[var(--card-border)] text-xs font-bold hover:border-[var(--accent-blue)] transition cursor-pointer"
          >
            بستن جدول مقایسه
          </button>
        </footer>
      </div>
    </div>
  );
}