// File Path: components/LayoutShell.tsx
"use client";

import React, { useState, useEffect } from "react";
import AdminDialogHost from "@/components/admin/AdminDialogHost";
import { fetchAdminAuthCached } from "@/lib/clientFetchCache";
import { usePathname } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ContactDock from "@/components/ContactDock";
import CartDrawer from "@/components/CartDrawer";
import MobileBottomNav from "@/components/MobileBottomNav";
import ThemeProvider from "@/components/ThemeProvider";
import ClientLayoutEnhancer from "@/components/ClientLayoutEnhancer";
import VpnGuardModal from "@/components/VpnGuardModal";
import CookieConsentBanner from "@/components/CookieConsentBanner";
import { useSiteInfo } from "@/context/SiteInfoContext";
import { CompareProvider } from "@/context/CompareContext";
import MaintenancePage from "@/app/maintenance/page";
import dynamic from "next/dynamic";
import LivePageSectionsRenderer from "@/components/LivePageSectionsRenderer";

const ModularPageRenderer = dynamic(() => import("@/components/modular/ModularPageRenderer"), {
  ssr: false,
});

const EDITABLE_CORE_ROUTE_SLUGS: Record<string, string> = {
  "/": "home",
  "/products": "products",
  "/about": "about",
  "/contact": "contact",
  "/privacy": "privacy",
  "/terms": "terms",
  "/refund-policy": "refund-policy",
  "/cookie-policy": "cookie-policy",
  "/blog": "blog",
  "/news": "news",
};

const CHROME_TYPES = new Set([
  "HeaderCapsuleBar",
  "GlobalFooterBlock",
  "GlobalHeaderMount",
  "GlobalFooterMount",
]);

function hasRenderableOverride(rec: any): boolean {
  if (!rec || rec._deleted || rec.is_published === false || rec.override_default !== true) {
    return false;
  }
  const content = rec?.puck_data?.content || rec?.blocks?.content;
  if (!Array.isArray(content)) return false;
  return content.some((b: any) => !CHROME_TYPES.has(String(b?.type || "")));
}

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const isAdminRoute = pathname.startsWith("/admin");
  const { siteInfo } = useSiteInfo();
  const [isVerifiedAdmin, setIsVerifiedAdmin] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [liveOverrideState, setLiveOverrideState] = useState(null as any);
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  const coreRouteSlug = !isAdminRoute ? EDITABLE_CORE_ROUTE_SLUGS[cleanPath] || '' : '';

  useEffect(() => {
    setMounted(true);
  }, []);

  const mapFromSiteInfo = siteInfo?.homepage_layout_config?.modular_pages_map;
  const siteInfoOverridePage =
    mounted && coreRouteSlug && mapFromSiteInfo && typeof mapFromSiteInfo === 'object'
      ? mapFromSiteInfo[coreRouteSlug]
      : null;

  useEffect(() => {
    if (!mounted || !coreRouteSlug) {
      setLiveOverrideState(null);
      return;
    }
    let active = true;
    const loadLiveOverride = () => {
      fetch('/api/pages?slug=' + encodeURIComponent(coreRouteSlug) + '&t=' + Date.now(), { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (active) setLiveOverrideState({ slug: coreRouteSlug, page: j?.page || null });
        })
        .catch(() => {});
    };
    loadLiveOverride();
    window.addEventListener('axon_pages_studio_updated', loadLiveOverride);
    return () => {
      active = false;
      window.removeEventListener('axon_pages_studio_updated', loadLiveOverride);
    };
  }, [mounted, coreRouteSlug]);

  const resolvedCoreCandidate =
    liveOverrideState && liveOverrideState.slug === coreRouteSlug
      ? liveOverrideState.page
      : siteInfoOverridePage;

  const activeCoreOverride =
    mounted && hasRenderableOverride(resolvedCoreCandidate) ? resolvedCoreCandidate : null;

  const layoutCfg = siteInfo?.homepage_layout_config || {};
  const sys =
    siteInfo?.settings ||
    siteInfo?.system_settings ||
    layoutCfg?.system_settings ||
    {};

  const rawMaint = Boolean(
    sys.maintenanceMode ||
      (siteInfo?.maintenance_mode &&
        siteInfo.maintenance_mode !== "none" &&
        siteInfo.maintenance_mode !== "false")
  );

  useEffect(() => {
    if (isAdminRoute || !rawMaint) {
      setIsVerifiedAdmin(false);
      return;
    }
    let active = true;
    fetchAdminAuthCached()
      .then((auth) => {
        if (active) {
          setIsVerifiedAdmin(Boolean(auth.authenticated && auth.user));
        }
      })
      .catch(() => {
        if (active) setIsVerifiedAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [isAdminRoute, rawMaint]);

  const allowAdminBypass =
    sys.maintenanceAdminBypass !== false && isVerifiedAdmin;

  const isMaintenanceActive =
    !isAdminRoute &&
    pathname !== "/maintenance" &&
    rawMaint &&
    !allowAdminBypass;

  if (isMaintenanceActive) return <MaintenancePage />;

  return (
    <ThemeProvider>
      <CompareProvider>
        <ClientLayoutEnhancer />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-[9999] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[var(--accent-blue)] focus:text-white focus:font-black focus:text-xs focus:shadow-xl"
        >
          پرش به محتوای اصلی
        </a>
        <VpnGuardModal />
        {!isAdminRoute && <CookieConsentBanner />}
        {!isAdminRoute && <AdminDialogHost />}
        <div
          className="min-h-screen flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-300"
          style={{ overflowX: "hidden" }}
        >
          {!isAdminRoute && <Header />}
          <main
            className={[
              "flex-1 w-full",
              !isAdminRoute ? "min-h-screen pt-20 sm:pt-24 md:pt-28 pb-4 md:pb-8" : "",
            ].join(" ")}
          >
            <div id="main-content" tabIndex={-1} className="flex-1 outline-none">
              {!isAdminRoute && <LivePageSectionsRenderer position="top" />}
              {activeCoreOverride && coreRouteSlug ? (
                <ModularPageRenderer initialPage={activeCoreOverride} slug={coreRouteSlug} />
              ) : (
                children
              )}
              {!isAdminRoute && <LivePageSectionsRenderer position="bottom" />}
            </div>
          </main>
          {!isAdminRoute && (
            <>
              <Footer />
              <ContactDock />
              <CartDrawer />
              <MobileBottomNav />
            </>
          )}
        </div>
      </CompareProvider>
    </ThemeProvider>
  );
}