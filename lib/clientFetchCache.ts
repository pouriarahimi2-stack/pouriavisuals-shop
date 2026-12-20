// File Path: lib/clientFetchCache.ts
// Shared in-flight request deduplication & short-TTL client cache (.clinerules v2.0)

export interface AdminAuthUser {
  id?: string;
  username?: string;
  role?: string;
  permissions?: string[];
  ui_theme?: "dark" | "light";
  [key: string]: unknown;
}

export interface AdminAuthResult {
  ok: boolean;
  status: number;
  authenticated: boolean;
  user: AdminAuthUser | null;
}

const DEFAULT_AUTH_TTL_MS = 15000;
const DEFAULT_SITE_INFO_TTL_MS = 15000;

let authCache: { ts: number; value: AdminAuthResult } | null = null;
let authInFlight: Promise<AdminAuthResult> | null = null;

let siteInfoCache: { ts: number; value: Record<string, unknown> } | null = null;
let siteInfoInFlight: Promise<Record<string, unknown> | null> | null = null;
const siteInfoListeners = new Set<(payload: Record<string, unknown>) => void>();

export function invalidateAdminAuthCache(): void {
  authCache = null;
  authInFlight = null;
}

export async function fetchAdminAuthCached(options?: {
  force?: boolean;
  ttlMs?: number;
}): Promise<AdminAuthResult> {
  const force = Boolean(options?.force);
  const ttlMs = options?.ttlMs ?? DEFAULT_AUTH_TTL_MS;

  if (!force && authCache && Date.now() - authCache.ts < ttlMs) {
    return authCache.value;
  }
  if (!force && authInFlight) {
    return authInFlight;
  }

  const run = async (): Promise<AdminAuthResult> => {
    try {
      const res = await fetch("/api/admin/auth?t=" + Date.now(), {
        cache: "no-store",
      });
      let json: Record<string, unknown> | null = null;
      try {
        json = (await res.json()) as Record<string, unknown>;
      } catch {
        json = null;
      }
      const rawUser =
        json && typeof json.user === "object" && json.user !== null
          ? (json.user as AdminAuthUser)
          : null;
      const result: AdminAuthResult = {
        ok: res.ok,
        status: res.status,
        authenticated: Boolean(res.ok && json?.authenticated && rawUser),
        user: res.ok && json?.authenticated ? rawUser : null,
      };
      if (res.ok || res.status === 401 || res.status === 403) {
        authCache = { ts: Date.now(), value: result };
      }
      return result;
    } catch {
      return { ok: false, status: 0, authenticated: false, user: null };
    }
  };

  const requestPromise = run();
  authInFlight = requestPromise;
  requestPromise.finally(() => {
    if (authInFlight === requestPromise) {
      authInFlight = null;
    }
  });
  return requestPromise;
}

export function getCachedSiteInfo(): Record<string, unknown> | null {
  return siteInfoCache ? siteInfoCache.value : null;
}

export function setCachedSiteInfo(payload: Record<string, unknown>): void {
  if (!payload || typeof payload !== "object") return;
  siteInfoCache = { ts: Date.now(), value: payload };
  siteInfoListeners.forEach((cb) => {
    try {
      cb(payload);
    } catch {}
  });
}

export function subscribeSiteInfoCache(
  listener: (payload: Record<string, unknown>) => void
): () => void {
  siteInfoListeners.add(listener);
  return () => {
    siteInfoListeners.delete(listener);
  };
}

export async function fetchSiteInfoCached(options?: {
  force?: boolean;
  ttlMs?: number;
}): Promise<Record<string, unknown> | null> {
  const force = Boolean(options?.force);
  const ttlMs = options?.ttlMs ?? DEFAULT_SITE_INFO_TTL_MS;

  if (!force && siteInfoCache && Date.now() - siteInfoCache.ts < ttlMs) {
    return siteInfoCache.value;
  }
  if (siteInfoInFlight) {
    return siteInfoInFlight;
  }

  const run = async (): Promise<Record<string, unknown> | null> => {
    try {
      const res = await fetch("/api/site-info?t=" + Date.now(), {
        cache: "no-store",
      });
      if (!res.ok) return siteInfoCache ? siteInfoCache.value : null;
      const json = (await res.json()) as Record<string, unknown>;
      const rawPayload = json.data || json.siteInfo || json;
      if (rawPayload && typeof rawPayload === "object") {
        const payload = rawPayload as Record<string, unknown>;
        setCachedSiteInfo(payload);
        return payload;
      }
      return siteInfoCache ? siteInfoCache.value : null;
    } catch {
      return siteInfoCache ? siteInfoCache.value : null;
    }
  };

  const requestPromise = run();
  siteInfoInFlight = requestPromise;
  requestPromise.finally(() => {
    if (siteInfoInFlight === requestPromise) {
      siteInfoInFlight = null;
    }
  });
  return requestPromise;
}

export function extractThemeBuilderFromSiteInfo(
  info: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  if (!info || typeof info !== "object") return {};
  const layoutCfg =
    info.homepage_layout_config && typeof info.homepage_layout_config === "object"
      ? (info.homepage_layout_config as Record<string, unknown>)
      : {};
  const topTb =
    info.theme_builder_config && typeof info.theme_builder_config === "object"
      ? (info.theme_builder_config as Record<string, unknown>)
      : {};
  const nestedTb =
    layoutCfg.theme_builder_config && typeof layoutCfg.theme_builder_config === "object"
      ? (layoutCfg.theme_builder_config as Record<string, unknown>)
      : {};
  return {
    ...nestedTb,
    ...topTb,
    customPageSections: Array.isArray(topTb.customPageSections)
      ? topTb.customPageSections
      : Array.isArray(nestedTb.customPageSections)
      ? nestedTb.customPageSections
      : Array.isArray(layoutCfg.customPageSections)
      ? layoutCfg.customPageSections
      : [],
  };
}

// ─── Package 4: Shared storefront deduplication & short-TTL caches ───
export interface UserSessionResult {
  ok: boolean;
  authenticated: boolean;
  user: Record<string, any> | null;
}

const DEFAULT_USER_SESSION_TTL_MS = 15000;
const DEFAULT_COUPONS_TTL_MS = 30000;
const DEFAULT_CATEGORIES_TTL_MS = 60000;
const DEFAULT_VPN_TTL_MS = 120000;
const VPN_SESSION_CACHE_KEY = "axon_vpn_check_cache_v1";

let userSessionCache: { ts: number; value: UserSessionResult } | null = null;
let userSessionInFlight: Promise<UserSessionResult> | null = null;

let publicCouponsCache: { ts: number; value: any[] } | null = null;
let publicCouponsInFlight: Promise<any[]> | null = null;

let categoriesCache: { ts: number; value: any[] } | null = null;
let categoriesInFlight: Promise<any[]> | null = null;

let vpnCheckCache: { ts: number; isVpn: boolean } | null = null;
let vpnCheckInFlight: Promise<{ ok: boolean; isVpn: boolean }> | null = null;

export function invalidateUserSessionCache(): void {
  userSessionCache = null;
  userSessionInFlight = null;
}

export async function fetchUserSessionCached(options?: {
  force?: boolean;
  ttlMs?: number;
}): Promise<UserSessionResult> {
  const force = Boolean(options?.force);
  const ttlMs = options?.ttlMs ?? DEFAULT_USER_SESSION_TTL_MS;

  if (!force && userSessionCache && Date.now() - userSessionCache.ts < ttlMs) {
    return userSessionCache.value;
  }
  if (!force && userSessionInFlight) {
    return userSessionInFlight;
  }

  const run = async (): Promise<UserSessionResult> => {
    try {
      const res = await fetch("/api/user/session", { cache: "no-store" });
      if (!res.ok) {
        const failVal: UserSessionResult = { ok: false, authenticated: false, user: null };
        userSessionCache = { ts: Date.now(), value: failVal };
        return failVal;
      }
      const json = (await res.json().catch(() => null)) as Record<string, any> | null;
      const user = json && typeof json.user === "object" && json.user ? json.user : null;
      const val: UserSessionResult = {
        ok: true,
        authenticated: Boolean(json?.authenticated && user),
        user: json?.authenticated ? user : null,
      };
      userSessionCache = { ts: Date.now(), value: val };
      return val;
    } catch {
      return { ok: false, authenticated: false, user: null };
    }
  };

  const reqPromise = run();
  userSessionInFlight = reqPromise;
  reqPromise.finally(() => {
    if (userSessionInFlight === reqPromise) userSessionInFlight = null;
  });
  return reqPromise;
}

export function invalidatePublicCouponsCache(): void {
  publicCouponsCache = null;
  publicCouponsInFlight = null;
}

export async function fetchPublicCouponsCached(options?: {
  force?: boolean;
  ttlMs?: number;
}): Promise<any[]> {
  const force = Boolean(options?.force);
  const ttlMs = options?.ttlMs ?? DEFAULT_COUPONS_TTL_MS;

  if (!force && publicCouponsCache && Date.now() - publicCouponsCache.ts < ttlMs) {
    return publicCouponsCache.value;
  }
  if (!force && publicCouponsInFlight) {
    return publicCouponsInFlight;
  }

  const run = async (): Promise<any[]> => {
    try {
      const res = await fetch("/api/public/coupons?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return publicCouponsCache ? publicCouponsCache.value : [];
      const json = (await res.json().catch(() => null)) as Record<string, any> | null;
      const list = Array.isArray(json?.coupons) ? json.coupons : [];
      publicCouponsCache = { ts: Date.now(), value: list };
      return list;
    } catch {
      return publicCouponsCache ? publicCouponsCache.value : [];
    }
  };

  const reqPromise = run();
  publicCouponsInFlight = reqPromise;
  reqPromise.finally(() => {
    if (publicCouponsInFlight === reqPromise) publicCouponsInFlight = null;
  });
  return reqPromise;
}

export function invalidateCategoriesCache(): void {
  categoriesCache = null;
  categoriesInFlight = null;
}

export async function fetchCategoriesCached(options?: {
  force?: boolean;
  ttlMs?: number;
}): Promise<any[]> {
  const force = Boolean(options?.force);
  const ttlMs = options?.ttlMs ?? DEFAULT_CATEGORIES_TTL_MS;

  if (!force && categoriesCache && Date.now() - categoriesCache.ts < ttlMs) {
    return categoriesCache.value;
  }
  if (!force && categoriesInFlight) {
    return categoriesInFlight;
  }

  const run = async (): Promise<any[]> => {
    try {
      const res = await fetch("/api/categories?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return categoriesCache ? categoriesCache.value : [];
      const json = (await res.json().catch(() => null)) as any;
      const list = Array.isArray(json?.categories)
        ? json.categories
        : Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
        ? json
        : [];
      categoriesCache = { ts: Date.now(), value: list };
      return list;
    } catch {
      return categoriesCache ? categoriesCache.value : [];
    }
  };

  const reqPromise = run();
  categoriesInFlight = reqPromise;
  reqPromise.finally(() => {
    if (categoriesInFlight === reqPromise) categoriesInFlight = null;
  });
  return reqPromise;
}

export async function fetchVpnCheckCached(options?: {
  force?: boolean;
  ttlMs?: number;
}): Promise<{ ok: boolean; isVpn: boolean }> {
  const force = Boolean(options?.force);
  const ttlMs = options?.ttlMs ?? DEFAULT_VPN_TTL_MS;

  if (!force) {
    if (vpnCheckCache && Date.now() - vpnCheckCache.ts < ttlMs) {
      return { ok: true, isVpn: vpnCheckCache.isVpn };
    }
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(VPN_SESSION_CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { ts?: number; isVpn?: boolean };
          if (parsed?.ts && Date.now() - parsed.ts < ttlMs) {
            vpnCheckCache = { ts: parsed.ts, isVpn: Boolean(parsed.isVpn) };
            return { ok: true, isVpn: Boolean(parsed.isVpn) };
          }
        }
      } catch {}
    }
    if (vpnCheckInFlight) return vpnCheckInFlight;
  }

  const run = async (): Promise<{ ok: boolean; isVpn: boolean }> => {
    try {
      const res = await fetch("/api/security/vpn-check?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return { ok: false, isVpn: false };
      const data = (await res.json().catch(() => null)) as Record<string, any> | null;
      const isVpn = Boolean(data?.isVpn);
      const ts = Date.now();
      vpnCheckCache = { ts, isVpn };
      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem(VPN_SESSION_CACHE_KEY, JSON.stringify({ ts, isVpn }));
        } catch {}
      }
      return { ok: true, isVpn };
    } catch {
      return { ok: false, isVpn: false };
    }
  };

  const reqPromise = run();
  vpnCheckInFlight = reqPromise;
  reqPromise.finally(() => {
    if (vpnCheckInFlight === reqPromise) vpnCheckInFlight = null;
  });
  return reqPromise;
}

// ─── Package 5: Shared /api/products deduplication for admin product & bulk panels ───
const DEFAULT_PRODUCTS_TTL_MS = 2500;
let productsCache: { ts: number; value: Record<string, any> } | null = null;
let productsInFlight: Promise<Record<string, any>> | null = null;

export function invalidateProductsCache(): void {
  productsCache = null;
  productsInFlight = null;
}

export async function fetchProductsCached(options?: {
  force?: boolean;
  ttlMs?: number;
}): Promise<Record<string, any>> {
  const force = Boolean(options?.force);
  const ttlMs = options?.ttlMs ?? DEFAULT_PRODUCTS_TTL_MS;

  if (!force && productsCache && Date.now() - productsCache.ts < ttlMs) {
    return productsCache.value;
  }
  if (!force && productsInFlight) {
    return productsInFlight;
  }

  const run = async (): Promise<Record<string, any>> => {
    try {
      const res = await fetch("/api/products?t=" + Date.now(), { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (res.ok && json) {
        productsCache = { ts: Date.now(), value: json };
        return json;
      }
      return productsCache ? productsCache.value : { success: false, products: [], data: [] };
    } catch {
      return productsCache ? productsCache.value : { success: false, products: [], data: [] };
    }
  };

  const p = run();
  productsInFlight = p;
  p.finally(() => {
    if (productsInFlight === p) productsInFlight = null;
  });
  return p;
}

// ─── Package 7: Deduplicate simultaneous /api/theme-builder calls in admin studios ───
const DEFAULT_THEME_BUILDER_TTL_MS = 3000;
let themeBuilderCache: { ts: number; ok: boolean; status: number; data: Record<string, any> } | null = null;
let themeBuilderInFlight: Promise<{ ok: boolean; status: number; data: Record<string, any> }> | null = null;

export function invalidateThemeBuilderCache(): void {
  themeBuilderCache = null;
  themeBuilderInFlight = null;
}

export async function fetchThemeBuilderResponseCached(options?: {
  force?: boolean;
  ttlMs?: number;
}): Promise<{ ok: boolean; status: number; json: () => Promise<any> }> {
  const force = Boolean(options?.force);
  const ttlMs = options?.ttlMs ?? DEFAULT_THEME_BUILDER_TTL_MS;

  if (!force && themeBuilderCache && Date.now() - themeBuilderCache.ts < ttlMs) {
    const snap = themeBuilderCache;
    return { ok: snap.ok, status: snap.status, json: async () => snap.data };
  }
  if (!force && themeBuilderInFlight) {
    const snap = await themeBuilderInFlight;
    return { ok: snap.ok, status: snap.status, json: async () => snap.data };
  }

  const run = async () => {
    try {
      const res = await fetch("/api/theme-builder?t=" + Date.now(), { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as Record<string, any>;
      const entry = { ts: Date.now(), ok: res.ok, status: res.status, data };
      if (res.ok) themeBuilderCache = entry;
      return entry;
    } catch {
      return { ts: Date.now(), ok: false, status: 500, data: {} };
    }
  };

  const reqP = run();
  themeBuilderInFlight = reqP;
  reqP.finally(() => {
    if (themeBuilderInFlight === reqP) themeBuilderInFlight = null;
  });
  const snap = await reqP;
  return { ok: snap.ok, status: snap.status, json: async () => snap.data };
}
