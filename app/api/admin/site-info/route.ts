// File Path: app/api/site-info/route.ts
import { revalidateStorefront } from "@/lib/revalidateStore";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authSecurityHelper";
import { normalizeSystemSettings } from "@/lib/systemSettings";
import { getMasterSiteInfoRow, saveMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { DEFAULT_DEVICE_OFFERS } from "@/lib/defaultDeviceConfig";

export const dynamic = "force-dynamic";

const NOCACHE_HEADERS = {
  "Cache-Control":
    "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
};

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

const SENSITIVE_LAYOUT_FIELDS: string[] = [
  "ai_provider_config",
  "auth_security_config",
  "gemini_api_key",
  "admin_users_registry",
  "admin_permissions_map",
  "pending_otps",
  "revoked_admin_sids", "telegram_notifications_config",
  "backup_history",
  "backup_records",
  "data_deletion_requests",
  "admin_audit_logs",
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

function stripSensitive<T extends Record<string, any>>(
  obj: T,
  fields: string[]
): T {
  const clone = { ...obj };
  fields.forEach((f) => delete clone[f]);
  return deepScrubSensitive(clone) as T;
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  try {
    const rawRow = (await getMasterSiteInfoRow()) || {};
    const safeRow = stripSensitive(rawRow, SENSITIVE_TOP_LEVEL_FIELDS);

    const rawLayout =
      rawRow.homepage_layout_config &&
      typeof rawRow.homepage_layout_config === "object"
        ? rawRow.homepage_layout_config
        : {};

    const cleanLayoutCfg = stripSensitive(rawLayout, SENSITIVE_LAYOUT_FIELDS);

    if (rawLayout.auth_security_config) {
      cleanLayoutCfg.auth_security_config = {
        userDeck: rawLayout.auth_security_config.userDeck || { otpLength: 4 },
      };
    }

    const systemSettings = normalizeSystemSettings(cleanLayoutCfg, safeRow);
    const tbFooter = cleanLayoutCfg?.theme_builder_config?.globalFooter || {};
    const tbHeader = cleanLayoutCfg?.theme_builder_config?.globalHeader || {};

    const resolvedHeaderLogo = systemSettings.logo_url;
    const resolvedFooterLogo = systemSettings.footer_logo_url;
    const resolvedFavicon = systemSettings.favicon_url || "/favicon.ico";
    const resolvedSiteName = systemSettings.site_name;
    const resolvedTagline = systemSettings.tagline;
    const resolvedDesc = systemSettings.description;
    const resolvedFooterText = systemSettings.footer_text;
    const resolvedAnnouncement = systemSettings.header_announcement;

    const enrichedTbConfig = {
      ...(cleanLayoutCfg.theme_builder_config || {}),
      globalHeader: {
        ...tbHeader,
        brandName: resolvedSiteName,
        logoUrl: resolvedHeaderLogo,
        faviconUrl: resolvedFavicon,
        announcementText: resolvedAnnouncement,
        showAnnouncement: systemSettings.header_announcement_enabled,
      },
      globalFooter: {
        ...tbFooter,
        footerLogoUrl: resolvedFooterLogo,
        brandSubtitle: resolvedTagline,
        brandDescription: resolvedDesc,
        copyright: resolvedFooterText,
        supportPhone: systemSettings.phone,
        supportEmail: systemSettings.email,
        warehouseAddress: systemSettings.address,
        workingHours: systemSettings.working_hours,
      },
      deviceOffers: {
        ...DEFAULT_DEVICE_OFFERS,
        ...(cleanLayoutCfg?.theme_builder_config?.deviceOffers ||
          cleanLayoutCfg?.deviceOffers ||
          {}),
      },
    };

    const enrichedPayload = {
      ...safeRow,
      site_name: resolvedSiteName,
      storeName: resolvedSiteName,
      tagline: resolvedTagline,
      description: resolvedDesc,
      meta_description: systemSettings.meta_description,
      meta_keywords: systemSettings.metaKeywords,
      footer_text: resolvedFooterText,
      logo_url: resolvedHeaderLogo,
      logoUrl: resolvedHeaderLogo,
      footer_logo_url: resolvedFooterLogo,
      footerLogoUrl: resolvedFooterLogo,
      favicon_url: resolvedFavicon,
      apple_touch_icon_url: systemSettings.apple_touch_icon_url,
      og_image_url: systemSettings.og_image_url,
      header_announcement: resolvedAnnouncement,
      header_announcement_enabled: systemSettings.header_announcement_enabled,
      phone: systemSettings.phone,
      mobile_support: systemSettings.mobile_support,
      email: systemSettings.email,
      address: systemSettings.address,
      postal_code: systemSettings.postal_code,
      working_hours: systemSettings.working_hours,
      instagram_url: systemSettings.instagram_url,
      telegram_url: systemSettings.telegram_url,
      whatsapp_url: systemSettings.whatsapp_url,
      youtube_url: systemSettings.youtube_url,
      aparat_url: systemSettings.aparat_url,
      enamad_code: systemSettings.enamadCode,
      allow_google_index: !systemSettings.noIndex,
      maintenance_mode: systemSettings.maintenanceMode ? "indefinite" : "none",
      homepage_layout_config: {
        ...cleanLayoutCfg,
        theme_builder_config: enrichedTbConfig,
        system_settings: systemSettings,
        store_settings: systemSettings,
      },
      theme_builder_config: enrichedTbConfig,
      navigation_menu:
        safeRow.navigation_menu || cleanLayoutCfg.navigation_menu || [],
      settings: systemSettings,
      system_settings: systemSettings,
    };

    return NextResponse.json(
      {
        success: true,
        data: enrichedPayload,
        siteInfo: enrichedPayload,
        settings: systemSettings,
        system_settings: systemSettings,
        ...enrichedPayload,
      },
      { headers: NOCACHE_HEADERS }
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
      existing?.homepage_layout_config &&
      typeof existing.homepage_layout_config === "object"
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
        : String(
            prevGh.faviconUrl ?? prevPersisted.favicon_url ?? "/favicon.ico"
          );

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
      meta_description:
        incoming.meta_description ?? prevPersisted.meta_description ?? "",
      footer_text: incoming.footer_text ?? prevPersisted.footer_text ?? "",
      logo_url: nextHeaderLogo,
      footer_logo_url: nextFooterLogo,
      favicon_url: nextFavicon,
      phone: incoming.phone ?? prevPersisted.phone ?? "",
      email: incoming.email ?? prevPersisted.email ?? "",
      address: incoming.address ?? prevPersisted.address ?? "",
      working_hours:
        incoming.working_hours ?? prevPersisted.working_hours ?? "",
      header_announcement:
        incoming.header_announcement ?? prevPersisted.header_announcement ?? "",
    };

    const { savedRow } = await saveMasterSiteInfoRow(
      existing,
      mergedLayout,
      topLevelFields
    );

    return NextResponse.json(
      { success: true, data: savedRow },
      { headers: NOCACHE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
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
