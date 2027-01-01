// File Path: components/admin/AdminModularPages.tsx
"use client";
import React, { useState, useEffect, useCallback } from "react";
import { fetchThemeBuilderResponseCached, invalidateThemeBuilderCache } from "@/lib/clientFetchCache";
import { adminConfirm } from "@/lib/adminDialog";
import { Puck, Data } from "@measured/puck";
import "../../styles/puck-local.css";
import { puckConfig } from "@/lib/puckConfig";
import { soundEngine } from "@/lib/soundEngine";
import { supabase } from "@/lib/supabase";
import Link from "next/link";

const STORAGE_PREFIX = "axon_puck_page_data_v2026_";
const GLOBAL_NAV_KEY = "axon_global_header_footer_v2026";

interface ManagedPageItem {
  id: string;
  slug: string;
  title: string;
  meta_title?: string;
  meta_description?: string;
  is_published?: boolean;
  override_default?: boolean;
  isCore?: boolean;
}

const CORE_DEFAULT_PAGES: ManagedPageItem[] = [
  { id: "core_home", slug: "home", title: "🏠 صفحه اصلی فروشگاه", isCore: true },
  { id: "core_products", slug: "products", title: "🛍️ کاتالوگ محصولات", isCore: true },
  { id: "core_about", slug: "about", title: "ℹ️ درباره آکسون کور", isCore: true },
  { id: "core_contact", slug: "contact", title: "📞 تماس و پشتیبانی", isCore: true },
  { id: "core_privacy", slug: "privacy", title: "🔒 سیاست حریم خصوصی", isCore: true },
  { id: "core_terms", slug: "terms", title: "⚖️ قوانین و مقررات", isCore: true },
  { id: "core_refund", slug: "refund-policy", title: "💳 سیاست بازگشت کالا", isCore: true },
  { id: "core_cookie", slug: "cookie-policy", title: "🍪 سیاست کوکی‌ها", isCore: true },
  { id: "core_blog", slug: "blog", title: "📚 مجله و وبلاگ", isCore: true },
  { id: "core_news", slug: "news", title: "📡 اخبار فناوری", isCore: true },
];

const CORE_SLUGS_SET = new Set(CORE_DEFAULT_PAGES.map((p) => p.slug));

const DEFAULT_GLOBAL_HEADER = {
  type: "HeaderCapsuleBar",
  props: {
    id: "global-header-core",
    brandText: "آکسون کور | Axon Core",
    logoUrl: "",
    logoWidth: 36,
    logoHeight: 36,
    menu1Text: "کاتالوگ محصولات",
    menu1Url: "/products",
    menu2Text: "اخبار تکنولوژی",
    menu2Url: "/news",
    menu3Text: "مجله سئو",
    menu3Url: "/blog",
    menu4Text: "پیگیری سفارش",
    menu4Url: "/track-order",
    menu5Text: "تماس با ما",
    menu5Url: "/contact",
    showCart: true,
    showTheme: true,
    showUser: true,
    capsuleBg: "#07090e",
    capsuleBorder: "#27272a",
  },
};

const DEFAULT_GLOBAL_FOOTER = {
  type: "GlobalFooterBlock",
  props: {
    id: "global-footer-core",
    footerLogoUrl: "",
    brandTitle: "آکسون کور | Axon Core",
    brandSubtitle: "مرجع تخصصی تجهیزات تکنولوژی، سخت‌افزار و کالای دیجیتال",
    brandDesc: "",
    supportPhone: "09376110200",
    supportEmail: "Pouriarahimi@yahoo.com",
    warehouseAddress: "شیراز - ستارخان",
    workingHours: "شنبه تا چهارشنبه ۹:۰۰ الی ۱۸:۰۰",
    enamadCode: "7434404",
    copyrightText: "تمامی حقوق مادی و معنوی برای آکسون کور محفوظ است © 2026",
    footerBg: "#07090e",
  },
};

function sanitizeClientSlug(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\u0600-\u06FF-_]/g, "")
    .replace(/^-+|-+$/g, "");
}

function getPageSpecificBody(
  slug: string,
  title?: string,
  starterTemplate: "blank" | "landing" | "story" = "blank"
): any[] {
  const uid = String(Date.now());
  if (starterTemplate === "landing") {
    return [
      {
        type: "NativeHero3D",
        props: {
          id: "hero-" + slug + "-" + uid,
          topBadge: "🔥 پیشنهاد اختصاصی آکسون کور",
          badgeColor: "#38bdf8",
          title: title || "صفحه فرود اختصاصی",
          titleSize: 40,
          subtitle: "متن معرفی کمپین، مزایای خرید و ضمانت اصالت کالا را اینجا ویرایش کنید.",
          bgColor: "transparent",
        },
      },
      {
        type: "NativeProductCatalog",
        props: {
          id: "catalog-" + slug + "-" + uid,
          heading: "محصولات مرتبط با این صفحه",
          subtitle: "ارسال سریع با گارانتی اصالت کالا",
          limit: 8,
        },
      },
    ];
  }
  if (starterTemplate === "story" || slug === "about") {
    return [
      {
        type: "NativeHero3D",
        props: {
          id: "hero-about-" + uid,
          topBadge: "🏛️ داستان برند آکسون کور",
          badgeColor: "#38bdf8",
          title: title || "درباره فروشگاه تخصصی آکسون کور",
          titleSize: 38,
          subtitle:
            "عرضه مستقیم جدیدترین تجهیزات تکنولوژی، گجت‌های هوشمند و کالای دیجیتال با تضمین اصالت و پشتیبانی واقعی.",
          bgColor: "transparent",
        },
      },
      {
        type: "RichTextBlock",
        props: {
          id: "story-body-" + uid,
          title: "تعهد ما به اصالت و شفافیت",
          content:
            "تمامی محصولات پیش از ارسال از نظر سلامت فیزیکی و اصالت بررسی می‌شوند و همراه با پشتیبانی مستقیم آنلاین و ارسال سریع سراسری به دست شما می‌رسند.",
          bgColor: "transparent",
        },
      },
    ];
  }
  if (slug === "contact") {
    return [
      {
        type: "RichTextBlock",
        props: {
          id: "contact-main-" + uid,
          title: title || "ارتباط مستقیم با پشتیبانی آکسون کور",
          content:
            "برای پیگیری سفارش، مشاوره تخصصی خرید یا همکاری تجاری می‌توانید همه روزه از طریق گفتگوی زنده سایت یا شماره‌های پشتیبانی با ما در ارتباط باشید.",
          bgColor: "transparent",
        },
      },
    ];
  }
  if (slug === "products") {
    return [
      {
        type: "NativeProductCatalog",
        props: {
          id: "catalog-page-main",
          heading: "کاتالوگ جامع تجهیزات تکنولوژی و کالای دیجیتال",
          subtitle: "دارای گارانتی اصالت طلایی و ارسال سریع پیشتاز به سراسر کشور",
          limit: 12,
        },
      },
    ];
  }
  if (slug === "home") {
    return [
      {
        type: "NativeHero3D",
        props: {
          id: "hero-1",
          topBadge: "🚀 مرجع تخصصی تکنولوژی و کالای دیجیتال",
          badgeColor: "#38bdf8",
          title: "تجربه نسل جدید تکنولوژی و اصالت دیجیتال",
          titleSize: 42,
          subtitle:
            "تأمین و عرضه مستقیم پرچمداران سخت‌افزار، گجت‌های هوشمند و تجهیزات دیجیتال با ۱۸ ماه گارانتی طلایی.",
          bgColor: "transparent",
        },
      },
      {
        type: "NativePerspectiveSlider",
        props: {
          id: "slider-1",
          sectionTitle: "نمایشگاه سه‌بعدی تجهیزات پرچمدار",
          sectionSubtitle: "پیمایش لمسی جهت بررسی دقیق مشخصات و گارانتی",
        },
      },
      {
        type: "NativeProductCatalog",
        props: {
          id: "catalog-1",
          heading: "کاتالوگ تجهیزات تخصصی و کالای دیجیتال",
          subtitle: "تمامی کالاها با گارانتی اصالت طلایی عرضه می‌شوند",
          limit: 8,
        },
      },
    ];
  }
  return [
    {
      type: "RichTextBlock",
      props: {
        id: "custom-page-" + slug + "-" + uid,
        title: title || "صفحه اختصاصی",
        content:
          "محتوای اختصاصی این صفحه را از پنل سمت راست ویرایش کنید یا بلوک‌های جدید (هیرو سه‌بعدی، کاتالوگ محصولات، متن غنی و...) را از ستون کناری به صفحه بکشید.",
        bgColor: "transparent",
      },
    },
  ];
}

export default function AdminModularPages() {
  const [pages, setPages] = useState<ManagedPageItem[]>(CORE_DEFAULT_PAGES);
  const [products, setProducts] = useState<Array<{ id: string; title: string; price: number }>>([]);
  const [currentSlug, setCurrentSlug] = useState<string>("home");
  const [pageData, setPageData] = useState<Data | null>(null);
  const [renderKey, setRenderKey] = useState<string>("init");
  const [loading, setLoading] = useState(true);
  const [savingMeta, setSavingMeta] = useState(false);
  const [addingMenu, setAddingMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [viewportMode, setViewportMode] = useState<"desktop" | "mobile" | "tablet">("desktop");
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState<boolean>(false);
  const [dupTitle, setDupTitle] = useState<string>("");
  const [dupSlug, setDupSlug] = useState<string>("");

  // تنظیمات سئو، انتشار و جایگزینی صفحه فعال
  const [editPageTitle, setEditPageTitle] = useState<string>("صفحه اصلی فروشگاه");
  const [editMetaTitle, setEditMetaTitle] = useState<string>("");
  const [editMetaDesc, setEditMetaDesc] = useState<string>("");
  const [editIsPublished, setEditIsPublished] = useState<boolean>(true);
  const [editOverrideDefault, setEditOverrideDefault] = useState<boolean>(false);

  // مودال صفحه جدید
  const [showNewPageModal, setShowNewPageModal] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");
  const [newPageMetaTitle, setNewPageMetaTitle] = useState("");
  const [newPageMetaDesc, setNewPageMetaDesc] = useState("");
  const [newPageTemplate, setNewPageTemplate] = useState<"blank" | "landing" | "story">("landing");
  const [newPageAddToMenu, setNewPageAddToMenu] = useState(false);

  // مودال ساخت ۱-کلیکی لندینگ‌پیج تبلیغاتی متصل به محصول
  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [campaignTitle, setCampaignTitle] = useState("جشنواره فروش ویژه با ارسال رایگان");
  const [campaignSlug, setCampaignSlug] = useState("offer-vip");
  const [campaignBadge, setCampaignBadge] = useState("🔥 تخفیف محدود ویژه کمپین تبلیغاتی");
  const [campaignProductId, setCampaignProductId] = useState("");
  const [campaignCouponCode, setCampaignCouponCode] = useState("VIP15");

  const showNotice = (msg: string, ms = 4200) => {
    setToast(msg);
    setTimeout(() => setToast(null), ms);
  };

  const getGlobalHeaderFooter = async () => {
    let headerBlock = JSON.parse(JSON.stringify(DEFAULT_GLOBAL_HEADER));
    let footerBlock = JSON.parse(JSON.stringify(DEFAULT_GLOBAL_FOOTER));

    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem(GLOBAL_NAV_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.header) headerBlock = parsed.header;
          if (parsed.footer) footerBlock = parsed.footer;
        }
      } catch {}
    }

    try {
      const tbRes = await fetchThemeBuilderResponseCached();
      if (tbRes.ok) {
        const tbJson = await tbRes.json();
        const cfg = tbJson?.config;
        if (cfg) {
          const gh = cfg.globalHeader || {};
          const gf = cfg.globalFooter || {};
          const nav = Array.isArray(cfg.navigation_menu)
            ? cfg.navigation_menu.filter((m: any) => m.is_active !== false)
            : [];

          headerBlock.props = {
            ...headerBlock.props,
            brandText: gh.brandName !== undefined ? gh.brandName : headerBlock.props.brandText,
            logoUrl: gh.logoUrl !== undefined ? gh.logoUrl : headerBlock.props.logoUrl,
            logoWidth: Number(gh.logoWidth || headerBlock.props.logoWidth || 40),
            logoHeight: Number(gh.logoHeight || headerBlock.props.logoHeight || 40),
            menu1Text: nav[0]?.title || headerBlock.props.menu1Text,
            menu1Url: nav[0]?.url || headerBlock.props.menu1Url,
            menu2Text: nav[1]?.title || headerBlock.props.menu2Text,
            menu2Url: nav[1]?.url || headerBlock.props.menu2Url,
            menu3Text: nav[2]?.title || headerBlock.props.menu3Text,
            menu3Url: nav[2]?.url || headerBlock.props.menu3Url,
            menu4Text: nav[3]?.title || headerBlock.props.menu4Text,
            menu4Url: nav[3]?.url || headerBlock.props.menu4Url,
            menu5Text: nav[4]?.title || headerBlock.props.menu5Text,
            menu5Url: nav[4]?.url || headerBlock.props.menu5Url,
          };

          footerBlock.props = {
            ...footerBlock.props,
            footerLogoUrl:
              gf.footerLogoUrl !== undefined ? gf.footerLogoUrl : footerBlock.props.footerLogoUrl,
            brandTitle: gf.brandTitle !== undefined ? gf.brandTitle : footerBlock.props.brandTitle,
            brandSubtitle:
              gf.brandSubtitle !== undefined ? gf.brandSubtitle : footerBlock.props.brandSubtitle,
            brandDesc:
              gf.brandDescription !== undefined ? gf.brandDescription : footerBlock.props.brandDesc,
            supportPhone: gf.supportPhone || footerBlock.props.supportPhone,
            supportEmail: gf.supportEmail || footerBlock.props.supportEmail,
            warehouseAddress: gf.warehouseAddress || footerBlock.props.warehouseAddress,
            workingHours: gf.workingHours || footerBlock.props.workingHours,
            enamadCode: gf.enamadCode !== undefined ? gf.enamadCode : footerBlock.props.enamadCode,
            copyrightText: gf.copyright || footerBlock.props.copyrightText,
          };
        }
      }
    } catch {}

    return { header: headerBlock, footer: footerBlock };
  };

  const fetchPagesAndProducts = useCallback(async () => {
    try {
      const [res, pRes] = await Promise.all([
        fetch("/api/pages?t=" + Date.now(), { cache: "no-store" }).catch(() => null),
        fetch("/api/products?t=" + Date.now(), { cache: "no-store" }).catch(() => null),
      ]);
      if (res && res.ok) {
        const json = await res.json();
        const map = new Map<string, ManagedPageItem>();
        CORE_DEFAULT_PAGES.forEach((cp) => map.set(cp.slug, { ...cp }));
        if (json.success && Array.isArray(json.pages)) {
          json.pages.forEach((dbP: any) => {
            if (dbP?.slug) {
              const coreDef = CORE_DEFAULT_PAGES.find((c) => c.slug === dbP.slug);
              map.set(dbP.slug, {
                id: String(dbP.id || coreDef?.id || "mod_" + dbP.slug),
                slug: dbP.slug,
                title: dbP.title || coreDef?.title || dbP.slug,
                meta_title: dbP.meta_title || "",
                meta_description: dbP.meta_description || "",
                is_published: dbP.is_published !== false,
                override_default: Boolean(dbP.override_default),
                isCore: Boolean(coreDef),
              });
            }
          });
        }
        setPages(Array.from(map.values()));
      }
      if (pRes && pRes.ok) {
        const pJson = await pRes.json();
        const pList = pJson.data || pJson.products || [];
        const mapped = (Array.isArray(pList) ? pList : []).map((p: any) => ({
          id: String(p.id),
          title: p.title || p.name || "محصول",
          price: Number(p.discount_price || p.price || 0),
        }));
        setProducts(mapped);
        if (mapped.length > 0 && !campaignProductId) {
          setCampaignProductId(mapped[0].id);
        }
      }
    } catch {}
  }, [campaignProductId]);

  const loadPage = useCallback(async (slug: string, customTitle?: string) => {
    setCurrentSlug(slug);
    setLoading(true);
    soundEngine.playClick();
    const { header: currentGlobalHeader, footer: currentGlobalFooter } =
      await getGlobalHeaderFooter();
    let targetData: Data | null = null;
    const coreDef = CORE_DEFAULT_PAGES.find((c) => c.slug === slug);
    let resolvedTitle = customTitle || coreDef?.title || slug;
    let resolvedMetaTitle = "";
    let resolvedMetaDesc = "";
    let resolvedPublished = true;
    let resolvedOverride = false;

    try {
      const res = await fetch("/api/pages?slug=" + encodeURIComponent(slug) + "&t=" + Date.now(), {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success && json.page) {
        resolvedTitle = json.page.title || resolvedTitle;
        resolvedMetaTitle = json.page.meta_title || "";
        resolvedMetaDesc = json.page.meta_description || "";
        resolvedPublished = json.page.is_published !== false;
        resolvedOverride = Boolean(json.page.override_default);
        const pd = json.page.puck_data || json.page.blocks;
        if (pd && Array.isArray(pd.content)) {
          targetData = pd;
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem(STORAGE_PREFIX + slug, JSON.stringify(targetData));
            } catch {}
          }
        }
      }
    } catch {}

    setEditPageTitle(resolvedTitle);
    setEditMetaTitle(resolvedMetaTitle);
    setEditMetaDesc(resolvedMetaDesc);
    setEditIsPublished(resolvedPublished);
    setEditOverrideDefault(resolvedOverride);

    if (!targetData && typeof window !== "undefined") {
      try {
        const local = localStorage.getItem(STORAGE_PREFIX + slug);
        if (local) {
          const parsed = JSON.parse(local);
          if (parsed && Array.isArray(parsed.content)) {
            targetData = parsed;
          }
        }
      } catch {}
    }

    let bodyBlocks = targetData?.content
      ? targetData.content.filter(
          (b: any) =>
            b.type !== "HeaderCapsuleBar" &&
            b.type !== "GlobalFooterBlock" &&
            b.type !== "GlobalHeaderMount" &&
            b.type !== "GlobalFooterMount" &&
            b.type !== "FeaturesGridBlock"
        )
      : [];

    if (bodyBlocks.length === 0) {
      bodyBlocks = getPageSpecificBody(slug, resolvedTitle);
    }

    const mergedData: Data = {
      content: [currentGlobalHeader, ...bodyBlocks, currentGlobalFooter],
      root: {
        props: {
          ...(targetData?.root?.props || {}),
          title: resolvedTitle,
        },
      },
      zones: (targetData as any)?.zones || {},
    };

    setPageData(mergedData);
    setRenderKey(slug + "_" + Date.now());
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchPagesAndProducts();
    loadPage("home");
    const ch = supabase
      .channel("realtime-admin-modular-pages")
      .on("postgres_changes", { event: "*", schema: "public", table: "modular_pages" }, () => {
        fetchPagesAndProducts();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [fetchPagesAndProducts, loadPage]);

  const addRouteToHeaderMenu = async (title: string, url: string) => {
    const tbRes = await fetch("/api/theme-builder?t=" + Date.now(), { cache: "no-store" });
    const tbJson = await tbRes.json().catch(() => ({}));
    const prevConfig = tbJson?.config || {};
    const prevNav = Array.isArray(prevConfig.navigation_menu) ? [...prevConfig.navigation_menu] : [];
    const exists = prevNav.some((m: any) => String(m?.url || "").trim() === url);
    if (exists) {
      return { alreadyExists: true, ok: true };
    }
    const nextNav = [
      ...prevNav,
      {
        id: "nav_" + Date.now(),
        title: title.replace(/^[^\w\u0600-\u06FF]+/, "").trim() || url,
        url,
        is_active: true,
        order: prevNav.length + 1,
      },
    ];
    invalidateThemeBuilderCache();
    const saveRes = await fetch("/api/theme-builder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        config: {
          ...prevConfig,
          navigation_menu: nextNav,
        },
      }),
    });
    if (saveRes.ok && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("menus_updated"));
      window.dispatchEvent(new CustomEvent("theme_builder_updated"));
    }
    return { alreadyExists: false, ok: saveRes.ok };
  };

  const handleAddCurrentPageToMenu = async () => {
    soundEngine.playClick();
    setAddingMenu(true);
    try {
      const url = currentSlug === "home" ? "/" : "/" + currentSlug;
      const res = await addRouteToHeaderMenu(editPageTitle || currentSlug, url);
      if (res.alreadyExists) {
        showNotice("ℹ️ لینک «" + url + "» از قبل در منوی هدر سایت وجود دارد.");
      } else if (res.ok) {
        soundEngine.playSuccess();
        showNotice("✓ لینک «" + url + "» با موفقیت به منوی هدر سایت اضافه شد.");
      } else {
        showNotice("خطا در افزودن لینک به منوی هدر.");
      }
    } catch {
      showNotice("خطا در ارتباط با سرور.");
    } finally {
      setAddingMenu(false);
    }
  };

  const persistPageToApi = async (
    dataToSave: Data,
    opts?: { forceOverride?: boolean; overrideExplicit?: boolean }
  ) => {
    const cleanContent = (dataToSave.content || []).filter(
      (b: any) => b.type !== "FeaturesGridBlock"
    );
    const sanitizedData: Data = {
      ...dataToSave,
      content: cleanContent,
      root: {
        props: {
          ...(dataToSave.root?.props || {}),
          title: editPageTitle || currentSlug,
        },
      },
      zones: (dataToSave as any)?.zones || {},
    };

    const newHeaderBlock =
      sanitizedData.content.find((b: any) => b.type === "HeaderCapsuleBar") ||
      DEFAULT_GLOBAL_HEADER;
    const newFooterBlock =
      sanitizedData.content.find((b: any) => b.type === "GlobalFooterBlock") ||
      DEFAULT_GLOBAL_FOOTER;

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(
          GLOBAL_NAV_KEY,
          JSON.stringify({ header: newHeaderBlock, footer: newFooterBlock })
        );
        localStorage.setItem(STORAGE_PREFIX + currentSlug, JSON.stringify(sanitizedData));
      } catch {}
    }

    setPageData(sanitizedData);

    const isCore = CORE_SLUGS_SET.has(currentSlug);
    const nextOverride = isCore
      ? opts?.overrideExplicit !== undefined
        ? opts.overrideExplicit
        : opts?.forceOverride
        ? true
        : editOverrideDefault
      : false;

    if (isCore && nextOverride !== editOverrideDefault) {
      setEditOverrideDefault(nextOverride);
    }

    const currentPageObj = pages.find((p) => p.slug === currentSlug);
    const res = await fetch("/api/pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: currentPageObj?.id,
        slug: currentSlug,
        title: editPageTitle.trim() || currentPageObj?.title || currentSlug,
        meta_title: editMetaTitle.trim(),
        meta_description: editMetaDesc.trim(),
        puck_data: sanitizedData,
        is_published: editIsPublished,
        override_default: nextOverride,
      }),
    });

    if (res.ok) {
      soundEngine.playSuccess();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("axon_pages_studio_updated"));
      }
      fetchPagesAndProducts();
      return { ok: true, nextOverride };
    }
    return { ok: false, nextOverride };
  };

  const handleSave = async (data: Data) => {
    soundEngine.playClick();
    setToast("در حال انتشار سراسری تغییرات در دیتابیس...");
    try {
      const { ok, nextOverride } = await persistPageToApi(data, { forceOverride: true });
      if (ok) {
        const isCore = CORE_SLUGS_SET.has(currentSlug);
        showNotice(
          "✓ صفحه «/" +
            (currentSlug === "home" ? "" : currentSlug) +
            "» با موفقیت ذخیره و منتشر شد" +
            (isCore && nextOverride ? " (حالت جایگزینی زنده فعال است)." : ".")
        );
      } else {
        showNotice("خطا در ذخیره‌سازی صفحه.");
      }
    } catch {
      showNotice("خطا در ارتباط با سرور.");
    }
  };

  const handleSaveMetaOnly = async () => {
    if (!pageData) return;
    soundEngine.playClick();
    setSavingMeta(true);
    try {
      const { ok } = await persistPageToApi(pageData, {
        overrideExplicit: editOverrideDefault,
      });
      if (ok) {
        showNotice("✓ تنظیمات سئو، وضعیت انتشار و حالت نمایش صفحه ذخیره شد.");
      } else {
        showNotice("خطا در ذخیره تنظیمات صفحه.");
      }
    } finally {
      setSavingMeta(false);
    }
  };

  const handleResetCorePageOverride = async () => {
    if (!CORE_SLUGS_SET.has(currentSlug)) return;
    if (
      !(await adminConfirm(
        `آیا مایلید صفحه «/${currentSlug === "home" ? "" : currentSlug}» به قالب پیش‌فرض و استاندارد سایت بازگردد؟`
      ))
    ) {
      return;
    }
    soundEngine.playClick();
    try {
      const res = await fetch(`/api/pages?slug=${encodeURIComponent(currentSlug)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        if (typeof window !== "undefined") {
          try {
            localStorage.removeItem(STORAGE_PREFIX + currentSlug);
          } catch {}
          window.dispatchEvent(new CustomEvent("axon_pages_studio_updated"));
        }
        setEditOverrideDefault(false);
        soundEngine.playSuccess();
        showNotice("✓ صفحه با موفقیت به قالب پیش‌فرض سایت بازگردانی شد.");
        await fetchPagesAndProducts();
        await loadPage(currentSlug);
      }
    } catch {}
  };

  const handleClearCanvasToBlank = async () => {
    if (
      !(await adminConfirm(
        "آیا مایلید تمام بلوک‌های فعلی این صفحه پاک شوند تا کاملاً از صفر طراحی کنید؟ (تا زمان زدن دکمه Publish در دیتابیس ذخیره نمی‌شود)"
      ))
    ) {
      return;
    }
    soundEngine.playClick();
    const { header: currentGlobalHeader, footer: currentGlobalFooter } =
      await getGlobalHeaderFooter();
    const blankData: Data = {
      content: [currentGlobalHeader, currentGlobalFooter],
      root: {
        props: {
          ...(pageData?.root?.props || {}),
          title: editPageTitle || currentSlug,
        },
      },
      zones: {},
    };
    setPageData(blankData);
    setRenderKey(currentSlug + "_blank_" + Date.now());
    showNotice("🧹 بوم صفحه خالی شد؛ حالا هر بلوک یا چیدمان دلخواه را از ستون چپ بکشید و در پایان Publish بزنید.");
  };

  const handleDuplicateCurrentPage = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = dupTitle.trim();
    const cleanSlug = sanitizeClientSlug(dupSlug || title);
    if (!title || !cleanSlug || !pageData) {
      showNotice("لطفاً عنوان و نامک معتبر وارد کنید.");
      return;
    }
    soundEngine.playClick();
    try {
      const clonedData: Data = {
        ...JSON.parse(JSON.stringify(pageData)),
        root: {
          props: {
            ...(pageData.root?.props || {}),
            title,
          },
        },
      };
      const res = await fetch("/api/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: cleanSlug,
          title,
          meta_title: title,
          meta_description: editMetaDesc.trim(),
          puck_data: clonedData,
          is_published: true,
          override_default: CORE_SLUGS_SET.has(cleanSlug),
        }),
      });
      if (res.ok) {
        setShowDuplicateModal(false);
        setDupTitle("");
        setDupSlug("");
        soundEngine.playSuccess();
        await fetchPagesAndProducts();
        await loadPage(cleanSlug, title);
        showNotice("📋 صفحه با موفقیت در آدرس «/" + cleanSlug + "» کپی و باز شد.");
      } else {
        showNotice("خطا در کپی کردن صفحه.");
      }
    } catch {
      showNotice("خطا در ارتباط با سرور.");
    }
  };

  const handleDeleteCurrentPage = async () => {
    if (CORE_SLUGS_SET.has(currentSlug)) return;
    const currentPageObj = pages.find((p) => p.slug === currentSlug);
    if (
      !(await adminConfirm(
        `آیا از حذف دائمی صفحه سفارشی «${currentPageObj?.title || currentSlug}» اطمینان دارید؟`
      ))
    ) {
      return;
    }

    soundEngine.playClick();
    try {
      const res = await fetch(
        `/api/pages?slug=${encodeURIComponent(currentSlug)}&id=${encodeURIComponent(
          currentPageObj?.id || ""
        )}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        if (typeof window !== "undefined") {
          try {
            localStorage.removeItem(STORAGE_PREFIX + currentSlug);
          } catch {}
          window.dispatchEvent(new CustomEvent("axon_pages_studio_updated"));
        }
        soundEngine.playSuccess();
        showNotice("✓ صفحه سفارشی با موفقیت حذف شد.");
        setPages((prev) => prev.filter((p) => p.slug !== currentSlug));
        loadPage("home");
      }
    } catch {}
  };

  const handleCreateNewPage = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newPageTitle.trim();
    const cleanSlug = sanitizeClientSlug(newPageSlug || title);
    if (!title || !cleanSlug) {
      showNotice("لطفاً عنوان و نامک معتبر وارد کنید.");
      return;
    }

    soundEngine.playClick();
    const { header: currentGlobalHeader, footer: currentGlobalFooter } =
      await getGlobalHeaderFooter();
    const bodyBlocks = getPageSpecificBody(cleanSlug, title, newPageTemplate);
    const initialData: Data = {
      content: [currentGlobalHeader, ...bodyBlocks, currentGlobalFooter],
      root: { props: { title } },
    };

    try {
      const res = await fetch("/api/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: cleanSlug,
          title,
          meta_title: newPageMetaTitle.trim() || title,
          meta_description: newPageMetaDesc.trim(),
          puck_data: initialData,
          is_published: true,
          override_default: CORE_SLUGS_SET.has(cleanSlug),
        }),
      });
      if (!res.ok) {
        showNotice("خطا در ایجاد صفحه جدید.");
        return;
      }

      if (newPageAddToMenu) {
        await addRouteToHeaderMenu(title, "/" + cleanSlug).catch(() => {});
      }

      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_PREFIX + cleanSlug, JSON.stringify(initialData));
        } catch {}
        window.dispatchEvent(new CustomEvent("axon_pages_studio_updated"));
      }

      setShowNewPageModal(false);
      setNewPageTitle("");
      setNewPageSlug("");
      setNewPageMetaTitle("");
      setNewPageMetaDesc("");
      setNewPageAddToMenu(false);
      soundEngine.playSuccess();
      await fetchPagesAndProducts();
      await loadPage(cleanSlug, title);
      showNotice(
        "✓ صفحه جدید «/" +
          cleanSlug +
          "» ساخته و فوراً منتشر شد!" +
          (newPageAddToMenu ? " (به منوی هدر هم اضافه گردید)" : "")
      );
    } catch {
      showNotice("خطا در ارتباط با سرور.");
    }
  };

  const handleGenerateCampaignLandingPage = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    const cleanSlug = sanitizeClientSlug(campaignSlug || "offer-vip");

    const selProd = products.find((p) => p.id === campaignProductId) || products[0];
    const prodName = selProd ? selProd.title : "محصول ویژه آکسون کور";
    const prodPrice = selProd
      ? selProd.price.toLocaleString("fa-IR") + " تومان"
      : "قیمت ویژه جشنواره";
    const { header: currentGlobalHeader, footer: currentGlobalFooter } =
      await getGlobalHeaderFooter();

    const campaignData: Data = {
      content: [
        currentGlobalHeader,
        {
          type: "NativeHero3D",
          props: {
            id: "hero-campaign-" + Date.now(),
            topBadge: campaignBadge,
            badgeColor: "#38bdf8",
            title: campaignTitle + " — " + prodName,
            titleSize: 38,
            subtitle:
              "عرضه مستقیم " +
              prodName +
              " با قیمت استثنایی " +
              prodPrice +
              " + کد تخفیف ویژه «" +
              campaignCouponCode +
              "» و ۱۸ ماه گارانتی اصالت طلایی آکسون.",
            bgColor: "transparent",
          },
        },
        {
          type: "RichTextBlock",
          props: {
            id: "campaign-details-" + Date.now(),
            title: "چرا خرید " + prodName + " از جشنواره رسمی آکسون کور؟",
            content:
              "• تضمین ۱۰۰٪ اصالت فیزیکی و تست تخصصی قبل از ارسال | • بسته‌بندی ضدضربه و ارسال فوری با پست پیشتاز | • امکان استفاده از کد تخفیف «" +
              campaignCouponCode +
              "» در مرحله تسویه‌حساب.",
            bgColor: "transparent",
          },
        },
        {
          type: "NativeProductCatalog",
          props: {
            id: "campaign-catalog-" + Date.now(),
            heading: "انتخاب و خرید آنلاین با تخفیف جشنواره",
            subtitle: "روی محصول کلیک کنید یا مستقیماً به سبد خرید اضافه نمایید",
            limit: 8,
          },
        },
        currentGlobalFooter,
      ],
      root: { props: { title: campaignTitle } },
    };

    try {
      await fetch("/api/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: cleanSlug,
          title: campaignTitle,
          meta_title: campaignTitle + " | " + prodName,
          meta_description: "جشنواره فروش ویژه " + prodName + " با کد تخفیف " + campaignCouponCode,
          puck_data: campaignData,
          is_published: true,
        }),
      });
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_PREFIX + cleanSlug, JSON.stringify(campaignData));
        } catch {}
        window.dispatchEvent(new CustomEvent("axon_pages_studio_updated"));
      }
      setShowCampaignModal(false);
      await fetchPagesAndProducts();
      await loadPage(cleanSlug, campaignTitle);
      soundEngine.playSuccess();
      showNotice(
        "🎉 لندینگ‌پیج تبلیغاتی شما در آدرس «/" + cleanSlug + "» ساخته و منتشر شد!",
        5000
      );
    } catch {}
  };

  const isCoreCurrent = CORE_SLUGS_SET.has(currentSlug);
  const targetLiveUrl = currentSlug === "home" ? "/" : "/" + currentSlug;

  return (
    <div
      className={isFullscreen ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--bg-primary)] p-3 sm:p-4 flex flex-col font-sans select-text space-y-3 text-[var(--text-primary)]" : "w-full flex flex-col font-sans select-text min-h-screen space-y-4 text-[var(--text-primary)]"}
      dir="rtl"
    >
      {/* نوار ابزار اصلی مدیریت صفحات */}
      <div className="p-4 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-xl flex flex-wrap items-center justify-between gap-2 md:gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-sky-500 text-white flex items-center justify-center text-sm md:text-xl shadow-md font-bold">
            ⚡
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[var(--text-secondary)]">صفحه فعال:</span>
            <select
              value={currentSlug}
              onChange={(e) => loadPage(e.target.value)}
              className="p-2 px-3.5 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] text-xs font-black outline-none cursor-pointer"
            >
              {pages.map((p) => (
                <option key={p.id || p.slug} value={p.slug}>
                  {p.title} (/{p.slug === "home" ? "" : p.slug})
                  {p.isCore ? (p.override_default ? " [سفارشی فعال]" : " [پیش‌فرض]") : " [صفحه جدید]"}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setCampaignSlug("offer-" + Math.floor(100 + Math.random() * 900));
              setShowCampaignModal(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white text-xs font-black shadow-lg cursor-pointer transition flex items-center gap-1.5"
          >
            <span>🎯</span>
            <span>لندینگ‌پیج تبلیغاتی ۱-کلیکی</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowNewPageModal(true);
            }}
            className="px-3.5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-black shadow-md cursor-pointer transition flex items-center gap-1"
          >
            <span>➕</span>
            <span>ساخت صفحه جدید</span>
          </button>

          <button
            type="button"
            disabled={addingMenu}
            onClick={handleAddCurrentPageToMenu}
            className="px-3.5 py-2.5 rounded-xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 hover:bg-indigo-500 hover:text-white text-xs font-black cursor-pointer transition disabled:opacity-50"
          >
            {addingMenu ? "..." : "🧭 افزودن به منوی هدر"}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setDupTitle((editPageTitle || currentSlug) + " (کپی)");
              setDupSlug(currentSlug + "-copy");
              setShowDuplicateModal(true);
            }}
            className="px-3 py-2.5 rounded-xl bg-teal-500/15 text-teal-400 border border-teal-500/30 hover:bg-teal-500 hover:text-white text-xs font-black cursor-pointer transition"
            title="کپی گرفتن از کل طراحی این صفحه در یک آدرس جدید"
          >
            📋 کپی صفحه
          </button>

          <button
            type="button"
            onClick={handleClearCanvasToBlank}
            className="px-3 py-2.5 rounded-xl bg-slate-500/15 text-slate-300 border border-slate-500/30 hover:bg-slate-600 hover:text-white text-xs font-black cursor-pointer transition"
            title="پاک کردن بلوک‌ها برای شروع طراحی کاملاً از صفر"
          >
            🧹 بوم خالی
          </button>

          {isCoreCurrent && editOverrideDefault && (
            <button
              type="button"
              onClick={handleResetCorePageOverride}
              className="px-3 py-2.5 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500 hover:text-slate-950 text-xs font-black cursor-pointer transition"
              title="حذف تغییرات صفحه‌ساز و بازگشت به قالب استاندارد سایت"
            >
              ↩️ بازگردانی به قالب پیش‌فرض
            </button>
          )}

          {!isCoreCurrent && (
            <button
              type="button"
              onClick={handleDeleteCurrentPage}
              className="px-3 py-2.5 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500 hover:text-white text-xs font-black cursor-pointer transition"
              title="حذف این صفحه سفارشی"
            >
              🗑️ حذف صفحه
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setViewportMode("desktop")}
              className={
                "px-2.5 py-1.5 rounded-lg transition cursor-pointer " +
                (viewportMode === "desktop"
                  ? "bg-[var(--accent-blue)] text-white"
                  : "text-slate-400")
              }
            >
              🖥️ دسکتاپ
            </button>
            <button
              type="button"
              onClick={() => setViewportMode("mobile")}
              className={
                "px-2.5 py-1.5 rounded-lg transition cursor-pointer " +
                (viewportMode === "mobile"
                  ? "bg-[var(--accent-blue)] text-white"
                  : "text-slate-400")
              }
            >
              📱 موبایل
            </button>
            <button
              type="button"
              onClick={() => setViewportMode("tablet")}
              className={
                "px-2.5 py-1.5 rounded-lg transition cursor-pointer " +
                (viewportMode === "tablet"
                  ? "bg-[var(--accent-blue)] text-white"
                  : "text-slate-400")
              }
            >
              📟 تبلت
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setIsFullscreen((v) => !v);
            }}
            className={"px-3.5 py-2.5 rounded-xl border text-xs font-black cursor-pointer transition " + (isFullscreen ? "bg-amber-500 text-slate-950 border-amber-400" : "bg-[var(--input-bg)] border-[var(--card-border)] hover:border-sky-500")}
          >
            {isFullscreen ? "↙️ خروج از تمام‌صفحه" : "⛶ حالت تمام‌صفحه"}
          </button>
          <Link
            href={targetLiveUrl}
            target="_blank"
            className="px-4 py-2.5 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] text-xs font-bold hover:border-sky-500 transition flex items-center gap-1.5"
          >
            <span>مشاهده زنده صفحه ({targetLiveUrl})</span>
            <span>🔗</span>
          </Link>
        </div>
      </div>

      {/* پنل تنظیمات سئو، انتشار و کنترل جایگزینی صفحه فعلی */}
      <div className="p-4 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-lg space-y-3 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block mb-1 font-bold text-[var(--text-secondary)]">
              عنوان صفحه:
            </label>
            <input
              type="text"
              value={editPageTitle}
              onChange={(e) => setEditPageTitle(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block mb-1 font-bold text-[var(--text-secondary)]">
              عنوان سئو (Meta Title):
            </label>
            <input
              type="text"
              value={editMetaTitle}
              onChange={(e) => setEditMetaTitle(e.target.value)}
              placeholder="در صورت خالی بودن از عنوان صفحه استفاده می‌شود"
              className="w-full p-2.5 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block mb-1 font-bold text-[var(--text-secondary)]">
              توضیحات سئو (Meta Description):
            </label>
            <input
              type="text"
              value={editMetaDesc}
              onChange={(e) => setEditMetaDesc(e.target.value)}
              placeholder="توضیح کوتاه برای نتایج گوگل..."
              className="w-full p-2.5 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--card-border)]">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 font-black cursor-pointer">
              <input
                type="checkbox"
                checked={editIsPublished}
                onChange={(e) => setEditIsPublished(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 cursor-pointer"
              />
              <span>{editIsPublished ? "🟢 منتشر شده (قابل مشاهده در سایت)" : "⚪ پیش‌نویس (مخفی)"}</span>
            </label>

            {isCoreCurrent && (
              <label className="flex items-center gap-2 font-black cursor-pointer text-sky-400">
                <input
                  type="checkbox"
                  checked={editOverrideDefault}
                  onChange={(e) => setEditOverrideDefault(e.target.checked)}
                  className="w-4 h-4 accent-sky-500 cursor-pointer"
                />
                <span>
                  🧩 جایگزینی کامل محتوای پیش‌فرض «{targetLiveUrl}» با طرح این صفحه‌ساز (Override)
                </span>
              </label>
            )}
          </div>

          <button
            type="button"
            disabled={savingMeta || loading}
            onClick={handleSaveMetaOnly}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black cursor-pointer transition disabled:opacity-50"
          >
            {savingMeta ? "در حال ذخیره..." : "💾 ذخیره تنظیمات سئو و نمایش"}
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 text-xs font-black animate-fadeIn">
          {toast}
        </div>
      )}

      {/* مودال ساخت ۱-کلیکی لندینگ‌پیج تبلیغاتی متصل به محصول */}
      {showCampaignModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn font-sans"
          dir="rtl"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCampaignModal(false);
          }}
        >
          <div className="max-w-lg w-full p-6 sm:p-8 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] space-y-5 shadow-2xl text-[var(--text-primary)] text-xs">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
              <h3 className="font-black text-sm text-emerald-400 flex items-center gap-2">
                <span>🎯</span> ساخت ۱-کلیکی لندینگ‌پیج کمپین تبلیغاتی (متصل به محصول)
              </h3>
              <button
                type="button"
                onClick={() => setShowCampaignModal(false)}
                className="w-8 h-8 rounded-xl bg-[var(--input-bg)] font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleGenerateCampaignLandingPage} className="space-y-4">
              <div>
                <label className="block mb-1 font-bold text-[var(--text-secondary)]">
                  ۱. انتخاب محصول هدف از کاتالوگ:
                </label>
                <select
                  value={campaignProductId}
                  onChange={(e) => setCampaignProductId(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none cursor-pointer"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      📦 {p.title} ({p.price.toLocaleString("fa-IR")} تومان)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block mb-1 font-bold text-[var(--text-secondary)]">
                  ۲. تیتر اصلی لندینگ‌پیج تبلیغاتی *:
                </label>
                <input
                  type="text"
                  required
                  value={campaignTitle}
                  onChange={(e) => setCampaignTitle(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block mb-1 font-bold text-[var(--text-secondary)]">
                  ۳. بج بالای هیرو (Badge):
                </label>
                <input
                  type="text"
                  value={campaignBadge}
                  onChange={(e) => setCampaignBadge(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 font-bold text-[var(--text-secondary)]">
                    ۴. آدرس اختصاصی لندینگ‌پیج (Slug) *:
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={campaignSlug}
                    onChange={(e) => setCampaignSlug(e.target.value)}
                    placeholder="vip-offer"
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="block mb-1 font-bold text-[var(--text-secondary)]">
                    ۵. کد تخفیف نمایشی در لندینگ:
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={campaignCouponCode}
                    onChange={(e) => setCampaignCouponCode(e.target.value.toUpperCase())}
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono font-black outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--card-border)]">
                <button
                  type="button"
                  onClick={() => setShowCampaignModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-[var(--input-bg)] font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow-lg cursor-pointer"
                >
                  🚀 تولید و انتشار فوری لندینگ‌پیج
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* مودال ساخت صفحه جدید همراه با سئو، قالب اولیه و اتصال به منو */}
      {showNewPageModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn font-sans"
          dir="rtl"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewPageModal(false);
          }}
        >
          <div className="max-w-lg w-full p-6 sm:p-8 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] space-y-5 shadow-2xl text-[var(--text-primary)]">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
              <h3 className="font-black text-sm text-sky-500 flex items-center gap-2">
                <span>➕</span> ایجاد صفحه جدید با سئو و انتشار فوری
              </h3>
              <button
                type="button"
                onClick={() => setShowNewPageModal(false)}
                className="w-7 h-7 rounded-full bg-[var(--input-bg)] border border-[var(--card-border)] flex items-center justify-center text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateNewPage} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 font-bold text-[var(--text-secondary)]">
                    عنوان فارسی صفحه *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثلاً: فروش سازمانی"
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block mb-1 font-bold text-[var(--text-secondary)]">
                    آدرس صفحه (Slug) *
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    placeholder="b2b-sales"
                    value={newPageSlug}
                    onChange={(e) => setNewPageSlug(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono font-bold outline-none focus:border-sky-500"
                  />
                </div>
              </div>
              <div>
                <label className="block mb-1 font-bold text-[var(--text-secondary)]">
                  قالب شروع صفحه:
                </label>
                <select
                  value={newPageTemplate}
                  onChange={(e) => setNewPageTemplate(e.target.value as any)}
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none cursor-pointer"
                >
                  <option value="landing">🚀 لندینگ‌پیج فروش (هیرو + کاتالوگ محصولات)</option>
                  <option value="story">🏛️ صفحه معرفی / درباره برند (هیرو + متن غنی)</option>
                  <option value="blank">📝 صفحه متنی ساده و آزاد</option>
                </select>
              </div>
              <div>
                <label className="block mb-1 font-bold text-[var(--text-secondary)]">
                  عنوان سئو (اختیاری):
                </label>
                <input
                  type="text"
                  value={newPageMetaTitle}
                  onChange={(e) => setNewPageMetaTitle(e.target.value)}
                  placeholder="عنوان نمایشی در نتایج جستجوی گوگل"
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block mb-1 font-bold text-[var(--text-secondary)]">
                  توضیحات سئو (اختیاری):
                </label>
                <input
                  type="text"
                  value={newPageMetaDesc}
                  onChange={(e) => setNewPageMetaDesc(e.target.value)}
                  placeholder="توضیح کوتاه برای سئو..."
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-sky-500"
                />
              </div>
              <label className="flex items-center gap-2 font-bold cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newPageAddToMenu}
                  onChange={(e) => setNewPageAddToMenu(e.target.checked)}
                  className="w-4 h-4 accent-sky-500 cursor-pointer"
                />
                <span>🧭 افزودن خودکار لینک این صفحه به منوی هدر سایت</span>
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--card-border)]">
                <button
                  type="button"
                  onClick={() => setShowNewPageModal(false)}
                  className="px-4 py-2 rounded-xl bg-[var(--input-bg)] text-xs font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-black text-xs shadow-md transition cursor-pointer"
                >
                  ایجاد، انتشار و ویرایش ←
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDuplicateModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md font-sans"
          dir="rtl"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDuplicateModal(false);
          }}
        >
          <div className="max-w-md w-full p-6 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
              <h3 className="font-black text-sm text-teal-400">📋 کپی گرفتن از کل طراحی صفحه</h3>
              <button
                type="button"
                onClick={() => setShowDuplicateModal(false)}
                className="w-7 h-7 rounded-full bg-[var(--input-bg)] font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleDuplicateCurrentPage} className="space-y-3.5">
              <div>
                <label className="block mb-1 font-bold text-[var(--text-secondary)]">عنوان صفحه جدید *</label>
                <input
                  type="text"
                  required
                  value={dupTitle}
                  onChange={(e) => setDupTitle(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block mb-1 font-bold text-[var(--text-secondary)]">آدرس صفحه جدید (Slug) *</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={dupSlug}
                  onChange={(e) => setDupSlug(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono font-bold outline-none focus:border-teal-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--card-border)]">
                <button
                  type="button"
                  onClick={() => setShowDuplicateModal(false)}
                  className="px-4 py-2 rounded-xl bg-[var(--input-bg)] font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-black cursor-pointer"
                >
                  کپی و باز کردن ←
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div
        className={
          "mx-auto transition-all duration-300 rounded-3xl overflow-hidden border border-[var(--card-border)] bg-[var(--modal-bg)] shadow-2xl min-h-[880px] " +
          (viewportMode === "mobile"
            ? "w-full max-w-[420px]"
            : viewportMode === "tablet"
            ? "w-full max-w-[820px]"
            : "w-full")
        }
      >
        {loading || !pageData ? (
          <div className="py-32 text-center text-xs font-bold text-slate-400">
            در حال لود صفحه و همگام‌سازی...
          </div>
        ) : (
          <Puck key={renderKey} config={puckConfig} data={pageData} onPublish={handleSave} />
        )}
      </div>
    </div>
  );
}
