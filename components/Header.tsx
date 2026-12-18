// File Path: components/Header.tsx
"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCart } from "@/context/CartContext";
import { useSiteInfo } from "@/context/SiteInfoContext";
import { soundEngine } from "@/lib/soundEngine";
import { themeEngine } from "@/lib/themeEngine";
import { DEFAULT_HEADER_CONFIG } from "@/services/siteInfoService";
import { supabase } from "@/lib/supabase";
import AnimatedLogo from "@/components/AnimatedLogo";

function resolveSafeUrl(val: any): string {
  if (typeof val !== "string") return "";
  const clean = val.trim();
  if (!clean) return "";
  if (clean.includes(".supabase.co/storage/")) {
    return "/api/media-proxy?url=" + encodeURIComponent(clean);
  }
  return clean;
}

interface ActiveAnnouncement {
  id: string;
  code: string;
  text: string;
  targetType: string;
}

interface SearchCatalogProduct {
  id: string;
  title: string;
  category: string;
  brand?: string;
  price: number;
  discount_price?: number | null;
  image: string;
  stock: number;
}

interface DynamicCategoryItem {
  name: string;
  count?: number;
}

interface SearchBlogPost {
  id: string;
  title: string;
  slug: string;
  category: string;
}

export default function Header() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { openCart, totalItems } = useCart();
  const { siteInfo, refresh: refreshSiteInfo } = useSiteInfo();

  const layoutCfg = siteInfo?.homepage_layout_config || {};
  const persisted = layoutCfg?._persisted_identity || {};
  const sysSettings =
    siteInfo?.settings ||
    siteInfo?.system_settings ||
    layoutCfg?.system_settings ||
    {};
  const headerCfg = layoutCfg?.header || DEFAULT_HEADER_CONFIG;
  const tbCfg =
    siteInfo?.theme_builder_config || layoutCfg?.theme_builder_config || {};
  const themeHeader = tbCfg?.globalHeader || {};
  const deviceOffers = tbCfg?.deviceOffers || layoutCfg?.deviceOffers || {};
  const annCfg = headerCfg?.announcement || {};

  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [userLabel, setUserLabel] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [annDismissed, setAnnDismissed] = useState(false);
  const [offerDismissed, setOfferDismissed] = useState(false);
  const [copiedCoupon, setCopiedCoupon] = useState<string | null>(null);
  const [currentDevice, setCurrentDevice] = useState<
    "mobile" | "tablet" | "desktop"
  >("desktop");

  const [couponAnnouncements, setCouponAnnouncements] = useState<
    ActiveAnnouncement[]
  >([]);
  const [activeCouponCodes, setActiveCouponCodes] = useState<Set<string>>(
    new Set()
  );
  const [couponsLoaded, setCouponsLoaded] = useState(false);
  const [activeAnnIndex, setActiveAnnIndex] = useState(0);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchProducts, setSearchProducts] = useState<SearchCatalogProduct[]>(
    []
  );
  const [searchPosts, setSearchPosts] = useState<SearchBlogPost[]>([]);
  const [dynamicCategories, setDynamicCategories] = useState<
    DynamicCategoryItem[]
  >([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [activeResultIdx, setActiveResultIdx] = useState(-1);
  const [activeMegaMenuId, setActiveMegaMenuId] = useState<string | null>(null);
  const [expandedMobileMenuId, setExpandedMobileMenuId] = useState<
    string | null
  >(null);
  const [searchIndexLoaded, setSearchIndexLoaded] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);
  const megaMenuCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const cancelMegaMenuClose = useCallback(() => {
    if (megaMenuCloseTimerRef.current) {
      clearTimeout(megaMenuCloseTimerRef.current);
      megaMenuCloseTimerRef.current = null;
    }
  }, []);

  const scheduleMegaMenuClose = useCallback(() => {
    cancelMegaMenuClose();
    megaMenuCloseTimerRef.current = setTimeout(() => {
      setActiveMegaMenuId(null);
    }, 180);
  }, [cancelMegaMenuClose]);

  useEffect(() => {
    return () => cancelMegaMenuClose();
  }, [cancelMegaMenuClose]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 120);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setActiveResultIdx(-1);
  }, [debouncedQuery, searchOpen]);

  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("axon_recent_searches") || "[]"
      );
      if (Array.isArray(saved)) {
        setRecentSearches(
          saved
            .map((x) => String(x || "").trim())
            .filter(Boolean)
            .slice(0, 5)
        );
      }
    } catch {}
  }, []);

  const saveRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((t) => t !== clean)].slice(0, 5);
      try {
        localStorage.setItem("axon_recent_searches", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem("axon_recent_searches");
    } catch {}
  }, []);

  const loadDynamicCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/categories?t=" + Date.now(), {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      const rawCats = Array.isArray(json.categories)
        ? json.categories
        : Array.isArray(json.data)
        ? json.data
        : Array.isArray(json)
        ? json
        : [];
      const parsed: DynamicCategoryItem[] = rawCats
        .map((c: any) => {
          if (typeof c === "string") return { name: c.trim() };
          return {
            name: String(c?.name || c?.title || c?.category || "").trim(),
            count:
              c?.count !== undefined
                ? Number(c.count)
                : c?.product_count !== undefined
                ? Number(c.product_count)
                : undefined,
          };
        })
        .filter((c: DynamicCategoryItem) => Boolean(c.name));
      if (parsed.length > 0) {
        setDynamicCategories(parsed);
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadDynamicCategories();
  }, [loadDynamicCategories]);

  const loadSearchIndex = useCallback(
    async (force = false) => {
      if (!force && (searchIndexLoaded || searchLoading)) return;
      setSearchLoading(true);
      try {
        const [prodRes, blogRes] = await Promise.allSettled([
          fetch("/api/products?t=" + Date.now(), { cache: "no-store" }),
          fetch("/api/blogs?published=true&t=" + Date.now(), {
            cache: "no-store",
          }),
        ]);

        if (prodRes.status === "fulfilled" && prodRes.value.ok) {
          const pJson = await prodRes.value.json();
          const rawList = Array.isArray(pJson.data)
            ? pJson.data
            : Array.isArray(pJson.products)
            ? pJson.products
            : [];
          const mapped: SearchCatalogProduct[] = rawList.map((p: any) => {
            const firstImg =
              (Array.isArray(p.images) && p.images[0]) ||
              p.image ||
              p.image_url ||
              "";
            return {
              id: String(p.id),
              title: String(p.title || p.name || "کالای دیجیتال"),
              category: String(p.category || "کالای دیجیتال"),
              brand: String(p.brand || p.specs_jsonb?.brand || "").trim(),
              price: Number(p.price || 0),
              discount_price:
                p.discount_price && Number(p.discount_price) > 0
                  ? Number(p.discount_price)
                  : null,
              image: resolveSafeUrl(firstImg) || "/placeholder.png",
              stock:
                p.stock !== undefined && p.stock !== null
                  ? Number(p.stock)
                  : 10,
            };
          });
          setSearchProducts(mapped);

          // تکمیل دسته‌بندی‌های پویا همراه با شمارش واقعی کالاها
          const countMap = new Map<string, number>();
          mapped.forEach((item) => {
            const cat = item.category.trim();
            if (!cat) return;
            countMap.set(cat, (countMap.get(cat) || 0) + 1);
          });
          if (countMap.size > 0) {
            setDynamicCategories((prev) => {
              const merged = new Map<string, DynamicCategoryItem>();
              prev.forEach((c) => merged.set(c.name, c));
              countMap.forEach((count, name) => {
                merged.set(name, { name, count });
              });
              return Array.from(merged.values());
            });
          }
        }

        if (blogRes.status === "fulfilled" && blogRes.value.ok) {
          const bJson = await blogRes.value.json();
          const rawPosts = Array.isArray(bJson.posts)
            ? bJson.posts
            : Array.isArray(bJson.data)
            ? bJson.data
            : [];
          setSearchPosts(
            rawPosts.map((b: any) => ({
              id: String(b.id),
              title: String(b.title || "مقاله تخصصی"),
              slug: String(b.slug || b.id),
              category: String(b.category || "مجله تخصصی"),
            }))
          );
        }
        setSearchIndexLoaded(true);
      } catch {
      } finally {
        setSearchLoading(false);
      }
    },
    [searchIndexLoaded, searchLoading]
  );

  useEffect(() => {
    const onProductsUpdated = () => {
      setSearchIndexLoaded(false);
      loadDynamicCategories();
    };
    window.addEventListener("products_updated", onProductsUpdated);
    return () =>
      window.removeEventListener("products_updated", onProductsUpdated);
  }, [loadDynamicCategories]);

  const searchResults = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const quickCategories = dynamicCategories.slice(0, 8).map((c) => c.name);

    if (q.length < 2) {
      return {
        products: searchProducts.slice(0, 6),
        categories: quickCategories,
        posts: [] as SearchBlogPost[],
        isSuggested: true,
      };
    }

    const matchedProducts = searchProducts
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.brand ? p.brand.toLowerCase().includes(q) : false)
      )
      .slice(0, 8);

    const catSet = new Set<string>();
    dynamicCategories.forEach((c) => {
      if (c.name.toLowerCase().includes(q)) catSet.add(c.name);
    });
    searchProducts.forEach((p) => {
      if (p.category.toLowerCase().includes(q)) {
        catSet.add(p.category);
      }
    });

    const matchedPosts = searchPosts
      .filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q)
      )
      .slice(0, 3);

    return {
      products: matchedProducts,
      categories: Array.from(catSet).slice(0, 5),
      posts: matchedPosts,
      isSuggested: false,
    };
  }, [debouncedQuery, searchProducts, searchPosts, dynamicCategories]);

  const navigableSearchTargets = useMemo(() => {
    const list: Array<{ href: string; label: string }> = [];
    searchResults.products.forEach((p) =>
      list.push({ href: `/products/${p.id}`, label: p.title })
    );
    searchResults.posts.forEach((b) =>
      list.push({
        href: `/blog/${encodeURIComponent(b.slug)}`,
        label: b.title,
      })
    );
    return list;
  }, [searchResults.products, searchResults.posts]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (navigableSearchTargets.length === 0) return;
      setActiveResultIdx((prev) => (prev + 1) % navigableSearchTargets.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (navigableSearchTargets.length === 0) return;
      setActiveResultIdx((prev) =>
        prev <= 0 ? navigableSearchTargets.length - 1 : prev - 1
      );
    } else if (e.key === "Enter") {
      if (
        activeResultIdx >= 0 &&
        activeResultIdx < navigableSearchTargets.length
      ) {
        e.preventDefault();
        const target = navigableSearchTargets[activeResultIdx];
        saveRecentSearch(searchQuery || target.label);
        setSearchOpen(false);
        router.push(target.href);
      } else if (searchQuery.trim().length >= 2) {
        saveRecentSearch(searchQuery);
      }
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
        setActiveMegaMenuId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setActiveMegaMenuId(null);
        setMobileMenuOpen(false);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setMobileMenuOpen(false);
        setActiveMegaMenuId(null);
        setSearchOpen(true);
        loadSearchIndex();
        setTimeout(() => {
          if (window.innerWidth >= 768) {
            searchInputRef.current?.focus();
          } else {
            mobileSearchInputRef.current?.focus();
          }
        }, 40);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [loadSearchIndex]);

  const rawHeaderLogo =
    sysSettings.logo_url !== undefined &&
    String(sysSettings.logo_url).trim() !== ""
      ? String(sysSettings.logo_url)
      : themeHeader.logoUrl !== undefined
      ? String(themeHeader.logoUrl)
      : persisted.logo_url !== undefined
      ? String(persisted.logo_url)
      : String(siteInfo?.logo_url || "");

  const syncAnnouncements = useCallback(async () => {
    try {
      const res = await fetch(`/api/public/coupons?t=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        const activeCoupons = Array.isArray(json.coupons) ? json.coupons : [];

        setActiveCouponCodes(
          new Set(
            activeCoupons.map((c: any) =>
              String(c.code || "").trim().toUpperCase()
            )
          )
        );

        let usedLocal: string[] = [];
        try {
          usedLocal = JSON.parse(
            localStorage.getItem("axon_used_coupons") || "[]"
          );
        } catch {}

        const validList: ActiveAnnouncement[] = activeCoupons
          .filter(
            (c: any) =>
              c.publish_to_header !== false && !usedLocal.includes(c.code)
          )
          .map((c: any) => {
            const isPct =
              (c.discount_type || c.type || "percent") === "percent";
            const val = Number(
              c.discount_percent ??
                c.value ??
                c.discount_value ??
                c.discount_amount ??
                0
            );
            const valStr = isPct
              ? `${val}٪ تخفیف`
              : `${val.toLocaleString("fa-IR")} تومان تخفیف`;
            let targetLabel = "روی کل سبد خرید";
            if (c.target_type === "product") targetLabel = "روی کالای منتخب";
            if (c.target_type === "category")
              targetLabel = `روی محصولات دسته‌بندی ${c.target_id || ""}`;

            return {
              id: c.id,
              code: c.code,
              text: `🔥 جشنواره ویژه! با وارد کردن کد «${c.code}» ${valStr} ${targetLabel} دریافت کنید`,
              targetType: c.target_type,
            };
          });

        setCouponAnnouncements(validList);
      }
    } catch {
    } finally {
      setCouponsLoaded(true);
    }
  }, []);

  const customAnnouncementText = String(
    sysSettings.header_announcement ??
      themeHeader.announcementText ??
      persisted.header_announcement ??
      siteInfo?.header_announcement ??
      ""
  ).trim();

  const isCustomAnnouncementEnabled =
    sysSettings.header_announcement_enabled !== false &&
    themeHeader.showAnnouncement !== false;

  const announcements: ActiveAnnouncement[] = useMemo(() => {
    const merged: ActiveAnnouncement[] = [];
    if (isCustomAnnouncementEnabled && customAnnouncementText) {
      const codeMatch = customAnnouncementText.match(
        /کد\s*[«"']?([A-Z0-9_-]{3,20})[»"']?/i
      );
      const referencedCode = codeMatch?.[1]?.toUpperCase() || "";
      const isStaleDeletedCoupon =
        Boolean(referencedCode) &&
        couponsLoaded &&
        !activeCouponCodes.has(referencedCode);

      if (!isStaleDeletedCoupon) {
        merged.push({
          id: "global-site-announcement",
          code: "",
          text: customAnnouncementText,
          targetType: "global",
        });
      }
    }
    return [...merged, ...couponAnnouncements];
  }, [
    isCustomAnnouncementEnabled,
    customAnnouncementText,
    couponAnnouncements,
    couponsLoaded,
    activeCouponCodes,
  ]);

  useEffect(() => {
    if (activeAnnIndex >= announcements.length && announcements.length > 0) {
      setActiveAnnIndex(0);
    }
  }, [announcements.length, activeAnnIndex]);

  useEffect(() => {
    syncAnnouncements();

    const onSiteInfoUpdated = () => {
      setAnnDismissed(false);
      refreshSiteInfo();
    };

    const channel = supabase
      .channel("realtime-header-coupons")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "coupons" },
        () => {
          syncAnnouncements();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "site_info" },
        () => {
          syncAnnouncements();
          refreshSiteInfo();
        }
      )
      .subscribe();

    window.addEventListener("coupons_updated", syncAnnouncements);
    window.addEventListener("site_info_updated", onSiteInfoUpdated);

    return () => {
      window.removeEventListener("coupons_updated", syncAnnouncements);
      window.removeEventListener("site_info_updated", onSiteInfoUpdated);
      supabase.removeChannel(channel);
    };
  }, [syncAnnouncements, refreshSiteInfo]);

  useEffect(() => {
    if (announcements.length <= 1) return;
    const interval = setInterval(() => {
      setActiveAnnIndex((prev) => (prev + 1) % announcements.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [announcements.length]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const detectViewportDevice = () => {
      const w = window.innerWidth;
      if (w < 768) setCurrentDevice("mobile");
      else if (w < 1024) setCurrentDevice("tablet");
      else setCurrentDevice("desktop");
    };
    detectViewportDevice();
    window.addEventListener("resize", detectViewportDevice, { passive: true });
    return () => window.removeEventListener("resize", detectViewportDevice);
  }, []);

  const syncUserSession = useCallback(() => {
    try {
      let resolvedName = "";
      const draftRaw = localStorage.getItem("axon_checkout_form_draft_v2027");
      if (draftRaw) {
        const draft = JSON.parse(draftRaw);
        if (draft?.firstName || draft?.lastName) {
          resolvedName =
            `${draft.firstName || ""} ${draft.lastName || ""}`.trim();
        } else if (draft?.fullName && String(draft.fullName).trim().length > 1) {
          resolvedName = String(draft.fullName).trim();
        }
      }
      const local = localStorage.getItem("axon_user_session");
      if (local) {
        const parsed = JSON.parse(local);
        const rawName =
          parsed?.full_name || parsed?.name || parsed?.username || "";
        if (rawName && !/^0?9\d{9}$/.test(String(rawName).trim())) {
          setUserLabel(String(rawName).trim());
        } else if (resolvedName) {
          setUserLabel(resolvedName);
        } else if (parsed?.phone) {
          setUserLabel(String(parsed.phone).trim());
        } else {
          setUserLabel("پنل کاربری");
        }
        return true;
      }
      setUserLabel(null);
      return false;
    } catch {
      setUserLabel(null);
      return false;
    }
  }, []);

  useEffect(() => {
    setIsHydrated(true);
    themeEngine.initThemeListener();
    if (typeof document !== "undefined") {
      const domDark =
        document.documentElement.classList.contains("dark") ||
        document.documentElement.getAttribute("data-theme") === "dark";
      setIsDarkMode(domDark);
    }
    const hasLocal = syncUserSession();
    if (!hasLocal) {
      fetch("/api/user/session", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json?.authenticated && json?.user) {
            localStorage.setItem(
              "axon_user_session",
              JSON.stringify(json.user)
            );
            syncUserSession();
          }
        })
        .catch(() => {});
    }

    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    const onThemeChanged = (e: any) => {
      if (e?.detail) setIsDarkMode(e.detail === "dark");
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("user_auth_changed", syncUserSession);
    window.addEventListener("theme_changed", onThemeChanged);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("user_auth_changed", syncUserSession);
      window.removeEventListener("theme_changed", onThemeChanged);
    };
  }, [syncUserSession]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setActiveMegaMenuId(null);
  }, [pathname]);

  const toggleTheme = () => {
    soundEngine.playClick();
    const currentlyDark =
      typeof document !== "undefined"
        ? document.documentElement.classList.contains("dark") ||
          document.documentElement.getAttribute("data-theme") === "dark"
        : isDarkMode;
    const next = !currentlyDark;
    setIsDarkMode(next);
    themeEngine.applyTheme(next ? "dark" : "light", true);
  };

  const copyHeaderCoupon = (code: string) => {
    if (!code) return;
    soundEngine.playSuccess();
    navigator.clipboard?.writeText(code);
    setCopiedCoupon(code);
    setTimeout(() => setCopiedCoupon(null), 2500);
  };

  if (headerCfg.show === false) return null;

  const variantMode = themeHeader.variant || headerCfg.variant || "capsule";
  const isCapsule = variantMode !== "full-width";

  const brandName =
    sysSettings.site_name !== undefined &&
    String(sysSettings.site_name).trim() !== ""
      ? String(sysSettings.site_name).trim()
      : themeHeader.brandName !== undefined
      ? String(themeHeader.brandName).trim()
      : String(persisted.site_name ?? siteInfo?.site_name ?? "").trim();

  const menuFontSize = Number(
    themeHeader.menuFontSize || headerCfg?.menu?.fontSize || 12
  );
  const logoWidth = Number(
    themeHeader.logoWidth || headerCfg?.brand?.logoWidth || 44
  );
  const logoHeight = Number(
    themeHeader.logoHeight || headerCfg?.brand?.logoHeight || 44
  );
  const logoRadius = themeHeader.logoRadius || "12px";
  const logoFit = themeHeader.logoObjectFit || "contain";
  const baseHeight = Number(themeHeader.height || headerCfg.height || 64);

  const navMenuFromDb =
    siteInfo?.navigation_menu || layoutCfg?.navigation_menu;
  const menuItems =
    Array.isArray(navMenuFromDb) && navMenuFromDb.length > 0
      ? navMenuFromDb
          .filter((m: any) => m.is_active !== false)
          .map((m: any) => ({
            id: m.id,
            title: m.title,
            url: m.url || "/products",
            children: Array.isArray(m.children) ? m.children : [],
          }))
      : (headerCfg?.menu?.items || DEFAULT_HEADER_CONFIG.menu.items).filter(
          (m: any) => m.show !== false
        );

  const isPhoneLabel = Boolean(userLabel && /^0?9\d{9}$/.test(userLabel));
  const currentAnnouncement = announcements[activeAnnIndex];
  const showAnnouncement = Boolean(currentAnnouncement && !annDismissed);

  const activeDeviceOffer = deviceOffers?.[currentDevice];
  const showDeviceOffer =
    Boolean(activeDeviceOffer?.enabled) &&
    Boolean(activeDeviceOffer?.text) &&
    !offerDismissed;

  const activeMegaItem = useMemo(() => {
    if (!activeMegaMenuId) return null;
    return (
      menuItems.find((m: any) => String(m.id) === String(activeMegaMenuId)) ||
      null
    );
  }, [activeMegaMenuId, menuItems]);

  const itemSupportsMegaMenu = (item: any) => {
    const hasCustomSub =
      Array.isArray(item.children) && item.children.length > 0;
    const isCatalogLink =
      String(item.url || "").trim() === "/products" &&
      dynamicCategories.length > 0;
    return hasCustomSub || isCatalogLink;
  };

  return (
    <>
      <div
        ref={searchContainerRef}
        className="fixed top-0 inset-x-0 z-40 flex flex-col items-center pointer-events-none"
        dir="rtl"
      >
        {showAnnouncement && (
          <div
            style={{
              backgroundColor: annCfg.backgroundColor || "#0284c7",
              color: annCfg.textColor || "#ffffff",
            }}
            className="w-full px-4 py-1.5 text-[11px] sm:text-xs font-black text-center flex items-center justify-center gap-3 shadow-md pointer-events-auto font-sans select-text transition-all duration-300"
          >
            <span className="truncate max-w-3xl">
              {currentAnnouncement.text}
            </span>

            {currentAnnouncement.code && (
              <button
                type="button"
                onClick={() => copyHeaderCoupon(currentAnnouncement.code)}
                className="px-2 py-0.5 rounded-lg bg-white/20 hover:bg-white/30 text-white font-mono text-[10px] font-black cursor-pointer transition shrink-0"
                title="برای کپی کد تخفیف کلیک کنید"
              >
                {copiedCoupon === currentAnnouncement.code
                  ? "کپی شد ✓"
                  : "📋 کپی کد"}
              </button>
            )}

            {announcements.length > 1 && (
              <span className="text-[9px] opacity-75 font-mono">
                ({activeAnnIndex + 1}/{announcements.length})
              </span>
            )}

            <button
              type="button"
              onClick={() => setAnnDismissed(true)}
              className="w-5 h-5 rounded-full bg-black/20 hover:bg-black/35 flex items-center justify-center text-[10px] cursor-pointer shrink-0 transition"
              aria-label="بستن اعلان"
            >
              ✕
            </button>
          </div>
        )}

        {showDeviceOffer && (
          <div
            style={{
              backgroundColor: activeDeviceOffer.bgColor || "#0f172a",
              color: activeDeviceOffer.textColor || "#38bdf8",
            }}
            className="w-full px-3 py-1.5 text-[11px] font-black flex flex-wrap items-center justify-center gap-2 border-b border-white/10 shadow-md pointer-events-auto font-sans select-text"
          >
            {activeDeviceOffer.badge && (
              <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px]">
                {activeDeviceOffer.badge}
              </span>
            )}
            <span>{activeDeviceOffer.text}</span>
            {activeDeviceOffer.couponCode && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(activeDeviceOffer.couponCode);
                  soundEngine.playSuccess();
                  setCopiedCoupon(activeDeviceOffer.couponCode);
                  setTimeout(() => setCopiedCoupon(null), 2500);
                }}
                className="px-2.5 py-0.5 rounded-lg bg-emerald-500 text-slate-950 font-mono text-[10px] font-black cursor-pointer hover:opacity-90 transition"
              >
                {copiedCoupon === activeDeviceOffer.couponCode
                  ? "کپی شد ✓"
                  : "کد: " + activeDeviceOffer.couponCode}
              </button>
            )}
            {activeDeviceOffer.ctaText && (
              <Link
                href={activeDeviceOffer.ctaUrl || "/products"}
                className="underline hover:opacity-80 text-[10px]"
              >
                {activeDeviceOffer.ctaText} ←
              </Link>
            )}
            <button
              type="button"
              onClick={() => setOfferDismissed(true)}
              className="w-4 h-4 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center text-[9px] cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        <header
          data-axon-header="main"
          data-hydrated={isHydrated ? "true" : "false"}
          className="w-full px-3 sm:px-6 pt-2.5 pointer-events-auto transition-all duration-300"
        >
          <div
            style={{
              maxWidth: (headerCfg.maxWidth || 1280) + "px",
              height:
                isScrolled && headerCfg.shrinkOnScroll
                  ? Math.max(48, baseHeight - 6) + "px"
                  : baseHeight + "px",
            }}
            className={
              "mx-auto w-full px-4 sm:px-6 transition-all duration-300 flex items-center justify-between gap-3 border shadow-xl backdrop-blur-2xl " +
              (isCapsule ? "rounded-full" : "rounded-2xl") +
              " glass-header"
            }
          >
            <div className="flex items-center gap-4 lg:gap-6 min-w-0">
              <Link
                href="/"
                onClick={() => soundEngine.playClick()}
                className="flex items-center gap-2.5 text-sm sm:text-base font-black tracking-tight text-[var(--text-primary)] hover:opacity-90 transition shrink-0"
              >
                <AnimatedLogo
                  variant="header"
                  srcOverride={rawHeaderLogo}
                  width={logoWidth}
                  height={logoHeight}
                  borderRadius={String(logoRadius)}
                  objectFit={logoFit as "contain" | "cover"}
                />
                {brandName ? (
                  <span className="font-black whitespace-nowrap">
                    {brandName.includes("|") ? (
                <>
                  <span>{brandName.split("|")[0].trim()}</span>
                  <span className="axon-brand-secondary">{` | ${brandName.split("|").slice(1).join("|").trim()}`}</span>
                </>
              ) : (
                brandName
              )}
                  </span>
                ) : null}
              </Link>

              {headerCfg.menu?.show !== false && (
                <nav
                  style={{ fontSize: menuFontSize + "px" }}
                  className="hidden lg:flex items-center gap-4 xl:gap-5 font-bold text-[var(--text-secondary)]"
                  aria-label="ناوبری اصلی"
                >
                  {menuItems.map((item: any) => {
                    const isActive =
                      pathname === item.url ||
                      (item.url !== "/" && pathname.startsWith(item.url));
                    const hasMega = itemSupportsMegaMenu(item);
                    const isMegaOpen =
                      activeMegaMenuId !== null &&
                      String(activeMegaMenuId) === String(item.id);

                    return (
                      <div
                        key={item.id}
                        className="relative py-2"
                        onMouseEnter={() => {
                          if (!hasMega) {
                            setActiveMegaMenuId(null);
                            return;
                          }
                          cancelMegaMenuClose();
                          setSearchOpen(false);
                          setActiveMegaMenuId(String(item.id));
                          if (String(item.url || "").trim() === "/products") {
                            loadSearchIndex();
                          }
                        }}
                        onMouseLeave={() => {
                          if (hasMega) scheduleMegaMenuClose();
                        }}
                      >
                        <div className="flex items-center gap-1">
                          <Link
                            href={item.url}
                            onClick={() => {
                              soundEngine.playClick();
                              setActiveMegaMenuId(null);
                            }}
                            className={
                              "hover:text-[var(--text-primary)] transition whitespace-nowrap " +
                              (isActive || isMegaOpen
                                ? "text-[var(--accent-blue)] font-black"
                                : "")
                            }
                          >
                            {item.title}
                          </Link>
                          {hasMega && (
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.preventDefault();
                                soundEngine.playClick();
                                setSearchOpen(false);
                                setActiveMegaMenuId(
                                  isMegaOpen ? null : String(item.id)
                                );
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  soundEngine.playClick();
                                  setSearchOpen(false);
                                  setActiveMegaMenuId(
                                    isMegaOpen ? null : String(item.id)
                                  );
                                }
                              }}
                              aria-expanded={isMegaOpen}
                              aria-label={`باز کردن زیرمجموعه ${item.title}`}
                              className={
                                "w-4 h-4 rounded-full inline-flex items-center justify-center text-[9px] transition-transform duration-200 cursor-pointer hover:text-[var(--accent-blue)] select-none " +
                                (isMegaOpen
                                  ? "rotate-180 text-[var(--accent-blue)]"
                                  : "opacity-70")
                              }
                            >
                              ▼
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </nav>
              )}
            </div>

            <div className="hidden md:flex items-center flex-1 max-w-xs xl:max-w-sm mx-2">
              <div className="relative w-full">
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onFocus={() => {
                    setActiveMegaMenuId(null);
                    setSearchOpen(true);
                    loadSearchIndex();
                  }}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (!searchOpen) setSearchOpen(true);
                    loadSearchIndex();
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="🔍 جستجو در کالاها، برند و مقالات..."
                  aria-label="جستجو در فروشگاه"
                  className="w-full py-2 px-4 pl-16 rounded-full bg-[var(--input-bg)] border border-[var(--card-border)] focus:border-[var(--accent-blue)] text-xs font-bold text-[var(--text-primary)] outline-none transition"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      searchInputRef.current?.focus();
                    }}
                    aria-label="پاک کردن عبارت جستجو"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    ✕
                  </button>
                ) : (
                  <kbd
                    dir="ltr"
                    className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold text-[var(--text-secondary)] border border-[var(--card-border)] bg-[var(--modal-bg)]/70 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  >
                    Ctrl K
                  </kbd>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  const next = !searchOpen;
                  setMobileMenuOpen(false);
                  setActiveMegaMenuId(null);
                  setSearchOpen(next);
                  if (next) {
                    loadSearchIndex();
                    setTimeout(() => mobileSearchInputRef.current?.focus(), 60);
                  }
                }}
                className="md:hidden w-9 h-9 rounded-full bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] flex items-center justify-center text-xs transition cursor-pointer"
                title="جستجو در محصولات"
                aria-label="جستجو"
              >
                🔍
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="w-9 h-9 rounded-full bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] flex items-center justify-center text-xs transition cursor-pointer"
                title="تغییر تم روز و شب"
              >
                {isDarkMode ? "🌙" : "☀️"}
              </button>

              <Link
                href={userLabel ? "/account" : "/login"}
                onClick={() => soundEngine.playClick()}
                className="hidden sm:flex px-4 py-2 rounded-full bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] text-xs font-bold text-[var(--text-primary)] transition items-center gap-1.5 max-w-[200px]"
              >
                <span>👤</span>
                {userLabel ? (
                  isPhoneLabel ? (
                    <span
                      className="font-mono font-bold tracking-tight"
                      dir="ltr"
                    >
                      {userLabel}
                    </span>
                  ) : (
                    <span className="truncate">{`سلام، ${userLabel}`}</span>
                  )
                ) : (
                  <span>حساب کاربری</span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  openCart();
                }}
                className="px-4 sm:px-5 py-2 rounded-full bg-[var(--accent-blue)] text-white text-xs font-black shadow-md hover:opacity-90 transition flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-4 h-4 text-white shrink-0"
                  aria-hidden="true"
                >
                  <circle cx="8" cy="21" r="1" />
                  <circle cx="19" cy="21" r="1" />
                  <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
                </svg>
                <span className="bg-white/20 px-2 py-0.5 rounded-full font-mono text-[11px]">
                  {totalItems}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSearchOpen(false);
                  setActiveMegaMenuId(null);
                  setMobileMenuOpen(!mobileMenuOpen);
                }}
                className="lg:hidden w-9 h-9 rounded-full bg-[var(--input-bg)] border border-[var(--card-border)] flex items-center justify-center text-sm font-bold transition cursor-pointer hover:border-[var(--accent-blue)]"
                aria-label="منوی ناوبری"
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? "✕" : "☰"}
              </button>
            </div>
          </div>
        </header>

        {/* مگا منوی پویا (دسکتاپ) */}
        {activeMegaItem && (
          <div
            onMouseEnter={cancelMegaMenuClose}
            onMouseLeave={scheduleMegaMenuClose}
            className="hidden lg:block w-full px-6 pt-2 pointer-events-auto"
          >
            <div
              className="mx-auto max-w-5xl rounded-3xl p-5 shadow-2xl border border-[var(--card-border)] animate-fadeIn"
              style={{
                background: "var(--modal-bg)",
                backdropFilter: "blur(24px) saturate(190%)",
                WebkitBackdropFilter: "blur(24px) saturate(190%)",
              }}
            >
              <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-[var(--card-border)]">
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-5 rounded-full bg-gradient-to-b from-[var(--accent-blue)] to-indigo-500" />
                  <span className="text-sm font-black text-[var(--text-primary)]">
                    {activeMegaItem.title}
                  </span>
                </div>
                <Link
                  href={activeMegaItem.url || "/products"}
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveMegaMenuId(null);
                  }}
                  className="text-xs font-black text-[var(--accent-blue)] hover:opacity-80 transition"
                >
                  مشاهده همه ←
                </Link>
              </div>

              {Array.isArray(activeMegaItem.children) &&
              activeMegaItem.children.length > 0 ? (
                <div
                  className={
                    "grid gap-4 " +
                    (activeMegaItem.children.length >= 4
                      ? "grid-cols-4"
                      : activeMegaItem.children.length === 3
                      ? "grid-cols-3"
                      : "grid-cols-2")
                  }
                >
                  {activeMegaItem.children.map((sub2: any) => (
                    <div
                      key={sub2.id}
                      className="p-3.5 rounded-2xl bg-[var(--input-bg)]/70 border border-[var(--card-border)] space-y-2"
                    >
                      <Link
                        href={sub2.url || "/products"}
                        onClick={() => {
                          soundEngine.playClick();
                          setActiveMegaMenuId(null);
                        }}
                        className="flex items-center justify-between text-xs font-black text-[var(--text-primary)] hover:text-[var(--accent-blue)] transition"
                      >
                        <span className="truncate">{sub2.title}</span>
                        <span className="text-[10px] opacity-60">←</span>
                      </Link>
                      {Array.isArray(sub2.children) &&
                        sub2.children.length > 0 && (
                          <div className="pt-1.5 border-t border-[var(--card-border)]/70 space-y-1">
                            {sub2.children.map((sub3: any) => (
                              <Link
                                key={sub3.id}
                                href={sub3.url || "/products"}
                                onClick={() => {
                                  soundEngine.playClick();
                                  setActiveMegaMenuId(null);
                                }}
                                className="block px-2 py-1.5 rounded-xl text-[11px] font-bold text-[var(--text-secondary)] hover:text-[var(--accent-blue)] hover:bg-[var(--modal-bg)] transition truncate"
                              >
                                {`• ${sub3.title}`}
                              </Link>
                            ))}
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                  {dynamicCategories.map((cat) => (
                    <Link
                      key={cat.name}
                      href={`/products?category=${encodeURIComponent(cat.name)}`}
                      onClick={() => {
                        soundEngine.playClick();
                        setActiveMegaMenuId(null);
                      }}
                      className="group p-3.5 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] transition flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[var(--text-primary)] group-hover:text-[var(--accent-blue)] truncate transition">
                          {cat.name}
                        </div>
                        {cat.count !== undefined && (
                          <div className="text-[10px] font-bold text-[var(--text-secondary)] mt-0.5">
                            {`${cat.count.toLocaleString("fa-IR")} کالا`}
                          </div>
                        )}
                      </div>
                      <span className="text-xs text-[var(--accent-blue)] opacity-60 group-hover:opacity-100 shrink-0 transition">
                        ←
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* پنل جستجوی زنده آنی (Live Instant Search) */}
        {searchOpen && (
          <div className="w-full px-3 sm:px-6 pt-2 pointer-events-auto">
            <div
              className="max-w-3xl mx-auto rounded-3xl border border-[var(--card-border)] shadow-2xl p-4 sm:p-5 space-y-4 text-xs animate-fadeIn max-h-[76vh] overflow-y-auto overflow-x-hidden"
              style={{
                background: "var(--modal-bg)",
                backdropFilter: "blur(24px) saturate(190%)",
                WebkitBackdropFilter: "blur(24px) saturate(190%)",
              }}
            >
              <div className="md:hidden relative flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    ref={mobileSearchInputRef}
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="نام کالا، برند، دسته‌بندی یا مقاله..."
                    className="w-full p-3 pl-9 rounded-2xl bg-[var(--input-bg)] border border-[var(--accent-blue)] text-xs font-bold text-[var(--text-primary)] outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        mobileSearchInputRef.current?.focus();
                      }}
                      aria-label="پاک کردن متن جستجو"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[var(--text-secondary)] cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="px-3 py-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] text-xs font-black text-[var(--text-secondary)] shrink-0 cursor-pointer"
                >
                  بستن
                </button>
              </div>

              {searchQuery.trim().length < 2 && recentSearches.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-[var(--text-secondary)]">
                      🕒 جستجوهای اخیر شما
                    </span>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-[10px] font-bold text-rose-500 hover:underline cursor-pointer"
                    >
                      پاک کردن
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setSearchQuery(term);
                        }}
                        className="px-3 py-1.5 rounded-full bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] text-[11px] font-bold text-[var(--text-primary)] transition cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 animate-pulse py-2">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-2xl bg-[var(--input-bg)] flex items-center gap-3"
                    >
                      <div className="w-12 h-12 rounded-xl bg-[var(--card-border)] shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-3/4 rounded-full bg-[var(--card-border)]" />
                        <div className="h-2.5 w-1/2 rounded-full bg-[var(--card-border)]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {searchResults.categories.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[11px] font-black text-[var(--accent-blue)] block">
                        {searchResults.isSuggested
                          ? "📂 دسته‌بندی‌های فروشگاه"
                          : "📂 دسته‌بندی‌های مرتبط"}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {searchResults.categories.map((cat) => (
                          <Link
                            key={cat}
                            href={`/products?category=${encodeURIComponent(cat)}`}
                            onClick={() => {
                              soundEngine.playClick();
                              saveRecentSearch(cat);
                              setSearchOpen(false);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] font-bold text-[var(--text-primary)] transition"
                          >
                            {cat}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black text-[var(--accent-blue)]">
                        {searchResults.isSuggested
                          ? "🔥 جدیدترین کالاهای پیشنهادی"
                          : `🛍️ کالاهای منطبق (${searchResults.products.length.toLocaleString("fa-IR")} مورد)`}
                      </span>
                      <Link
                        href="/products"
                        onClick={() => {
                          soundEngine.playClick();
                          setSearchOpen(false);
                        }}
                        className="text-[11px] font-bold text-[var(--text-secondary)] hover:text-[var(--accent-blue)] shrink-0"
                      >
                        مشاهده همه کالاها ←
                      </Link>
                    </div>

                    {searchResults.products.length === 0 ? (
                      <div className="p-6 rounded-2xl bg-[var(--input-bg)] text-center text-[var(--text-secondary)] font-bold">
                        {`کالایی با عبارت «${searchQuery}» یافت نشد.`}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto">
                        {searchResults.products.map((prod, idx) => {
                          const hasDisc = Boolean(
                            prod.discount_price &&
                              prod.discount_price > 0 &&
                              prod.discount_price < prod.price
                          );
                          const effectivePrice = hasDisc
                            ? Number(prod.discount_price)
                            : prod.price;
                          const discPct =
                            hasDisc && prod.price > 0
                              ? Math.round(
                                  (1 - effectivePrice / prod.price) * 100
                                )
                              : 0;
                          const isHighlighted = activeResultIdx === idx;

                          return (
                            <Link
                              key={prod.id}
                              href={`/products/${prod.id}`}
                              onMouseEnter={() => setActiveResultIdx(idx)}
                              onClick={() => {
                                soundEngine.playClick();
                                saveRecentSearch(searchQuery || prod.title);
                                setSearchOpen(false);
                              }}
                              className={
                                "p-2.5 rounded-2xl bg-[var(--input-bg)] border transition flex items-center gap-3 min-w-0 " +
                                (isHighlighted
                                  ? "border-[var(--accent-blue)] ring-2 ring-[var(--accent-blue)]/25"
                                  : "border-[var(--card-border)] hover:border-[var(--accent-blue)]")
                              }
                            >
                              <div className="relative w-14 h-14 rounded-xl bg-[var(--modal-bg)] p-1.5 border border-[var(--card-border)] shrink-0 flex items-center justify-center">
                                <img
                                  src={prod.image}
                                  alt={prod.title}
                                  className="w-full h-full object-contain"
                                />
                                {discPct > 0 && (
                                  <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black leading-none">
                                    {`${discPct}٪`}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="font-black text-xs text-[var(--text-primary)] truncate">
                                  {prod.title}
                                </div>
                                <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)] truncate">
                                  <span>{prod.category}</span>
                                  {prod.brand && (
                                    <span className="opacity-70">
                                      {`• ${prod.brand}`}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  {prod.stock <= 0 ? (
                                    <span className="text-[10px] font-black text-rose-500">
                                      ناموجود
                                    </span>
                                  ) : (
                                    <>
                                      <span className="font-mono font-black text-[11px] text-[var(--accent-blue)]">
                                        {`${effectivePrice.toLocaleString("fa-IR")} تومان`}
                                      </span>
                                      {hasDisc && (
                                        <span className="font-mono text-[10px] line-through text-[var(--text-secondary)]">
                                          {prod.price.toLocaleString("fa-IR")}
                                        </span>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {searchResults.posts.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[var(--card-border)]">
                      <span className="text-[11px] font-black text-indigo-400 block">
                        📚 مقالات و راهنماهای مرتبط در مجله
                      </span>
                      <div className="space-y-1.5">
                        {searchResults.posts.map((post, pIdx) => {
                          const globalIdx = searchResults.products.length + pIdx;
                          const isHighlighted = activeResultIdx === globalIdx;
                          return (
                            <Link
                              key={post.id}
                              href={`/blog/${encodeURIComponent(post.slug)}`}
                              onMouseEnter={() => setActiveResultIdx(globalIdx)}
                              onClick={() => {
                                soundEngine.playClick();
                                saveRecentSearch(searchQuery || post.title);
                                setSearchOpen(false);
                              }}
                              className={
                                "block p-2.5 rounded-xl bg-[var(--input-bg)] border font-bold truncate transition " +
                                (isHighlighted
                                  ? "border-[var(--accent-blue)] text-[var(--accent-blue)]"
                                  : "border-transparent hover:border-[var(--accent-blue)] text-[var(--text-primary)]")
                              }
                            >
                              {`📄 ${post.title}`}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="hidden sm:flex items-center justify-between pt-2.5 border-t border-[var(--card-border)] text-[10px] font-bold text-[var(--text-secondary)]">
                    <span>↑↓ جابجایی • Enter باز کردن • Esc بستن</span>
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      className="hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      بستن پنل ✕
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {showAnnouncement && <div className="h-7 w-full" />}
      {showDeviceOffer && <div className="h-7 w-full" />}

      {/* منوی آکاردئونی لمسی موبایل */}
      {mobileMenuOpen && (
        <>
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden fixed inset-0 z-[35] bg-black/45 backdrop-blur-sm"
            aria-hidden="true"
          />
          <div
            className="lg:hidden fixed inset-x-0 top-[84px] z-[45] px-3"
            dir="rtl"
          >
            <div
              className="rounded-3xl border border-[var(--card-border)] shadow-2xl p-4 space-y-2 max-h-[calc(100vh-152px)] overflow-y-auto overflow-x-hidden"
              style={{
                background: "var(--modal-bg)",
                backdropFilter: "blur(24px) saturate(190%)",
                WebkitBackdropFilter: "blur(24px) saturate(190%)",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setMobileMenuOpen(false);
                  setSearchOpen(true);
                  loadSearchIndex();
                  setTimeout(() => mobileSearchInputRef.current?.focus(), 60);
                }}
                className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] text-xs font-bold text-[var(--text-secondary)] cursor-pointer"
              >
                <span>🔍 جستجوی سریع کالا و دسته‌بندی...</span>
                <span className="text-[10px] font-black text-[var(--accent-blue)]">
                  جستجو
                </span>
              </button>

              <Link
                href={userLabel ? "/account" : "/login"}
                onClick={() => {
                  soundEngine.playClick();
                  setMobileMenuOpen(false);
                }}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[var(--accent-blue)]/10 border border-[var(--accent-blue)]/20 text-xs font-black text-[var(--accent-blue)]"
              >
                <span className="text-base">👤</span>
                <span className="truncate">
                  {userLabel
                    ? `پنل کاربری (${userLabel})`
                    : "ورود / ثبت‌نام سریع"}
                </span>
              </Link>

              <div className="space-y-1.5 pt-1">
                {menuItems.map((item: any) => {
                  const hasCustomChildren =
                    Array.isArray(item.children) && item.children.length > 0;
                  const hasDynamicCats =
                    !hasCustomChildren &&
                    String(item.url || "").trim() === "/products" &&
                    dynamicCategories.length > 0;
                  const expandable = hasCustomChildren || hasDynamicCats;
                  const isExpanded =
                    expandedMobileMenuId !== null &&
                    String(expandedMobileMenuId) === String(item.id);
                  const isCurrent = pathname === item.url;

                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[var(--card-border)]/70 bg-[var(--input-bg)]/45 overflow-hidden"
                    >
                      <div className="flex items-center">
                        <Link
                          href={item.url}
                          onClick={() => {
                            soundEngine.playClick();
                            setMobileMenuOpen(false);
                          }}
                          className={
                            "flex-1 px-4 py-3 text-xs font-black transition truncate " +
                            (isCurrent
                              ? "text-[var(--accent-blue)]"
                              : "text-[var(--text-primary)]")
                          }
                        >
                          {item.title}
                        </Link>
                        {expandable && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setExpandedMobileMenuId(
                                isExpanded ? null : String(item.id)
                              );
                            }}
                            aria-expanded={isExpanded}
                            aria-label={`باز کردن زیرمجموعه ${item.title}`}
                            className="w-11 h-11 flex items-center justify-center border-r border-[var(--card-border)]/60 text-[var(--text-secondary)] cursor-pointer shrink-0"
                          >
                            <span
                              className={
                                "text-[10px] transition-transform duration-200 inline-block " +
                                (isExpanded ? "rotate-180 text-[var(--accent-blue)]" : "")
                              }
                            >
                              ▼
                            </span>
                          </button>
                        )}
                      </div>

                      {expandable && isExpanded && (
                        <div className="px-3 pb-3 pt-1.5 border-t border-[var(--card-border)]/60 space-y-1.5">
                          {hasCustomChildren
                            ? item.children.map((sub2: any) => (
                                <div key={sub2.id} className="space-y-1">
                                  <Link
                                    href={sub2.url || "/products"}
                                    onClick={() => {
                                      soundEngine.playClick();
                                      setMobileMenuOpen(false);
                                    }}
                                    className="block px-3 py-2 rounded-xl text-[11px] font-black text-[var(--text-primary)] bg-[var(--modal-bg)]/70 hover:text-[var(--accent-blue)]"
                                  >
                                    {`↳ ${sub2.title}`}
                                  </Link>
                                  {Array.isArray(sub2.children) &&
                                    sub2.children.length > 0 && (
                                      <div className="pr-3 space-y-1">
                                        {sub2.children.map((sub3: any) => (
                                          <Link
                                            key={sub3.id}
                                            href={sub3.url || "/products"}
                                            onClick={() => {
                                              soundEngine.playClick();
                                              setMobileMenuOpen(false);
                                            }}
                                            className="block px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-[var(--text-secondary)] hover:text-[var(--accent-blue)]"
                                          >
                                            {`• ${sub3.title}`}
                                          </Link>
                                        ))}
                                      </div>
                                    )}
                                </div>
                              ))
                            : dynamicCategories.map((cat) => (
                                <Link
                                  key={cat.name}
                                  href={`/products?category=${encodeURIComponent(cat.name)}`}
                                  onClick={() => {
                                    soundEngine.playClick();
                                    setMobileMenuOpen(false);
                                  }}
                                  className="flex items-center justify-between px-3 py-2 rounded-xl text-[11px] font-bold text-[var(--text-primary)] bg-[var(--modal-bg)]/70 hover:text-[var(--accent-blue)]"
                                >
                                  <span className="truncate">{cat.name}</span>
                                  {cat.count !== undefined && (
                                    <span className="text-[10px] text-[var(--text-secondary)] shrink-0">
                                      {`${cat.count.toLocaleString("fa-IR")} کالا`}
                                    </span>
                                  )}
                                </Link>
                              ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
