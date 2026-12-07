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
        `${supabaseUrl}/rest/v1/posts?${filterCol}=eq.${encodeURIComponent(decoded)}&select=title,category,author&limit=1`,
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
    ).slice(0, 90);
    const category = String(post?.category || "AXON CORE EDITORIAL");
    const author = String(post?.author || "تحریریه فنی آکسون کور");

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
          {/* نوار بالای کارت */}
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
                border: "2px solid #6366f1",
                padding: "10px 24px",
                borderRadius: "999px",
              }}
            >
              <span style={{ fontSize: 22, fontWeight: 900, color: "#818cf8" }}>
                AXON MAGAZINE
              </span>
              <span style={{ fontSize: 18, color: "#94a3b8" }}>|</span>
              <span style={{ fontSize: 18, color: "#e2e8f0" }}>
                AXONCORE.IR
              </span>
            </div>

            <span
              style={{
                background: "#1e1b4b",
                color: "#a5b4fc",
                border: "1px solid #6366f1",
                padding: "10px 24px",
                borderRadius: "999px",
                fontSize: 22,
                fontWeight: 800,
              }}
            >
              {category}
            </span>
          </div>

          {/* عنوان مقاله */}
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
                fontSize: 38,
                fontWeight: 900,
                lineHeight: 1.5,
                color: "#f8fafc",
              }}
            >
              {title}
            </div>
          </div>

          {/* نوار پایین کارت */}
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
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            <span style={{ color: "#94a3b8" }}>{author}</span>
            <span style={{ color: "#38bdf8" }}>مجله تخصصی آکسون کور</span>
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