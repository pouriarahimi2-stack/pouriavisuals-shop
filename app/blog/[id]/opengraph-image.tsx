// File Path: app/blog/[id]/opengraph-image.tsx
import fs from "fs";
import path from "path";
import { ImageResponse } from "next/og";
import { supabaseAdmin } from "@/lib/supabaseServer";

export const runtime = "nodejs";
export const alt = "مجله تخصصی فناوری آکسون کور";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let cachedLocalBlogFont: ArrayBuffer | null = null;

function getLocalFontBuffer(): ArrayBuffer | null {
  if (cachedLocalBlogFont) return cachedLocalBlogFont;
  try {
    const fontPath = path.join(
      process.cwd(),
      "public",
      "fonts",
      "Vazirmatn-Bold.ttf"
    );
    if (fs.existsSync(fontPath)) {
      const buf = fs.readFileSync(fontPath);
      cachedLocalBlogFont = buf.buffer.slice(
        buf.byteOffset,
        buf.byteOffset + buf.byteLength
      );
      return cachedLocalBlogFont;
    }
  } catch {}
  return null;
}

async function fetchBinaryImage(url: string): Promise<ArrayBuffer | null> {
  if (!url || !url.startsWith("http")) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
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
  const fontData = getLocalFontBuffer();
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

    let post: any = null;
    if (UUID_REGEX.test(decoded)) {
      const { data } = await supabaseAdmin
        .from("posts")
        .select("title, category, image_url")
        .eq("id", decoded)
        .maybeSingle();
      post = data;
    }
    if (!post) {
      const { data } = await supabaseAdmin
        .from("posts")
        .select("title, category, image_url")
        .eq("slug", decoded)
        .maybeSingle();
      post = data;
    }

    const title = String(
      post?.title || "مجله تخصصی فناوری و راهنمای خرید کالای دیجیتال"
    ).slice(0, 85);
    const category = String(post?.category || "AXON CORE EDITORIAL");
    const rawCover =
      typeof post?.image_url === "string" && post.image_url.startsWith("http")
        ? post.image_url
        : "";
    const coverBuffer = await fetchBinaryImage(rawCover);

    const imgResponse = new ImageResponse(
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
            {coverBuffer ? (
              <img
                src={coverBuffer as any}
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
      }
    );

    const pngBuffer = await imgResponse.arrayBuffer();
    return new Response(pngBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control":
          "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    const fallback = new ImageResponse(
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
    const fallbackBuf = await fallback.arrayBuffer();
    return new Response(fallbackBuf, {
      status: 200,
      headers: { "Content-Type": "image/png" },
    });
  }
}