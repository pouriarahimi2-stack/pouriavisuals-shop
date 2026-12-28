// File Path: components/ProductsCatalogClient.tsx
"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, Check, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { soundEngine } from "@/lib/soundEngine";
import { supabase } from "@/lib/supabase";
import { useCompare } from "@/context/CompareContext";

export default function ProductsCatalogClient({
  initialProducts,
}: {
  initialProducts: any[];
}) {
  const searchParams = useSearchParams();
  const urlCategoryParam = searchParams.get("category") || "";
  const { compareItems, openCompareModal } = useCompare();

  const [products, setProducts] = useState<any[]>(initialProducts || []);
  const [loading, setLoading] = useState(!Array.isArray(initialProducts));

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(
    urlCategoryParam || "all"
  );
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [onlyDiscounted, setOnlyDiscounted] = useState(false);
  const [sortBy, setSortBy] = useState<
    "newest" | "price_asc" | "price_desc" | "discount"
  >("newest");
  const [minPrice, setMinPrice] = useState<number | "">("");
  const [maxPrice, setMaxPrice] = useState<number | "">("");
  const [mobileFilterSheetOpen, setMobileFilterSheetOpen] = useState(false);

  useEffect(() => {
    if (!mobileFilterSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileFilterSheetOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileFilterSheetOpen]);

  useEffect(() => {
    if (Array.isArray(initialProducts)) {
      setProducts(initialProducts);
      setLoading(false);
    }
  }, [initialProducts]);

  useEffect(() => {
    if (urlCategoryParam) {
      setSelectedCategory(urlCategoryParam);
    }
  }, [urlCategoryParam]);

  const loadProducts = useCallback(async (forceArg?: boolean | Event) => {
    try {
      const isFresh = forceArg === true || (typeof Event !== "undefined" && forceArg instanceof Event);
      const endpoint = isFresh ? "/api/products?fresh=1&t=" + Date.now() : "/api/products";
      const res = await fetch(endpoint, {
        cache: isFresh ? "no-store" : "default",
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setProducts(data.data);
      } else if (data.success && Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialProducts || initialProducts.length === 0) {
      loadProducts();
    }

    const channel = supabase
      .channel("realtime-catalog-products")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => {
          loadProducts(true);
        }
      )
      .subscribe();

    window.addEventListener("products_updated", loadProducts);

    return () => {
      window.removeEventListener("products_updated", loadProducts);
      supabase.removeChannel(channel);
    };
  }, [loadProducts, initialProducts]);

  const categories = useMemo(() => {
    const counts: Record<string, number> = {};
    products.forEach((p) => {
      const cat = p.category || "سایر";
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        const title = (p.title || p.name || "").toLowerCase();
        const cat = (p.category || "").toLowerCase();
        const desc = (p.description || "").toLowerCase();
        const search = searchTerm.toLowerCase().trim();

        const matchesSearch =
          !search ||
          title.includes(search) ||
          cat.includes(search) ||
          desc.includes(search);
        const matchesCat =
          selectedCategory === "all" || p.category === selectedCategory;
        const matchesStock =
          !onlyAvailable || (p.stock !== undefined && Number(p.stock) > 0);

        const hasDiscount = Boolean(
          (p.discount_price && Number(p.discount_price) > 0) ||
            (p.discountPrice && Number(p.discountPrice) > 0)
        );
        const matchesDiscount = !onlyDiscounted || hasDiscount;

        const effectivePrice = Number(
          p.discount_price || p.discountPrice || p.price || 0
        );
        const matchesMinPrice =
          minPrice === "" || effectivePrice >= Number(minPrice);
        const matchesMaxPrice =
          maxPrice === "" || effectivePrice <= Number(maxPrice);

        return (
          matchesSearch &&
          matchesCat &&
          matchesStock &&
          matchesDiscount &&
          matchesMinPrice &&
          matchesMaxPrice
        );
      })
      .sort((a, b) => {
        const priceA = Number(
          a.discount_price || a.discountPrice || a.price || 0
        );
        const priceB = Number(
          b.discount_price || b.discountPrice || b.price || 0
        );

        if (sortBy === "price_asc") return priceA - priceB;
        if (sortBy === "price_desc") return priceB - priceA;
        if (sortBy === "discount") {
          const discA = a.discount_price
            ? Number(a.price) - Number(a.discount_price)
            : 0;
          const discB = b.discount_price
            ? Number(b.price) - Number(b.discount_price)
            : 0;
          return discB - discA;
        }
        return (
          new Date(b.created_at || 0).getTime() -
          new Date(a.created_at || 0).getTime()
        );
      });
  }, [
    products,
    searchTerm,
    selectedCategory,
    onlyAvailable,
    onlyDiscounted,
    minPrice,
    maxPrice,
    sortBy,
  ]);

  const resetAllFilters = () => {
    soundEngine.playClick();
    setSearchTerm("");
    setSelectedCategory("all");
    setOnlyAvailable(false);
    setOnlyDiscounted(false);
    setMinPrice("");
    setMaxPrice("");
    setSortBy("newest");
  };

  const hasActiveFilters = Boolean(
    searchTerm ||
      selectedCategory !== "all" ||
      onlyAvailable ||
      onlyDiscounted ||
      minPrice !== "" ||
      maxPrice !== "" ||
      sortBy !== "newest"
  );

  const activeFilterCount =
    (selectedCategory !== "all" ? 1 : 0) +
    (onlyAvailable ? 1 : 0) +
    (onlyDiscounted ? 1 : 0) +
    (minPrice !== "" || maxPrice !== "" ? 1 : 0);

  return (
    <div
      className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] p-4 sm:p-6 lg:p-12 font-sans select-text"
      dir="rtl"
    >
      <div className="max-w-7xl mx-auto flex items-center gap-2 text-xs text-[var(--text-secondary)] mb-6 font-bold">
        <Link href="/" className="hover:underline">
          خانه
        </Link>
        <span>/</span>
        <Link href="/products" className="hover:underline">
          کاتالوگ کالاها
        </Link>
        {selectedCategory !== "all" && (
          <>
            <span>/</span>
            <span className="text-[var(--accent-blue)]">
              {selectedCategory}
            </span>
          </>
        )}
      </div>

      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[var(--card-border)]">
          <div>
            <h1 className="text-lg sm:text-2xl font-black">
              {selectedCategory !== "all"
                ? `دسته‌بندی: ${selectedCategory}`
                : "کاتالوگ کالاها و تجهیزات هوشمند"}
            </h1>
            <span className="text-xs text-[var(--text-secondary)] font-bold mt-1 block">
              نمایش {filteredProducts.length.toLocaleString("fa-IR")} محصول از
              مجموع {products.length.toLocaleString("fa-IR")} کالا
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {compareItems.length > 0 && (
              <button
                type="button"
                onClick={openCompareModal}
                className="px-4 py-3 rounded-2xl bg-[var(--accent-blue)] text-white text-xs font-black shadow-md hover:opacity-90 transition cursor-pointer shrink-0"
              >
                ⚖️ جدول مقایسه ({compareItems.length.toLocaleString("fa-IR")})
              </button>
            )}

            <div className="relative flex-1 md:w-80">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="جستجوی نام کالا، برند یا مشخصه..."
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)] font-bold shadow-sm"
              />
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>
        </div>

        {/* نوار سریع دسته‌بندی و فیلتر موبایل (بدون شلوغی عمودی بالای کارت‌ها) */}
        <div className="md:hidden space-y-3 text-xs">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none max-w-full">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedCategory("all");
              }}
              className={
                "px-3.5 py-2 rounded-full font-black whitespace-nowrap shrink-0 transition cursor-pointer border " +
                (selectedCategory === "all"
                  ? "bg-[var(--accent-blue)] text-white border-[var(--accent-blue)] shadow-sm"
                  : "bg-[var(--modal-bg)] text-[var(--text-secondary)] border-[var(--card-border)]")
              }
            >
              {"همه (" + products.length.toLocaleString("fa-IR") + ")"}
            </button>
            {Object.entries(categories).map(([catName, count]) => (
              <button
                key={catName}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedCategory(catName);
                }}
                className={
                  "px-3.5 py-2 rounded-full font-black whitespace-nowrap shrink-0 transition cursor-pointer border " +
                  (selectedCategory === catName
                    ? "bg-[var(--accent-blue)] text-white border-[var(--accent-blue)] shadow-sm"
                    : "bg-[var(--modal-bg)] text-[var(--text-secondary)] border-[var(--card-border)]")
                }
              >
                {catName + " (" + Number(count).toLocaleString("fa-IR") + ")"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setMobileFilterSheetOpen(true);
              }}
              className="flex-1 h-11 px-3.5 rounded-2xl bg-[var(--modal-bg)] border border-[var(--card-border)] font-black text-[var(--text-primary)] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition"
            >
              <SlidersHorizontal size={15} className="text-[var(--accent-blue)]" />
              <span>فیلتر پیشرفته</span>
              {activeFilterCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--accent-blue)] text-white text-[10px] font-mono">
                  {activeFilterCount.toLocaleString("fa-IR")}
                </span>
              )}
            </button>

            <select
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
              aria-label="مرتب‌سازی محصولات"
              className="flex-1 h-11 bg-[var(--modal-bg)] border border-[var(--card-border)] rounded-2xl px-3 text-xs font-black cursor-pointer outline-none text-[var(--text-primary)]"
            >
              <option value="newest">جدیدترین</option>
              <option value="price_asc">ارزان‌ترین</option>
              <option value="price_desc">گران‌ترین</option>
              <option value="discount">بیشترین تخفیف</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                aria-label="حذف تمام فیلترها"
                className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>
        </div>

        {/* کشوی فیلتر لمسی موبایل (Bottom Sheet) */}
        {mobileFilterSheetOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="فیلترهای کاتالوگ"
            className="md:hidden fixed inset-0 z-[180] flex flex-col justify-end"
            dir="rtl"
          >
            <div
              className="absolute inset-0 bg-black/55 backdrop-blur-sm"
              onClick={() => setMobileFilterSheetOpen(false)}
            />
            <div className="relative w-full max-h-[85dvh] rounded-t-[2rem] bg-[var(--modal-bg)] border-t border-[var(--card-border)] shadow-2xl flex flex-col overflow-hidden text-xs">
              <div className="w-full flex justify-center pt-3">
                <div className="w-12 h-1.5 rounded-full bg-[var(--card-border)]" />
              </div>
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--card-border)]">
                <span className="font-black text-sm text-[var(--text-primary)]">
                  فیلترهای کاتالوگ
                </span>
                <button
                  type="button"
                  onClick={() => setMobileFilterSheetOpen(false)}
                  aria-label="بستن فیلترها"
                  className="w-9 h-9 rounded-full bg-[var(--input-bg)] border border-[var(--card-border)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                <div className="space-y-2">
                  <span className="text-[11px] font-black text-[var(--text-secondary)] block">
                    وضعیت کالا:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setOnlyAvailable(!onlyAvailable);
                      }}
                      className={
                        "p-3 rounded-2xl font-black flex items-center justify-center gap-1.5 transition cursor-pointer border " +
                        (onlyAvailable
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-[var(--input-bg)] text-[var(--text-secondary)] border-[var(--card-border)]")
                      }
                    >
                      <Check size={14} />
                      <span>فقط موجودها</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setOnlyDiscounted(!onlyDiscounted);
                      }}
                      className={
                        "p-3 rounded-2xl font-black flex items-center justify-center gap-1.5 transition cursor-pointer border " +
                        (onlyDiscounted
                          ? "bg-rose-600 text-white border-rose-600"
                          : "bg-[var(--input-bg)] text-[var(--text-secondary)] border-[var(--card-border)]")
                      }
                    >
                      <Check size={14} />
                      <span>فقط تخفیف‌دار</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-[11px] font-black text-[var(--text-secondary)] block">
                    محدوده قیمت (تومان):
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      placeholder="از قیمت"
                      value={minPrice}
                      onChange={(e) =>
                        setMinPrice(e.target.value ? Number(e.target.value) : "")
                      }
                      className="w-1/2 p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono text-center text-xs outline-none focus:border-[var(--accent-blue)]"
                    />
                    <span className="text-[var(--text-secondary)] font-bold">-</span>
                    <input
                      type="number"
                      placeholder="تا قیمت"
                      value={maxPrice}
                      onChange={(e) =>
                        setMaxPrice(e.target.value ? Number(e.target.value) : "")
                      }
                      className="w-1/2 p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono text-center text-xs outline-none focus:border-[var(--accent-blue)]"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-[11px] font-black text-[var(--text-secondary)] block">
                    دسته‌بندی:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedCategory("all");
                      }}
                      className={
                        "px-3 py-2 rounded-xl font-bold transition cursor-pointer " +
                        (selectedCategory === "all"
                          ? "bg-[var(--accent-blue)] text-white"
                          : "bg-[var(--input-bg)] text-[var(--text-secondary)]")
                      }
                    >
                      {"همه کالاها (" + products.length + ")"}
                    </button>
                    {Object.entries(categories).map(([catName, count]) => (
                      <button
                        key={catName}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setSelectedCategory(catName);
                        }}
                        className={
                          "px-3 py-2 rounded-xl font-bold transition cursor-pointer " +
                          (selectedCategory === catName
                            ? "bg-[var(--accent-blue)] text-white"
                            : "bg-[var(--input-bg)] text-[var(--text-secondary)]")
                        }
                      >
                        {catName + " (" + count + ")"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] border-t border-[var(--card-border)] flex items-center gap-2.5 bg-[var(--modal-bg)]">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      resetAllFilters();
                      setMobileFilterSheetOpen(false);
                    }}
                    className="px-4 h-12 rounded-2xl bg-rose-500/15 text-rose-500 font-black cursor-pointer shrink-0"
                  >
                    پاکسازی
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setMobileFilterSheetOpen(false);
                  }}
                  className="flex-1 h-12 rounded-2xl bg-[var(--accent-blue)] text-white font-black text-xs shadow-lg cursor-pointer"
                >
                  {"مشاهده " + filteredProducts.length.toLocaleString("fa-IR") + " کالا"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* پنل فیلتراسیون چندبعدی — دسکتاپ */}
        <div className="hidden md:block p-5 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-md space-y-4 text-xs">
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-[var(--text-secondary)] block">
              دسته‌بندی محصول:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedCategory("all");
                }}
                className={
                  "px-3 py-1.5 rounded-xl font-bold transition cursor-pointer " +
                  (selectedCategory === "all"
                    ? "bg-[var(--accent-blue)] text-white shadow"
                    : "bg-[var(--input-bg)] text-[var(--text-secondary)]")
                }
              >
                {"همه کالاها (" + products.length + ")"}
              </button>
              {Object.entries(categories).map(([catName, count]) => (
                <button
                  key={catName}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedCategory(catName);
                  }}
                  className={
                    "px-3 py-1.5 rounded-xl font-bold transition cursor-pointer " +
                    (selectedCategory === catName
                      ? "bg-[var(--accent-blue)] text-white shadow"
                      : "bg-[var(--input-bg)] text-[var(--text-secondary)]")
                  }
                >
                  {catName + " (" + count + ")"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[var(--card-border)] items-center">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setOnlyAvailable(!onlyAvailable);
                }}
                className={
                  "px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer " +
                  (onlyAvailable
                    ? "bg-emerald-600 text-white shadow"
                    : "bg-[var(--input-bg)] text-[var(--text-secondary)] border border-[var(--card-border)]")
                }
              >
                <Check
                  size={14}
                  className={onlyAvailable ? "opacity-100" : "opacity-40"}
                />
                فقط کالاهای موجود
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setOnlyDiscounted(!onlyDiscounted);
                }}
                className={
                  "px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer " +
                  (onlyDiscounted
                    ? "bg-rose-600 text-white shadow"
                    : "bg-[var(--input-bg)] text-[var(--text-secondary)] border border-[var(--card-border)]")
                }
              >
                <Check
                  size={14}
                  className={onlyDiscounted ? "opacity-100" : "opacity-40"}
                />
                فقط تخفیف‌دارها
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder="از قیمت (تومان)"
                value={minPrice}
                onChange={(e) =>
                  setMinPrice(e.target.value ? Number(e.target.value) : "")
                }
                className="w-1/2 p-2.5 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono text-center text-xs outline-none focus:border-[var(--accent-blue)]"
              />
              <span className="text-slate-400 font-bold">-</span>
              <input
                type="number"
                placeholder="تا قیمت (تومان)"
                value={maxPrice}
                onChange={(e) =>
                  setMaxPrice(e.target.value ? Number(e.target.value) : "")
                }
                className="w-1/2 p-2.5 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono text-center text-xs outline-none focus:border-[var(--accent-blue)]"
              />
            </div>

            <div className="flex items-center justify-start md:justify-end gap-2">
              <select
                value={sortBy}
                onChange={(e: any) => setSortBy(e.target.value)}
                className="bg-[var(--input-bg)] border border-[var(--card-border)] rounded-xl px-3.5 py-2.5 text-xs font-bold cursor-pointer outline-none text-[var(--text-primary)]"
              >
                <option value="newest">جدیدترین</option>
                <option value="price_asc">ارزان‌ترین</option>
                <option value="price_desc">گران‌ترین</option>
                <option value="discount">بیشترین تخفیف</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="p-2.5 px-3.5 rounded-xl bg-rose-500/15 text-rose-500 hover:bg-rose-500 hover:text-white font-bold transition flex items-center gap-1 cursor-pointer"
                  title="پاکسازی فیلترها"
                >
                  <RotateCcw size={13} />
                  <span>حذف فیلترها</span>
                </button>
              )}
            </div>
          </div>
        </div>
        {/* گرید کالاها */}
        <div>
          {loading ? (
            <div className="text-center py-24 text-xs font-bold text-[var(--text-secondary)]">
              در حال بارگذاری کاتالوگ...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-[var(--modal-bg)] border border-[var(--card-border)] rounded-3xl p-16 text-center text-xs font-bold text-[var(--text-secondary)] space-y-2">
              <span className="text-3xl block">🔍</span>
              <p>کالایی مطابق با فیلترهای انتخابی شما یافت نشد.</p>
              <button
                onClick={resetAllFilters}
                className="text-[var(--accent-blue)] hover:underline font-bold mt-2 cursor-pointer"
              >
                مشاهده مجدد همه محصولات
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-4 md:gap-6">
              {filteredProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}