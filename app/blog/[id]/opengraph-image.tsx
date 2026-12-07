// File Path: app/blog/[id]/opengraph-image.tsx
import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "مجله تخصصی فناوری آکسون کور";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let cachedBlogFont: ArrayBuffer | null = null;

async function getPersianFont(baseUrl: string): Promise<ArrayBuffer | null> {
  if (cachedBlogFont) return cachedBlogFont;
  try {
    const res = await fetch(`${baseUrl}/fonts/Vazirmatn-Bold.ttf`, {
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      cachedBlogFont = await res.arrayBuffer();
      return cachedBlogFont;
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

export default async function BlogOpenGraphImage({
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
    const decoded = decodeURIComponent(String(id || "")).trim();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

    let post: Record<string, unknown> | null = null;

    if (supabaseUrl && serviceKey && decoded) {
      const filterCol = UUID_REGEX.test(decoded) ? "id" : "slug";
      const dbRes = await fetch(
        `${supabaseUrl}/rest/v1/posts?${filterCol}=eq.${encodeURIComponent(decoded)}&select=title,category,image_url&limit=1`,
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
          post = rows[0];
        }
      }
    }

    const title = String(
      post?.title || "مجله تخصصی فناوری و راهنمای خرید کالای دیجیتال"
    ).slice(0, 85);
    const category = String(post?.category || "AXON CORE EDITORIAL");
    const rawCover =
      typeof post?.image_url === "string" && post.image_url.startsWith("http")
        ? post.image_url
        : "";
    const safeCoverUrl = await resolveSupportedImageUrl(rawCover);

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
              "linear-gradient(135deg, #090d16 0%, #1e1b4b 55%, #0c4a6e 100%)",
            color: "#ffffff",
            padding: "56px 64px",
            fontFamily: fontData ? "Vazirmatn" : "sans-serif",
          }}
        >
          <div
            style={{
              width: "420px",
              height: "460px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(255,255,255,0.06)",
              borderRadius: "36px",
              border: "2px solid rgba(129,140,248,0.4)",
              overflow: "hidden",
            }}
          >
            {safeCoverUrl ? (
              <img
                src={safeCoverUrl}
                alt={title}
                width={420}
                height={460}
                style={{
                  objectFit: "cover",
                }}
              />
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "12px",
                  color: "#818cf8",
                }}
              >
                <span style={{ fontSize: 34, fontWeight: 900 }}>
                  AXON MAGAZINE
                </span>
                <span style={{ fontSize: 18, color: "#94a3b8" }}>
                  TECH REVIEWS & GUIDES
                </span>
              </div>
            )}
          </div>

          <div
            style={{
              width: "600px",
              height: "460px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              alignItems: "flex-end",
              textAlign: "right",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span
                style={{
                  background: "rgba(99,102,241,0.25)",
                  color: "#a5b4fc",
                  border: "1px solid rgba(129,140,248,0.4)",
                  padding: "8px 20px",
                  borderRadius: "999px",
                  fontSize: 20,
                  fontWeight: 800,
                }}
              >
                {category}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                fontSize: 36,
                fontWeight: 900,
                lineHeight: 1.45,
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
                borderTop: "1px solid rgba(148,163,184,0.25)",
                paddingTop: "20px",
                fontSize: 22,
                fontWeight: 800,
                color: "#38bdf8",
              }}
            >
              <span>AXONCORE.IR / BLOG</span>
              <span>مجله تخصصی آکسون کور</span>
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
            color: "#818cf8",
            fontSize: 48,
            fontWeight: 900,
          }}
        >
          AXON CORE MAGAZINE
        </div>
      ),
      { ...size }
    );
  }
}