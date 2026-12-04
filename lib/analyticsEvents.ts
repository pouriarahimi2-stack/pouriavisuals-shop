// File Path: lib/analyticsEvents.ts

export function trackAnalyticsEvent(
  eventName: string,
  params: Record<string, any> = {}
): void {
  if (typeof window === "undefined") return;
  try {
    const w = window as any;
    w.dataLayer = w.dataLayer || [];
    if (params.ecommerce) {
      w.dataLayer.push({ ecommerce: null });
    }
    w.dataLayer.push({
      event: eventName,
      ...params,
    });
    if (typeof w.gtag === "function") {
      w.gtag("event", eventName, params);
    }
  } catch {}
}