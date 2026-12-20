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

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const isAdminRoute = pathname.startsWith("/admin");
  const { siteInfo } = useSiteInfo();
  const [isVerifiedAdmin, setIsVerifiedAdmin] = useState(false);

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
            <div id="main-content" tabIndex={-1} className="flex-1 outline-none">{children}</div>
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