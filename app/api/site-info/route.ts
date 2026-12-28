// File Path: app/api/site-info/route.ts
import { unstable_cache } from "next/cache";
import { revalidateStorefront, SITE_INFO_CACHE_TAG } from "@/lib/revalidateStore";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authSecurityHelper";
import { normalizeSystemSettings } from "@/lib/systemSettings";
import { getMasterSiteInfoRow, saveMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { DEFAULT_DEVICE_OFFERS } from "@/lib/defaultDeviceConfig";

export const dynamic = "force-dynamic";

const NOCACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
};

const PUBLIC_CDN_HEADERS = {
  "Cache-Control": "public, max-age=0, must-revalidate, s-maxage=30, stale-while-revalidate=120",
  "CDN-Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
};

// فیلدهایی که هرگز نباید در پاسخ عمومی دیده شوند
const SENSITIVE_TOP_LEVEL_FIELDS: string[] = [
  "gemini_api_key",
  "auth_security_config",
  "zarinpal_merchant_id",
  "ippanel_api_key",
  "smtp_password",
  "supabase_service_key",
  "password_hash",
  "pin_hash",
];

// فیلدها و کالکشن‌های خصوصی ادمین که هرگز نباید در خروجی عمومی site-info قرار گیرند
const SENSITIVE_LAYOUT_FIELDS: string[] = [
  "ai_provider_config",
  "auth_security_config",
  "gemini_api_key",
  "admin_users_registry",
  "admin_permissions_map",
  "data_deletion_requests",
  "reviews_metadata_store",
  "banners_meta_map",
  "backup_history",
  "backup_records",
  "admin_audit_logs",
  "slider_analytics",
  "pending_otps",
  "revoked_admin_sids",
  "subadmin_monitoring_ledger",
  "gsc_config",
  "verified_chat_leads",
  "live_chat_last_alert",
  "live_chat_sessions",
  "telegram_notifications_config",
  "crm_archived_phones",
  "back_in_stock_alerts",
  "device_analytics",
  "source_analytics",
  "admin_sessions",
  "login_attempts",
];

const SENSITIVE_KEY_RX =
  /password_hash|pin_hash|password|secret|service_role|service_key|api_key|private_key|smtp_pass|merchant_id/i;

function deepScrubSensitive<T>(val: T, depth = 0): T {
  if (depth > 8 || val === null || val === undefined || typeof val !== "object") {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map((item) => deepScrubSensitive(item, depth + 1)) as unknown as T;
  }
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(val as Record<string, any>)) {
    if (SENSITIVE_KEY_RX.test(k)) continue;
    out[k] = deepScrubSensitive(v, depth + 1);
  }
  return out as T;
}

function stripSensitive<T extends Record<string, any>>(obj: T, fields: string[]): T {
  const clone = { ...obj };
  fields.forEach((f) => delete clone[f]);
  return deepScrubSensitive(clone) as T;
}

function omitDuplicateDataUrl(value: unknown, canonical: string): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.startsWith("data:") && canonical && trimmed === canonical) {
    return undefined;
  }
  return value;
}

async function buildCompactPublicSiteInfo(): Promise<Record<string, any>> {
    const rawRow = (await getMasterSiteInfoRow()) || {};

    // حذف فیلدهای حساس از root رکورد
    const safeRow = stripSensitive(rawRow, SENSITIVE_TOP_LEVEL_FIELDS);

    const rawLayout =
      rawRow.homepage_layout_config && typeof rawRow.homepage_layout_config === "object"
        ? rawRow.homepage_layout_config
        : {};

    // حذف فیلدهای حساس و کالکشن‌های داخلی/PII از layout
    const cleanLayoutCfg = stripSensitive(rawLayout, SENSITIVE_LAYOUT_FIELDS);

    // اگر auth_security_config وجود داشت فقط بخش عمومی‌اش رو برگردون
    if (rawLayout.auth_security_config) {
      cleanLayoutCfg.auth_security_config = {
        userDeck: rawLayout.auth_security_config.userDeck || { otpLength: 4 },
      };
    }

    const persisted = cleanLayoutCfg._persisted_identity || {};
    const systemSettings = normalizeSystemSettings(cleanLayoutCfg);

    const tbFooter = cleanLayoutCfg?.theme_builder_config?.globalFooter || {};
    const tbHeader = cleanLayoutCfg?.theme_builder_config?.globalHeader || {};

    const resolvedHeaderLogo =
      tbHeader.logoUrl !== undefined
        ? String(tbHeader.logoUrl).trim()
        : persisted.logo_url !== undefined
        ? String(persisted.logo_url).trim()
        : String(safeRow.logo_url || "").trim();

    const resolvedFooterLogo =
      tbFooter.footerLogoUrl !== undefined
        ? String(tbFooter.footerLogoUrl).trim()
        : persisted.footer_logo_url !== undefined
        ? String(persisted.footer_logo_url).trim()
        : String(safeRow.footer_logo_url || "").trim();

    const resolvedFavicon =
      tbHeader.faviconUrl !== undefined
        ? String(tbHeader.faviconUrl).trim()
        : String(persisted.favicon_url || safeRow.favicon_url || "/favicon.ico").trim();

    const resolvedAppleIcon = String(
      (systemSettings as any)?.apple_touch_icon_url ||
        persisted.apple_touch_icon_url ||
        resolvedFavicon
    ).trim();

    const resolvedSiteName =
      tbHeader.brandName !== undefined
        ? String(tbHeader.brandName)
        : String(persisted.site_name ?? safeRow.site_name ?? "");

    const resolvedTagline =
      tbFooter.brandSubtitle !== undefined
        ? String(tbFooter.brandSubtitle)
        : String(persisted.tagline ?? safeRow.tagline ?? "");

    const resolvedDesc =
      tbFooter.brandDescription !== undefined
        ? String(tbFooter.brandDescription)
        : String(persisted.description ?? safeRow.description ?? "");

    const resolvedFooterText =
      tbFooter.copyright !== undefined
        ? String(tbFooter.copyright)
        : String(persisted.footer_text ?? safeRow.footer_text ?? "");

    const resolvedAnnouncement =
      tbHeader.announcementText !== undefined
        ? String(tbHeader.announcementText)
        : String(persisted.header_announcement ?? safeRow.header_announcement ?? "");

    const compactGlobalHeader: Record<string, any> = {
      ...tbHeader,
      brandName: resolvedSiteName,
    };
    const wireHeaderLogo = omitDuplicateDataUrl(resolvedHeaderLogo, resolvedHeaderLogo);
    if (wireHeaderLogo === undefined) delete compactGlobalHeader.logoUrl;
    else compactGlobalHeader.logoUrl = wireHeaderLogo;

    const wireFavicon = omitDuplicateDataUrl(resolvedFavicon, resolvedFavicon);
    if (wireFavicon === undefined) delete compactGlobalHeader.faviconUrl;
    else compactGlobalHeader.faviconUrl = wireFavicon;

    const compactGlobalFooter: Record<string, any> = {
      ...tbFooter,
    };
    const wireFooterLogo = omitDuplicateDataUrl(resolvedFooterLogo, resolvedFooterLogo);
    if (wireFooterLogo === undefined) delete compactGlobalFooter.footerLogoUrl;
    else compactGlobalFooter.footerLogoUrl = wireFooterLogo;

    const compactTbConfig = {
      ...(cleanLayoutCfg.theme_builder_config || {}),
      globalHeader: compactGlobalHeader,
      globalFooter: compactGlobalFooter,
      deviceOffers: {
        ...DEFAULT_DEVICE_OFFERS,
        ...(cleanLayoutCfg?.theme_builder_config?.deviceOffers || cleanLayoutCfg?.deviceOffers || {}),
      },
    };

    // حذف تکرارهای سنگین Base64 از system_settings در خروجی شبکه (سمت کلاینت هیدراته می‌شود)
    const compactSystemSettings: Record<string, any> = { ...(systemSettings as any) };
    if (omitDuplicateDataUrl(compactSystemSettings.logo_url, resolvedHeaderLogo) === undefined) {
      delete compactSystemSettings.logo_url;
    }
    if (omitDuplicateDataUrl(compactSystemSettings.footer_logo_url, resolvedFooterLogo) === undefined) {
      delete compactSystemSettings.footer_logo_url;
    }
    if (omitDuplicateDataUrl(compactSystemSettings.favicon_url, resolvedFavicon) === undefined) {
      delete compactSystemSettings.favicon_url;
    }
    if (
      omitDuplicateDataUrl(compactSystemSettings.apple_touch_icon_url, resolvedFavicon) === undefined ||
      omitDuplicateDataUrl(compactSystemSettings.apple_touch_icon_url, resolvedAppleIcon) === undefined
    ) {
      delete compactSystemSettings.apple_touch_icon_url;
    }

    // حذف زیرشاخه‌های تکراری از homepage_layout_config در خروجی شبکه (سمت کلاینت هیدراته می‌شود)
    const compactLayoutCfg: Record<string, any> = { ...cleanLayoutCfg };
    delete compactLayoutCfg._persisted_identity;
    delete compactLayoutCfg.store_settings;
    delete compactLayoutCfg.system_settings;
    delete compactLayoutCfg.theme_builder_config;

    if (compactLayoutCfg.footer && typeof compactLayoutCfg.footer === "object") {
      const fClone = { ...compactLayoutCfg.footer };
      if (omitDuplicateDataUrl(fClone.logoUrl, resolvedFooterLogo) === undefined) delete fClone.logoUrl;
      if (omitDuplicateDataUrl(fClone.footerLogoUrl, resolvedFooterLogo) === undefined) delete fClone.footerLogoUrl;
      compactLayoutCfg.footer = fClone;
    }
    if (
      compactLayoutCfg.header &&
      typeof compactLayoutCfg.header === "object" &&
      compactLayoutCfg.header.brand &&
      typeof compactLayoutCfg.header.brand === "object"
    ) {
      const bClone = { ...compactLayoutCfg.header.brand };
      if (omitDuplicateDataUrl(bClone.logoUrl, resolvedHeaderLogo) === undefined) delete bClone.logoUrl;
      compactLayoutCfg.header = { ...compactLayoutCfg.header, brand: bClone };
    }

    const compactPayload: Record<string, any> = {
      ...safeRow,
      site_name: resolvedSiteName,
      tagline: resolvedTagline,
      description: resolvedDesc,
      footer_text: resolvedFooterText,
      logo_url: resolvedHeaderLogo,
      footer_logo_url: resolvedFooterLogo,
      favicon_url: resolvedFavicon,
      ...(resolvedAppleIcon && resolvedAppleIcon !== resolvedFavicon
        ? { apple_touch_icon_url: resolvedAppleIcon }
        : {}),
      header_announcement: resolvedAnnouncement,
      phone:
        tbFooter.supportPhone !== undefined
          ? String(tbFooter.supportPhone)
          : String(persisted.phone ?? safeRow.phone ?? ""),
      email:
        tbFooter.supportEmail !== undefined
          ? String(tbFooter.supportEmail)
          : String(persisted.email ?? safeRow.email ?? ""),
      address:
        tbFooter.warehouseAddress !== undefined
          ? String(tbFooter.warehouseAddress)
          : String(persisted.address ?? safeRow.address ?? ""),
      working_hours:
        tbFooter.workingHours !== undefined
          ? String(tbFooter.workingHours)
          : String(persisted.working_hours ?? safeRow.working_hours ?? ""),
      homepage_layout_config: compactLayoutCfg,
      theme_builder_config: compactTbConfig,
      navigation_menu: safeRow.navigation_menu || cleanLayoutCfg.navigation_menu || [],
      system_settings: compactSystemSettings,
    };

    delete compactPayload.logoUrl;
    delete compactPayload.footerLogoUrl;
    delete compactPayload.storeName;
    delete compactPayload.store_name;
    delete compactPayload.settings;

    return compactPayload;
}

const getCachedPublicSiteInfo = unstable_cache(
  async () => buildCompactPublicSiteInfo(),
  ["public-site-info-v1"],
  {
    revalidate: 300,
    tags: [SITE_INFO_CACHE_TAG],
  }
);

export async function GET(req: NextRequest) {
  try {
    const bypassEdge =
      req.nextUrl.searchParams.has("fresh") || req.nextUrl.searchParams.has("t");
    const compactPayload = await getCachedPublicSiteInfo();

    return NextResponse.json(
      {
        success: true,
        data: compactPayload,
      },
      { headers: bypassEdge ? NOCACHE_HEADERS : PUBLIC_CDN_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, data: {}, message: err.message },
      { status: 500, headers: NOCACHE_HEADERS }
    );
  }
}

async function _orig_POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  try {
    const incoming = await req.json();
    const existing = await getMasterSiteInfoRow();

    const prevLayout =
      existing?.homepage_layout_config && typeof existing.homepage_layout_config === "object"
        ? existing.homepage_layout_config
        : {};
    const prevPersisted = prevLayout._persisted_identity || {};
    const prevTb = prevLayout.theme_builder_config || {};
    const prevGh = prevTb.globalHeader || {};
    const prevGf = prevTb.globalFooter || {};

    const nextHeaderLogo =
      incoming.logo_url !== undefined
        ? String(incoming.logo_url).trim()
        : incoming.logoUrl !== undefined
        ? String(incoming.logoUrl).trim()
        : String(prevGh.logoUrl ?? prevPersisted.logo_url ?? "");

    const nextFooterLogo =
      incoming.footer_logo_url !== undefined
        ? String(incoming.footer_logo_url).trim()
        : incoming.footerLogoUrl !== undefined
        ? String(incoming.footerLogoUrl).trim()
        : String(prevGf.footerLogoUrl ?? prevPersisted.footer_logo_url ?? "");

    const nextFavicon =
      incoming.favicon_url !== undefined
        ? String(incoming.favicon_url).trim()
        : String(prevGh.faviconUrl ?? prevPersisted.favicon_url ?? "/favicon.ico");

    const nextSiteName =
      incoming.site_name !== undefined
        ? String(incoming.site_name)
        : incoming.siteName !== undefined
        ? String(incoming.siteName)
        : String(prevGh.brandName ?? prevPersisted.site_name ?? "");

    const mergedLayout: Record<string, any> = {
      ...prevLayout,
      ...(incoming.homepage_layout_config || {}),
      theme_builder_config: {
        ...prevTb,
        ...(incoming.theme_builder_config || {}),
        globalHeader: {
          ...prevGh,
          ...(incoming.theme_builder_config?.globalHeader || {}),
          brandName: nextSiteName,
          logoUrl: nextHeaderLogo,
          faviconUrl: nextFavicon,
        },
        globalFooter: {
          ...prevGf,
          ...(incoming.theme_builder_config?.globalFooter || {}),
          footerLogoUrl: nextFooterLogo,
        },
      },
    };

    if (incoming.auth_security_config) {
      mergedLayout.auth_security_config = {
        ...(prevLayout.auth_security_config || {}),
        ...incoming.auth_security_config,
      };
    }
    if (Array.isArray(incoming.navigation_menu)) {
      mergedLayout.navigation_menu = incoming.navigation_menu;
    }

    const topLevelFields = {
      site_name: nextSiteName,
      tagline: incoming.tagline ?? prevPersisted.tagline ?? "",
      description: incoming.description ?? prevPersisted.description ?? "",
      footer_text: incoming.footer_text ?? prevPersisted.footer_text ?? "",
      logo_url: nextHeaderLogo,
      footer_logo_url: nextFooterLogo,
      favicon_url: nextFavicon,
      phone: incoming.phone ?? prevPersisted.phone ?? "",
      email: incoming.email ?? prevPersisted.email ?? "",
      address: incoming.address ?? prevPersisted.address ?? "",
      working_hours: incoming.working_hours ?? prevPersisted.working_hours ?? "",
      header_announcement: incoming.header_announcement ?? prevPersisted.header_announcement ?? "",
    };

    const { savedRow } = await saveMasterSiteInfoRow(existing, mergedLayout, topLevelFields);

    return NextResponse.json({ success: true, data: savedRow }, { headers: NOCACHE_HEADERS });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

async function _orig_PUT(req: NextRequest) {
  return POST(req);
}
async function _orig_PATCH(req: NextRequest) {
  return POST(req);
}


export async function POST(...args: Parameters<typeof _orig_POST>) {
  const res = await _orig_POST(...args);
  if (res && res.status >= 200 && res.status < 300) {
    revalidateStorefront("all");
  }
  return res;
}

export async function PUT(...args: Parameters<typeof _orig_PUT>) {
  const res = await _orig_PUT(...args);
  if (res && res.status >= 200 && res.status < 300) {
    revalidateStorefront("all");
  }
  return res;
}

export async function PATCH(...args: Parameters<typeof _orig_PATCH>) {
  const res = await _orig_PATCH(...args);
  if (res && res.status >= 200 && res.status < 300) {
    revalidateStorefront("all");
  }
  return res;
}
