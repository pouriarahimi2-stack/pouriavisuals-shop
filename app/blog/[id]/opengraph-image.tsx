// File Path: app/blog/[id]/opengraph-image.tsx
import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "مجله تخصصی فناوری آکسون کور";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const bundledBlogFontPromise = fetch(
  new URL("../../../public/fonts/Vazirmatn-Bold.ttf", import.meta.url)
)
  .then((res) => (res.ok ? res.arrayBuffer() : null))
  .catch(() => null);

async function fetchImageBuffer(rawUrl: string): Promise<ArrayBuffer | null> {
  if (!rawUrl || !rawUrl.startsWith("http")) return null;
  try {
    const res = await fetch(rawUrl, {
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (
      !ct.includes("image/png") &&
      !ct.includes("image/jpeg") &&
      !ct.includes("image/jpg")
    ) {
      return null;
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > 2 * 1024 * 1024) return null;
    return buf;
  } catch {
    return null;
  }
}

export default async function BlogOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const fontData = await bundledBlogFontPromise;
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
          signal: AbortSignal.timeout(2500),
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
    const coverBuffer = await fetchImageBuffer(rawCover);

    const imgRes = new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            background: "#090d16",
            color: "#ffffff",
            padding: "56px 64px",
            fontFamily: fontData ? "Vazirmatn" : "sans-serif",
          }}
        >
          <div
            style={{
              width: "360px",
              height: "420px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#111827",
              borderRadius: "32px",
              border: "2px solid #6366f1",
              overflow: "hidden",
            }}
          >
            {coverBuffer ? (
              <img
                src={coverBuffer as any}
                alt={title}
                width={320}
                height={360}
                style={{
                  objectFit: "cover",
                  borderRadius: "20px",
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
              width: "660px",
              height: "420px",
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
                  background: "#1e1b4b",
                  color: "#a5b4fc",
                  border: "1px solid #6366f1",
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
                borderTop: "1px solid #334155",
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