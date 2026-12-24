// File Path: app/api/admin/upload-image/route.ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { verifyAdminSession } from "@/lib/authSecurityHelper";
import { validateUploadedMediaFile } from "@/lib/uploadSecurity";

export const dynamic = "force-dynamic";

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"];
const ALLOWED_EXTS = ["jpg", "jpeg", "png", "webp", "gif"];
const BUCKET = "product-images";

function resolveAllowedOrigin(rawOrigin: string | null): string {
  const o = String(rawOrigin || "").trim();
  if (/^https:\/\/(www\.)?axoncore\.ir$/i.test(o)) return o;
  if (/^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}$/i.test(o)) return o;
  return "https://axoncore.ir";
}

export async function OPTIONS(req: NextRequest) {
  const origin = resolveAllowedOrigin(req.headers.get("origin"));
  return NextResponse.json(
    {},
    {
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    }
  );
}

export async function POST(req: NextRequest) {
  try {
    const session = await verifyAdminSession(req);
    if (!session) {
      return NextResponse.json({ success: false, message: "دسترسی غیرمجاز." }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawProductId = String(formData.get("product_id") || "").trim();
    const safeProductId = /^[a-zA-Z0-9_-]{1,64}$/.test(rawProductId) ? rawProductId : "";

    if (!file) {
      return NextResponse.json({ success: false, message: "فایلی ارسال نشده." }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(String(file.type || "").toLowerCase())) {
      return NextResponse.json(
        { success: false, message: "فقط تصاویر JPG، PNG، WebP و GIF مجاز هستند." },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { success: false, message: "حجم فایل نباید بیشتر از ۵ مگابایت باشد." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const rawBuffer = Buffer.from(arrayBuffer);

    const check = validateUploadedMediaFile({
      filename: file.name,
      mime: String(file.type || "").toLowerCase(),
      buffer: rawBuffer,
      allowedExts: ALLOWED_EXTS,
      allowCleanSvg: false,
    });

    if (!check.ok || !check.sanitizedBuffer || !check.normalizedExt || !check.normalizedMime) {
      return NextResponse.json(
        { success: false, message: check.message || "تصویر نامعتبر یا جعلی است." },
        { status: 400 }
      );
    }

    const ext = "." + check.normalizedExt;
    const safeName = safeProductId
      ? safeProductId + "/" + Date.now() + ext
      : "misc/" + Date.now() + "-" + Math.random().toString(36).slice(2) + ext;

    const { error: uploadErr } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(safeName, check.sanitizedBuffer, {
        contentType: check.normalizedMime,
        upsert: true,
      });

    if (uploadErr) {
      console.error("[upload-image] storage error:", uploadErr.message);
      return NextResponse.json(
        { success: false, message: "خطا در آپلود: " + uploadErr.message },
        { status: 500 }
      );
    }

    const { data: urlData } = supabaseAdmin.storage
      .from(BUCKET)
      .getPublicUrl(safeName);

    const publicUrl = urlData?.publicUrl || "";

    if (safeProductId && /^[0-9a-f-]{36}$/i.test(safeProductId)) {
      const { data: existing } = await supabaseAdmin
        .from("products")
        .select("description")
        .eq("id", safeProductId)
        .maybeSingle();

      await supabaseAdmin
        .from("products")
        .update({
          image_url: publicUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", safeProductId);

      if (existing) {
        const oldDesc = String(existing.description || "");
        const metaMatch = oldDesc.match(/<!--MEDIA_METADATA:([\s\S]*?)-->/);
        let meta: Record<string, any> = {};
        if (metaMatch?.[1]) {
          try {
            meta = JSON.parse(metaMatch[1]);
          } catch {}
        }
        const cleanDesc = oldDesc.replace(/<!--MEDIA_METADATA:[\s\S]*?-->/g, "").trim();
        const existingImages: string[] = Array.isArray(meta.images)
          ? meta.images.filter((u: string) => !u.startsWith("data:"))
          : [];
        if (!existingImages.includes(publicUrl)) existingImages.unshift(publicUrl);
        meta.images = existingImages;
        const newDesc = cleanDesc + "\n\n<!--MEDIA_METADATA:" + JSON.stringify(meta) + "-->";
        await supabaseAdmin
          .from("products")
          .update({ description: newDesc })
          .eq("id", safeProductId);
      }
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      message: "تصویر با موفقیت آپلود شد.",
    });
  } catch (err: any) {
    console.error("[upload-image] catch:", err?.message);
    return NextResponse.json(
      { success: false, message: err?.message || "خطای سرور داخلی" },
      { status: 500 }
    );
  }
}
