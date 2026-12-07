// File Path: app/products/[id]/opengraph-image.tsx
import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "مشخصات و قیمت محصول در آکسون کور";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const bundledFontPromise = fetch(
  new URL("../../../public/fonts/Vazirmatn-Bold.ttf", import.meta.url)
)
  .then((res) => (res.ok ? res.arrayBuffer() : null))
  .catch(() => null);

export default async function ProductOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const fontData = await bundledFontPromise;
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
        `${supabaseUrl}/rest/v1/products?id=eq.${encodeURIComponent(id)}&select=title,name,category,price,discount_price,stock,is_available,warranty&limit=1`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(2500),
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
    ).slice(0, 80);
    const category = String(product?.category || "AXON CORE STORE");
    const warranty = String(
      product?.warranty || "تضمین اصالت فیزیکی و ارسال سریع"
    ).slice(0, 45);
    const basePrice = Number(product?.price || 0);
    const discPrice = Number(product?.discount_price || 0);
    const finalPrice =
      discPrice > 0 && discPrice < basePrice ? discPrice : basePrice;
    const isAvailable =
      product?.is_available !== false &&
      Number(product?.stock ?? 1) > 0 &&
      finalPrice > 0;

    const imgRes = new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "#090d16",
            color: "#ffffff",
            padding: "56px 68px",
            fontFamily: fontData ? "Vazirmatn" : "sans-serif",
          }}
        >
          {/* نوار بالای کارت: برند و دسته‌بندی */}
          <div
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                background: "#0f172a",
                border: "2px solid #0284c7",
                padding: "10px 24px",
                borderRadius: "999px",
              }}
            >
              <span style={{ fontSize: 22, fontWeight: 900, color: "#38bdf8" }}>
                AXON CORE
              </span>
              <span style={{ fontSize: 18, color: "#94a3b8" }}>|</span>
              <span style={{ fontSize: 18, color: "#e2e8f0" }}>
                AXONCORE.IR
              </span>
            </div>

            <span
              style={{
                background: "#0c4a6e",
                color: "#38bdf8",
                border: "1px solid #0284c7",
                padding: "10px 24px",
                borderRadius: "999px",
                fontSize: 22,
                fontWeight: 800,
              }}
            >
              {category}
            </span>
          </div>

          {/* عنوان محصول */}
          <div
            style={{
              width: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              textAlign: "right",
              gap: "16px",
              background: "#0f172a",
              border: "1px solid #1e293b",
              borderRadius: "28px",
              padding: "36px 40px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 40,
                fontWeight: 900,
                lineHeight: 1.45,
                color: "#f8fafc",
              }}
            >
              {title}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 20,
                color: "#94a3b8",
              }}
            >
              {warranty}
            </div>
          </div>

          {/* نوار پایین کارت: وضعیت موجودی و قیمت */}
          <div
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "#0f172a",
              border: "2px solid #1e293b",
              borderRadius: "24px",
              padding: "22px 32px",
            }}
          >
            <span
              style={{
                fontSize: 24,
                fontWeight: 800,
                color: isAvailable ? "#34d399" : "#fb7185",
              }}
            >
              {isAvailable ? "موجود و آماده ارسال" : "ناموجود"}
            </span>

            <span
              style={{
                fontSize: 32,
                fontWeight: 900,
                color: "#38bdf8",
              }}
            >
              {isAvailable
                ? `${finalPrice.toLocaleString("en-US")} تومان`
                : "مشاهده مشخصات در سایت"}
            </span>
          </div>
        </div>
      ),
      {
        ...size,
        ...(fontOptions.length > 0 ? { fonts: fontOptions } : {}),
      }
    );

    const pngBuffer = await imgRes.arrayBuffer();
    return new Response(pngBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(pngBuffer.byteLength),
        "Cache-Control":
          "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    const fallbackRes = new ImageResponse(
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
    const fallbackBuf = await fallbackRes.arrayBuffer();
    return new Response(fallbackBuf, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(fallbackBuf.byteLength),
      },
    });
  }
}