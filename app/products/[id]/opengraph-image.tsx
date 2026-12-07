// File Path: app/products/[id]/opengraph-image.tsx
import { ImageResponse } from "next/og";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { unpackProductRow } from "@/lib/productUnpacker";

export const runtime = "nodejs";
export const alt = "مشخصات و قیمت محصول در آکسون کور";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

let cachedFontData: ArrayBuffer | null = null;

async function loadPersianFont(): Promise<ArrayBuffer | null> {
  if (cachedFontData) return cachedFontData;
  try {
    const res = await fetch(
      "https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf",
      { signal: AbortSignal.timeout(3000) }
    );
    if (res.ok) {
      cachedFontData = await res.arrayBuffer();
      return cachedFontData;
    }
  } catch {}
  return null;
}

async function loadSafeImageDataUri(url: string): Promise<string> {
  if (!url || !url.startsWith("http")) return "";
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!res.ok) return "";
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (
      !ct.includes("image/png") &&
      !ct.includes("image/jpeg") &&
      !ct.includes("image/jpg") &&
      !ct.includes("image/gif")
    ) {
      return "";
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 3 * 1024 * 1024) return "";
    const b64 = Buffer.from(buf).toString("base64");
    return `data:${ct.split(";")[0]};base64,${b64}`;
  } catch {
    return "";
  }
}

export default async function ProductOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const fontData = await loadPersianFont();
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
    const { data: rawProd } = await supabaseAdmin
      .from("products")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    const product = rawProd ? unpackProductRow(rawProd) : null;
    const title = String(
      product?.title || product?.name || "تجهیزات هوشمند و کالای دیجیتال"
    ).slice(0, 75);
    const category = String(product?.category || "AXON CORE STORE");
    const finalPrice = Number(product?.discount_price || product?.price || 0);
    const isAvailable =
      product?.is_available !== false &&
      Number(product?.stock ?? 0) > 0 &&
      finalPrice > 0;
    const rawImg =
      typeof product?.image === "string" && product.image.startsWith("http")
        ? product.image
        : "";
    const safeImgUri = await loadSafeImageDataUri(rawImg);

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
          {/* کادر تصویر محصول */}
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
              overflow: "hidden",
              padding: "24px",
            }}
          >
            {safeImgUri ? (
              <img
                src={safeImgUri}
                alt={title}
                style={{
                  width: "100%",
                  height: "100%",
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

          {/* اطلاعات محصول، دسته‌بندی و قیمت */}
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
                fontSize: 38,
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
            flexDirection: "column",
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