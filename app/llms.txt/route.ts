// File Path: app/llms.txt/route.ts
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";
import { unpackProductRow } from "@/lib/productUnpacker";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [siteRow, prodsRes, catsRes, postsRes, newsRes] = await Promise.all([
      getMasterSiteInfoRow().catch(() => null),
      supabaseAdmin
        .from("products")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30),
      supabaseAdmin.from("categories").select("name, title, description").limit(30),
      supabaseAdmin
        .from("posts")
        .select("id, title, slug, excerpt, is_published")
        .order("created_at", { ascending: false })
        .limit(15),
      supabaseAdmin
        .from("tech_news")
        .select("id, title, slug, summary, is_published")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    const sys = normalizeSystemSettings(
      siteRow?.homepage_layout_config || {},
      siteRow
    );
    const baseUrl = (sys.canonicalBaseUrl || "https://axoncore.ir").replace(
      /\/+$/,
      ""
    );
    const siteName = sys.site_name || "آکسون کور | Axon Core";
    const summary =
      sys.meta_description ||
      sys.description ||
      sys.tagline ||
      "فروشگاه تخصصی محصولات تکنولوژی، سخت‌افزار و کالای دیجیتال با تضمین اصالت و ارسال سریع سراسری.";

    const products = (prodsRes.data || []).map((r: any) => unpackProductRow(r));
    const categoryNames = new Set<string>();
    (catsRes.data || []).forEach((c: any) => {
      const n = String(c.name || c.title || "").trim();
      if (n) categoryNames.add(n);
    });
    products.forEach((p: any) => {
      const n = String(p.category || "").trim();
      if (n) categoryNames.add(n);
    });

    const lines: string[] = [
      `# ${siteName}`,
      "",
      `> ${summary}`,
      "",
      "## اطلاعات اصلی فروشگاه",
      `- وب‌سایت رسمی: ${baseUrl}`,
      `- کاتالوگ محصولات: ${baseUrl}/products`,
      `- مجله تخصصی و راهنمای خرید: ${baseUrl}/blog`,
      `- رادار اخبار تکنولوژی: ${baseUrl}/news`,
      `- پیگیری سفارش: ${baseUrl}/track-order`,
      ...(sys.phone ? [`- تلفن پشتیبانی: ${sys.phone}`] : []),
      ...(sys.email ? [`- ایمیل رسمی: ${sys.email}`] : []),
      ...(sys.address ? [`- نشانی: ${sys.address}`] : []),
      "",
    ];

    if (categoryNames.size > 0) {
      lines.push("## دسته‌بندی‌های محصولات");
      Array.from(categoryNames).forEach((cat) => {
        lines.push(
          `- [${cat}](${baseUrl}/products?category=${encodeURIComponent(cat)})`
        );
      });
      lines.push("");
    }

    if (products.length > 0) {
      lines.push("## محصولات شاخص");
      products.forEach((p: any) => {
        const title = String(p.title || p.name || "محصول").trim();
        const price = Number(p.discount_price || p.price || 0);
        const inStock = p.is_available !== false && Number(p.stock ?? 0) > 0;
        const statusText = inStock
          ? price > 0
            ? `موجود — ${price.toLocaleString("fa-IR")} تومان`
            : "موجود"
          : "ناموجود";
        lines.push(
          `- [${title}](${baseUrl}/products/${p.id}): ${statusText}${
            p.category ? ` | دسته: ${p.category}` : ""
          }`
        );
      });
      lines.push("");
    }

    const publishedPosts = (postsRes.data || []).filter(
      (p: any) => p.is_published !== false
    );
    if (publishedPosts.length > 0) {
      lines.push("## مقالات تخصصی و راهنمای خرید");
      publishedPosts.forEach((post: any) => {
        const slugOrId = encodeURIComponent(post.slug || post.id);
        const desc = String(post.excerpt || "").replace(/\s+/g, " ").trim().slice(0, 140);
        lines.push(
          `- [${post.title}](${baseUrl}/blog/${slugOrId})${desc ? `: ${desc}` : ""}`
        );
      });
      lines.push("");
    }

    const publishedNews = (newsRes.data || []).filter(
      (n: any) => n.is_published !== false
    );
    if (publishedNews.length > 0) {
      lines.push("## آخرین اخبار فناوری");
      publishedNews.forEach((item: any) => {
        const slugOrId = encodeURIComponent(item.slug || item.id);
        lines.push(`- [${item.title}](${baseUrl}/news/${slugOrId})`);
      });
      lines.push("");
    }

    lines.push(
      "## Optional",
      `- [درباره ما](${baseUrl}/about): معرفی فروشگاه و خدمات`,
      `- [تماس و پشتیبانی](${baseUrl}/contact): راه‌های ارتباطی و ثبت تیکت`,
      `- [سیاست حفظ حریم خصوصی](${baseUrl}/privacy): حفاظت از داده‌های کاربران`,
      `- [قوانین استفاده از سایت](${baseUrl}/terms): شرایط خرید و استفاده`,
      `- [سیاست بازگشت وجه و مرجوعی](${baseUrl}/refund-policy): مهلت ۷ روزه و استرداد وجه`,
      `- [سیاست کوکی‌ها](${baseUrl}/cookie-policy): تنظیمات کوکی‌های ضروری و تحلیلی`,
      `- [نقشه سایت XML](${baseUrl}/sitemap.xml): فهرست کامل آدرس‌های ایندکس‌شده`,
      ""
    );

    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err: any) {
    return new NextResponse(`# Axon Core\n\n> فروشگاه تخصصی تکنولوژی\n`, {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
