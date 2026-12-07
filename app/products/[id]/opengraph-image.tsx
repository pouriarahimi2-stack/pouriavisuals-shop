// File Path: app/products/[id]/opengraph-image.tsx
import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "مشخصات و قیمت محصول در آکسون کور";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

let cachedFont: ArrayBuffer | null = null;

async function getPersianFont(baseUrl: string): Promise<ArrayBuffer | null> {
  if (cachedFont) return cachedFont;
  try {
    const res = await fetch(`${baseUrl}/fonts/Vazirmatn-Bold.ttf`, {
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      cachedFont = await res.arrayBuffer();
      return cachedFont;
    }
  } catch {}
  return null;
}

async function resolveSupportedImageUrl(rawUrl: string): Promise<string> {
  if (!rawUrl || !rawUrl.startsWith("http")) return "";
  try {
    const res = await fetch(rawUrl, {
      method: "HEAD",
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return "";
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (
      ct.includes("image/png") ||
      ct.includes("image/jpeg") ||
      ct.includes("image/jpg")
    ) {
      return rawUrl;
    }
  } catch {}
  return "";
}

export default async function ProductOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://axoncore.ir"
  ).replace(/\/+$/, "");

  const fontData = await getPersianFont(baseUrl);
  const fontOptions = fontData
    ? [
        {
          name: "Vazirmatn",
          data: fontData,
          style: "normal" as const,
          weight: 700 as const,
        },
      ]
    : [];

  try {
    const { id } = await params;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

    let product: Record<string, unknown> | null = null;

    if (supabaseUrl && serviceKey && id) {
      const dbRes = await fetch(
        `${supabaseUrl}/rest/v1/products?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(3000),
        }
      );
      if (dbRes.ok) {
        const rows = await dbRes.json();
        if (Array.isArray(rows) && rows.length > 0) {
          product = rows[0];
        }
      }
    }

    const title = String(
      product?.title || product?.name || "تجهیزات هوشمند و کالای دیجیتال"
    ).slice(0, 75);
    const category = String(product?.category || "AXON CORE STORE");
    const basePrice = Number(product?.price || 0);
    const discPrice = Number(product?.discount_price || 0);
    const finalPrice =
      discPrice > 0 && discPrice < basePrice ? discPrice : basePrice;
    const isAvailable =
      product?.is_available !== false &&
      Number(product?.stock ?? 1) > 0 &&
      finalPrice > 0;

    let rawImg =
      typeof product?.image === "string" && product.image.startsWith("http")
        ? product.image
        : "";

    if (!rawImg && typeof product?.description === "string") {
      const metaMatch = product.description.match(
        /<!--MEDIA_METADATA:(.*?)-->/
      );
      if (metaMatch && metaMatch[1]) {
        try {
          const parsed = JSON.parse(metaMatch[1]);
          if (Array.isArray(parsed.images) && parsed.images[0]) {
            rawImg = String(parsed.images[0]);
          }
        } catch {}
      }
    }

    const safeImgUrl = await resolveSupportedImageUrl(rawImg);

    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            background:
              "linear-gradient(135deg, #060b19 0%, #0f172a 55%, #082f49 100%)",
            color: "#ffffff",
            padding: "56px 64px",
            fontFamily: fontData ? "Vazirmatn" : "sans-serif",
          }}
        >
          <div
            style={{
              width: "400px",
              height: "460px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(255,255,255,0.06)",
              borderRadius: "36px",
              border: "2px solid rgba(56,189,248,0.35)",
              padding: "24px",
            }}
          >
            {safeImgUrl ? (
              <img
                src={safeImgUrl}
                alt={title}
                width={340}
                height={340}
                style={{
                  objectFit: "contain",
                  borderRadius: "24px",
                }}
              />
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "12px",
                  color: "#38bdf8",
                }}
              >
                <span style={{ fontSize: 38, fontWeight: 900 }}>AXON CORE</span>
                <span style={{ fontSize: 18, color: "#94a3b8" }}>
                  TECH & GADGETS
                </span>
              </div>
            )}
          </div>

          <div
            style={{
              width: "620px",
              height: "460px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              alignItems: "flex-end",
              textAlign: "right",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <span
                style={{
                  background: "rgba(14,165,233,0.2)",
                  color: "#38bdf8",
                  border: "1px solid rgba(56,189,248,0.4)",
                  padding: "8px 20px",
                  borderRadius: "999px",
                  fontSize: 20,
                  fontWeight: 800,
                }}
              >
                {category}
              </span>
              <span
                style={{
                  background: "rgba(255,255,255,0.1)",
                  color: "#e2e8f0",
                  padding: "8px 20px",
                  borderRadius: "999px",
                  fontSize: 18,
                  fontWeight: 800,
                }}
              >
                AXONCORE.IR
              </span>
            </div>

            <div
              style={{
                display: "flex",
                fontSize: 36,
                fontWeight: 900,
                lineHeight: 1.4,
                color: "#f8fafc",
              }}
            >
              {title}
            </div>

            <div
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "rgba(15,23,42,0.85)",
                border: "1px solid rgba(148,163,184,0.25)",
                borderRadius: "24px",
                padding: "20px 28px",
              }}
            >
              <span
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: isAvailable ? "#34d399" : "#fb7185",
                }}
              >
                {isAvailable ? "موجود و آماده ارسال" : "ناموجود"}
              </span>

              <span
                style={{
                  fontSize: 28,
                  fontWeight: 900,
                  color: "#38bdf8",
                }}
              >
                {isAvailable
                  ? `${finalPrice.toLocaleString("en-US")} تومان`
                  : "AXON CORE"}
              </span>
            </div>
          </div>
        </div>
      ),
      {
        ...size,
        ...(fontOptions.length > 0 ? { fonts: fontOptions } : {}),
        headers: {
          "Cache-Control":
            "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#090d16",
            color: "#38bdf8",
            fontSize: 54,
            fontWeight: 900,
          }}
        >
          AXON CORE | AXONCORE.IR
        </div>
      ),
      { ...size }
    );
  }
}