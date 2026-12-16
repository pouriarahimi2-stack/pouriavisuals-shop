// File Path: app/api/admin/ai-assistant/route.ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { requireAdmin } from "@/lib/authSecurityHelper";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// مدل‌های Gemini به ترتیب اولویت
const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-1.5-flash-latest",
  "gemini-pro",
];

async function callGemini(
  apiKey: string,
  prompt: string,
  system: string,
  maxOutputTokens = 1024,
  temperature = 0.7
): Promise<string | null> {
  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          model +
          ":generateContent?key=" +
          apiKey,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: system }] },
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature, maxOutputTokens },
          }),
        }
      );
      const data = await res.json();
      if (res.ok && data?.candidates?.[0]?.content?.parts?.[0]?.text) {
        return data.candidates[0].content.parts[0].text;
      }
    } catch {}
  }
  return null;
}

function extractJsonObject(rawText: string): Record<string, any> | null {
  const cleaned = rawText
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) return auth.res;

    const body = await req.json();
    const action = String(body.action || "").trim();

    let apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey) {
      const { data } = await supabaseAdmin
        .from("site_info")
        .select("gemini_api_key")
        .limit(1)
        .maybeSingle();
      apiKey = data?.gemini_api_key || "";
    }

    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          message:
            "کلید Gemini API تنظیم نشده است. ابتدا از بخش «مرکز هوش مصنوعی» کلید را ثبت کنید.",
        },
        { status: 400 }
      );
    }

    // اکشن اختصاصی تولید خودکار مشخصات فنی، توضیحات و متاتگ‌های سئو محصول
    if (action === "generate_product_seo") {
      const title = String(body.title || "").trim();
      const category = String(body.category || "کالای دیجیتال").trim();
      const brand = String(body.brand || "").trim();

      if (!title) {
        return NextResponse.json(
          {
            success: false,
            message: "ابتدا نام یا عنوان محصول را وارد کنید تا هوش مصنوعی مشخصات را تولید کند.",
          },
          { status: 400 }
        );
      }

      const seoSystem = `شما کارشناس ارشد سئو و متخصص سخت‌افزار فروشگاه اینترنتی «آکسون کور (AXON CORE)» در ایران هستید.
وظیفه شما تولید محتوای تخصصی، دقیق و سئوشده برای صفحه محصول است.
خروجی باید منحصراً یک آبجکت معتبر JSON (بدون هیچ متن اضافه یا توضیح بیرون از JSON) با کلیدهای زیر باشد:
{
  "description": "توضیحات کامل و تخصصی محصول در ۳ تا ۴ پاراگراف روان فارسی شامل معرفی، ویژگی‌های کلیدی، کیفیت ساخت و کاربردها",
  "short_description": "خلاصه جذاب ۱ تا ۲ جمله‌ای (حدود ۱۲۰ تا ۱۵۵ کاراکتر) برای بالای صفحه محصول",
  "meta_title": "عنوان سئوشده گوگل بین ۵۰ تا ۶۵ کاراکتر شامل نام کالا، برند و عبارت خرید و قیمت در آکسون کور",
  "meta_description": "توضیحات متای گوگل بین ۱۳۵ تا ۱۶۰ کاراکتر شامل مزیت اصلی، تضمین اصالت و ارسال سریع",
  "warranty": "پیشنهاد متن استاندارد گارانتی متناسب با این کالا",
  "specs": {
    "کلید مشخصه فنی ۱": "مقدار دقیق فارسی",
    "کلید مشخصه فنی ۲": "مقدار دقیق فارسی"
  }
}
در آبجکت specs حداقل ۶ و حداکثر ۱۰ مشخصه فنی واقعی و کاربردی متناسب با نوع کالا بنویسید.`;

      const seoPrompt = `اطلاعات محصول برای تولید محتوا و سئو:
- عنوان محصول: ${title}
- دسته‌بندی: ${category}
- برند: ${brand || "نامشخص / استخراج از عنوان"}`;

      const rawReply = await callGemini(apiKey, seoPrompt, seoSystem, 2048, 0.45);
      if (!rawReply) {
        return NextResponse.json(
          {
            success: false,
            message: "خطا در ارتباط با Gemini API. اتصال اینترنت سرور یا اعتبار کلید را بررسی کنید.",
          },
          { status: 500 }
        );
      }

      const parsed = extractJsonObject(rawReply);
      if (!parsed || typeof parsed !== "object") {
        return NextResponse.json(
          {
            success: false,
            message: "خروجی هوش مصنوعی قابل پردازش نبود؛ لطفاً دوباره تلاش کنید.",
          },
          { status: 500 }
        );
      }

      const cleanSpecs: Record<string, string> = {};
      if (parsed.specs && typeof parsed.specs === "object" && !Array.isArray(parsed.specs)) {
        for (const [k, v] of Object.entries(parsed.specs)) {
          const cleanK = String(k || "").trim();
          const cleanV = String(v ?? "").trim();
          if (cleanK && cleanV) {
            cleanSpecs[cleanK] = cleanV;
          }
        }
      }

      return NextResponse.json({
        success: true,
        data: {
          description: String(parsed.description || "").trim(),
          short_description: String(parsed.short_description || "").trim().slice(0, 220),
          meta_title: String(parsed.meta_title || title).trim().slice(0, 90),
          meta_description: String(parsed.meta_description || "").trim().slice(0, 200),
          warranty: String(parsed.warranty || "").trim(),
          specs: cleanSpecs,
        },
      });
    }

    if (body.action === "generate_category_keywords") {
      const categoryName = String(body.category || "").trim();
      const productHint = String(body.title || "").trim();
      if (!categoryName) {
        return NextResponse.json(
          { success: false, message: "لطفاً ابتدا نام دسته‌بندی را وارد کنید." },
          { status: 400 }
        );
      }

      const catSystem = `شما استراتژیست ارشد سئو فروشگاه اینترنتی در بازار ایران هستید. فقط و فقط یک آبجکت JSON معتبر بدون توضیح اضافه برگردانید با ساختار دقیق زیر:
{
  "primary_keywords": ["۶ تا ۸ کلمه کلیدی اصلی و پرجستجوی فارسی/انگلیسی با قصد خرید برای این دسته‌بندی"],
  "long_tail_keywords": ["۵ تا ۷ عبارت جستجوی طولانی (Long-Tail) که کاربران ایرانی در گوگل سرچ می‌کنند"],
  "title_template": "الگوی استاندارد نوشتن عنوان سئوشده محصولات این دسته‌بندی (مثال: خرید [برند] [مدل] + ویژگی کلیدی)",
  "meta_description_template": "نمونه متا دسکریپشن استاندارد حداکثر ۱۵۵ کاراکتر برای محصولات این دسته‌بندی",
  "faq_ideas": ["۳ سوال پرتکرار خریداران در این دسته‌بندی"]
}`;

      const catPrompt = `تحقیق کلمات کلیدی و ساختار سئو برای دسته‌بندی فروشگاهی زیر:
- نام دسته‌بندی: ${categoryName}
${productHint ? "- نمونه نام کالا در این دسته: " + productHint : ""}`;

      const rawReply = await callGemini(apiKey, catPrompt, catSystem, 1536, 0.45);
      if (!rawReply) {
        return NextResponse.json(
          { success: false, message: "خطا در ارتباط با Gemini API. کلید API را بررسی کنید." },
          { status: 500 }
        );
      }

      const parsed = extractJsonObject(rawReply);
      if (!parsed || typeof parsed !== "object") {
        return NextResponse.json(
          { success: false, message: "خروجی هوش مصنوعی قابل پردازش نبود؛ مجدداً تلاش کنید." },
          { status: 500 }
        );
      }

      const toStrArr = (v: any) =>
        Array.isArray(v)
          ? v.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 10)
          : [];

      return NextResponse.json({
        success: true,
        data: {
          category: categoryName,
          primary_keywords: toStrArr(parsed.primary_keywords),
          long_tail_keywords: toStrArr(parsed.long_tail_keywords),
          title_template: String(parsed.title_template || "").trim(),
          meta_description_template: String(parsed.meta_description_template || "").trim(),
          faq_ideas: toStrArr(parsed.faq_ideas),
        },
      });
    }

    const prompt = String(body.prompt || body.message || "").trim();
    if (!prompt) {
      return NextResponse.json({ success: false, message: "پرامپت خالی است." }, { status: 400 });
    }

    const system =
      "شما دستیار هوشمند فروشگاه آنلاین آکسون کور هستید — فروشگاه تخصصی محصولات تکنولوژی در ایران. پاسخ‌ها به فارسی روان، کاربردی و متناسب با بازار ایران. حداکثر ۵۰۰ کلمه.";
    const reply = await callGemini(apiKey, prompt, system, 1024, 0.7);

    if (!reply) {
      return NextResponse.json(
        { success: false, message: "خطا در ارتباط با Gemini API. کلید را بررسی کنید." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, reply });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}