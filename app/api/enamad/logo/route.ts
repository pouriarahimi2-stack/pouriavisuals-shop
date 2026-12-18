// File Path: app/api/enamad/logo/route.ts
import { NextRequest, NextResponse } from "next/server";

const DEFAULT_ID = "7434404";
const DEFAULT_CODE = "RqxtofLwJnKsvqQACWz1mvYVVKykOrtD";

const FALLBACK_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88" viewBox="0 0 88 88" role="img" aria-label="Enamad Trust Seal">',
  "  <defs>",
  '    <linearGradient id="eg" x1="0" y1="0" x2="1" y2="1">',
  '      <stop offset="0%" stop-color="#0284c7"/>',
  '      <stop offset="100%" stop-color="#2563eb"/>',
  "    </linearGradient>",
  "  </defs>",
  '  <rect x="2" y="2" width="84" height="84" rx="18" fill="url(#eg)" fill-opacity="0.1" stroke="#0284c7" stroke-opacity="0.35" stroke-width="1.5"/>',
  '  <path d="M44 14L66 22V41C66 55.5 56.6 67.4 44 72C31.4 67.4 22 55.5 22 41V22L44 14Z" fill="url(#eg)"/>',
  '  <path d="M35.5 42.5L41.5 48.5L53.5 35.5" fill="none" stroke="#ffffff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>',
  '  <circle cx="65" cy="21" r="6" fill="#10b981" stroke="#ffffff" stroke-width="2"/>',
  "</svg>",
].join("\n");

export async function GET(req: NextRequest) {
  const rawId = (req.nextUrl.searchParams.get("id") || "").trim();
  const rawCode = (req.nextUrl.searchParams.get("code") || "").trim();

  const safeId = /^\d{3,12}$/.test(rawId) ? rawId : DEFAULT_ID;
  const safeCode = /^[A-Za-z0-9_-]{8,80}$/.test(rawCode) ? rawCode : DEFAULT_CODE;

  const upstreamUrl =
    "https://trustseal.enamad.ir/logo.aspx?id=" +
    encodeURIComponent(safeId) +
    "&Code=" +
    encodeURIComponent(safeCode);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);

  try {
    const res = await fetch(upstreamUrl, {
      signal: controller.signal,
      headers: {
        Referer: "https://axoncore.ir/",
        "User-Agent": "Mozilla/5.0 (compatible; AxonCoreBot/1.0)",
        Accept: "image/avif,image/webp,image/png,image/*,*/*;q=0.8",
      },
      next: { revalidate: 86400 },
    });

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (res.ok && contentType.startsWith("image/")) {
      const buf = await res.arrayBuffer();
      if (buf.byteLength > 200) {
        return new NextResponse(buf, {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
            "X-Enamad-Source": "upstream",
          },
        });
      }
    }
  } catch {
    // Fallback SVG below ensures zero browser ERR_TIMED_OUT
  } finally {
    clearTimeout(timer);
  }

  return new NextResponse(FALLBACK_SVG, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "X-Enamad-Source": "fallback-svg",
    },
  });
}
