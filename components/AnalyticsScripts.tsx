// File Path: components/AnalyticsScripts.tsx
"use client";

import React, { useEffect, useState, Suspense } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { trackAnalyticsEvent } from "@/lib/analyticsEvents";
import { readStoredCookieConsent } from "@/components/CookieConsentBanner";

function RoutePageViewTracker({
  gtmId,
  ga4Id,
}: {
  gtmId: string;
  ga4Id: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!gtmId && !ga4Id) return;
    if (pathname?.startsWith("/admin")) return;
    const query = searchParams?.toString();
    const pagePath = query ? `${pathname}?${query}` : pathname || "/";
    trackAnalyticsEvent("page_view", {
      page_path: pagePath,
      page_location:
        typeof window !== "undefined" ? window.location.href : pagePath,
      page_title: typeof document !== "undefined" ? document.title : "",
    });
  }, [pathname, searchParams, gtmId, ga4Id]);

  return null;
}

export default function AnalyticsScripts({
  gtmId,
  ga4Id,
}: {
  gtmId?: string;
  ga4Id?: string;
}) {
  const [hasConsent, setHasConsent] = useState(false);

  useEffect(() => {
    const existing = readStoredCookieConsent();
    setHasConsent(Boolean(existing?.analytics));

    const onConsentUpdate = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      setHasConsent(Boolean(detail?.analytics));
    };

    window.addEventListener("axon_cookie_consent_updated", onConsentUpdate);
    return () =>
      window.removeEventListener("axon_cookie_consent_updated", onConsentUpdate);
  }, []);

  const cleanGtm = /^GTM-[A-Z0-9]+$/i.test(String(gtmId || "").trim())
    ? String(gtmId).trim().toUpperCase()
    : "";
  const cleanGa4 = /^G-[A-Z0-9]+$/i.test(String(ga4Id || "").trim())
    ? String(ga4Id).trim().toUpperCase()
    : "";

  if ((!cleanGtm && !cleanGa4) || !hasConsent) return null;

  return (
    <>
      {cleanGtm && (
        <>
          <Script
            id="axon-gtm-script"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(cleanGtm)});`,
            }}
          />
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(cleanGtm)}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        </>
      )}

      {cleanGa4 && (
        <>
          <Script
            id="axon-ga4-src"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanGa4)}`}
            strategy="afterInteractive"
          />
          <Script
            id="axon-ga4-init"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config',${JSON.stringify(cleanGa4)},{send_page_view:false});`,
            }}
          />
        </>
      )}

      <Suspense fallback={null}>
        <RoutePageViewTracker gtmId={cleanGtm} ga4Id={cleanGa4} />
      </Suspense>
    </>
  );
}
