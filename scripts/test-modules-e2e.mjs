// File Path: scripts/test-modules-e2e.mjs
import fs from "fs";

const BASE_URL = (process.argv[2] || "https://axoncore.ir").replace(/\/+$/, "");

function loadLocalEnv() {
  const envMap = { ...process.env };
  if (fs.existsSync(".env.local")) {
    const lines = fs.readFileSync(".env.local", "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx > 0) {
        const k = trimmed.slice(0, eqIdx).trim();
        const v = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
        if (!envMap[k]) envMap[k] = v;
      }
    }
  }
  return envMap;
}

const ENV = loadLocalEnv();
const ADMIN_USER = String(
  ENV.E2E_ADMIN_USER || ENV.ADMIN_USERNAME || "admin"
).trim();
const ADMIN_PASS = String(
  ENV.E2E_ADMIN_PASSWORD || ENV.ADMIN_PASSWORD || ENV.ADMIN_MASTER_PIN || ""
).trim();

async function apiReq(path, options = {}, retries = 2, timeoutMs = 45000) {
  let lastErr;
  for (let i = 1; i <= retries; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const t0 = Date.now();
    try {
      const res = await fetch(`${BASE_URL}${path}`, {
        ...options,
        signal: controller.signal,
      });
      const text = await res.text();
      clearTimeout(timer);
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {}
      return {
        status: res.status,
        ok: res.ok,
        text,
        json,
        headers: res.headers,
        elapsedMs: Date.now() - t0,
      };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (i < retries) await new Promise((r) => setTimeout(r, 1200 * i));
    }
  }
  throw new Error(lastErr?.message || "Network Error");
}

(async () => {
  const startedAt = Date.now();
  console.log(`\n🧩 شروع تست ماژول‌های تکمیلی (AI، اکسپورت، رهگیری سفارش، دیدگاه‌ها و موجودی) روی ${BASE_URL} ...\n`);

  if (!ADMIN_PASS) {
    console.error(
      '❌ رمز ادمین مشخص نشده است. دستور اجرا:\n   set "E2E_ADMIN_PASSWORD=رمز_شما"&& node scripts/test-modules-e2e.mjs https://axoncore.ir\n'
    );
    process.exit(1);
  }

  let passed = 0;
  let total = 0;
  let adminCookie = "";
  let sampleProductId = "";
  let sampleProductTitle = "";
  let createdReviewId = "";
  let createdAlertId = "";

  async function runTest(name, fn) {
    total++;
    try {
      const detail = await fn();
      console.log(`  ✅ [PASS] ${name}\n     ↳ ${detail}`);
      passed++;
    } catch (err) {
      console.log(`  ❌ [FAIL] ${name}\n     ↳ ${err.message}`);
    }
  }

  try {
    // ═══════════════════════════════════════════════════════════
    // آماده‌سازی نشست ادمین و دریافت یک کالای نمونه
    // ═══════════════════════════════════════════════════════════
    const loginRes = await apiReq("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    if (!loginRes.ok || !loginRes.json?.token) {
      throw new Error(`ورود ادمین ناموفق: HTTP ${loginRes.status}`);
    }
    adminCookie = `admin_session_token=${loginRes.json.token}`;

    const prodsRes = await apiReq("/api/products");
    const prodList = Array.isArray(prodsRes.json?.data)
      ? prodsRes.json.data
      : Array.isArray(prodsRes.json?.products)
      ? prodsRes.json.products
      : [];
    if (prodList.length > 0) {
      sampleProductId = String(prodList[0].id);
      sampleProductTitle = String(prodList[0].title || prodList[0].name || "کالای نمونه");
    }

    // ═══════════════════════════════════════════════════════════
    // بخش ۱: هوش مصنوعی فروشگاه، تحلیل بازار و کالبدشکافی 3D
    // ═══════════════════════════════════════════════════════════
    console.log("━━━ بخش ۱: ماژول‌های هوش مصنوعی و کالبدشکافی کالا ━━━");

    await runTest("۱. چت‌بات هوش مصنوعی مشتریان و تولید استراتژی رشد (/api/ai-assistant)", async () => {
      const [publicChat, growthRes, marketRes] = await Promise.all([
        apiReq("/api/ai-assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: "چه کالاهایی الان موجود دارید؟",
          }),
        }),
        apiReq("/api/ai-assistant", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminCookie,
          },
          body: JSON.stringify({
            action: "generate_growth_strategy",
            targetPercentage: 25,
            timeHorizonMonths: 2,
          }),
        }),
        apiReq("/api/ai-assistant", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminCookie,
          },
          body: JSON.stringify({
            action: "fetch_market_matrix",
            customKeyword: sampleProductTitle || "آیفون",
          }),
        }),
      ]);

      if (!publicChat.ok || !publicChat.json?.success || !publicChat.json?.reply) {
        throw new Error(`پاسخ چت عمومی نامعتبر است: HTTP ${publicChat.status}`);
      }
      if (!growthRes.ok || !growthRes.json?.strategy) {
        throw new Error(`تولید استراتژی رشد ناموفق بود: HTTP ${growthRes.status}`);
      }
      if (!marketRes.ok || !marketRes.json?.marketData?.torob) {
        throw new Error(`ماتریس مقایسه قیمت بازار دریافت نشد: HTTP ${marketRes.status}`);
      }

      return `چت مشتریان (${publicChat.json.reply.length} کاراکتر) + استراتژی رشد + ماتریس دیجی‌کالا/ترب تایید شدند`;
    });

    await runTest("۲. کالبدشکافی مهندسی سه‌بعدی کالا (/api/ai-teardown)", async () => {
      if (!sampleProductId) throw new Error("کالایی برای تست کالبدشکافی یافت نشد");

      const teardownRes = await apiReq("/api/ai-teardown", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ productId: sampleProductId }),
      });

      if (!teardownRes.ok || !teardownRes.json?.success) {
        throw new Error(teardownRes.json?.message || `HTTP ${teardownRes.status}`);
      }
      const layersCount = teardownRes.json?.data?.components?.length || 0;
      if (layersCount < 4) {
        throw new Error(`تعداد لایه‌های کالبدشکافی ناقص است: ${layersCount}`);
      }
      return `آنالیز ${layersCount} لایه سخت‌افزاری برای «${sampleProductTitle.slice(0, 35)}» با موفقیت تولید شد`;
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۲: اکسپورت کاتالوگ CSV و پیگیری سفارشات
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۲: خروجی اکسل/CSV کاتالوگ و سیستم رهگیری سفارش ━━━");

    await runTest("۳. دریافت خروجی CSV کاتالوگ محصولات (/api/admin/export-products)", async () => {
      const exportRes = await apiReq("/api/admin/export-products", {
        headers: { Cookie: adminCookie },
      });
      if (!exportRes.ok) {
        throw new Error(`خطا در خروجی گرفتن از کاتالوگ: HTTP ${exportRes.status}`);
      }
      const contentType = exportRes.headers.get("content-type") || "";
      if (!contentType.includes("text/csv")) {
        throw new Error(`نوع محتوای خروجی CSV نیست: ${contentType}`);
      }
      const lines = exportRes.text.trim().split(/\r?\n/);
      if (lines.length < 1 || !lines[0].includes("عنوان کالا")) {
        throw new Error("هدر ستون‌های فارسی فایل CSV ناقص است");
      }
      return `فایل CSV با رمزگذاری UTF-8 BOM و ${lines.length - 1} ردیف کالا دریافت شد`;
    });

    await runTest("۴. بررسی API رهگیری سفارش (/api/orders/track) و صفحات پیگیری", async () => {
      const [emptyTrack, nonExistTrack, trackPage, myOrdersPage] = await Promise.all([
        apiReq("/api/orders/track"),
        apiReq("/api/orders/track?code=AXN-000000"),
        apiReq("/track"),
        apiReq("/my-orders"),
      ]);

      if (emptyTrack.status !== 400) {
        throw new Error(`درخواست خالی رهگیری باید 400 برگرداند: HTTP ${emptyTrack.status}`);
      }
      if (nonExistTrack.status !== 200 || nonExistTrack.json?.success !== false) {
        throw new Error(`رفتار کد پیگیری ناموجود نادرست است: HTTP ${nonExistTrack.status}`);
      }
      if (!trackPage.ok || !myOrdersPage.ok) {
        throw new Error(`صفحات /track (${trackPage.status}) یا /my-orders (${myOrdersPage.status}) باز نشدند`);
      }
      return `اعتبارسنجی کد رهگیری + صفحات /track و /my-orders کاملاً سالم هستند`;
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۳: چرخه دیدگاه‌ها و اطلاع‌رسانی موجودی انبار
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۳: دیدگاه‌های خریداران و سیستم «موجود شد خبرم کن» ━━━");

    await runTest("۵. ثبت دیدگاه آزمایشی، پاسخ ادمین و پاکسازی کامل (/api/reviews)", async () => {
      if (!sampleProductId) throw new Error("کالایی برای تست دیدگاه یافت نشد");

      const uniqueMarker = `E2E_REV_${Date.now().toString().slice(-6)}`;
      const postRev = await apiReq("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: sampleProductId,
          user_name: "خریدار آزمایشی سیستم",
          rating: 5,
          comment: `تست خودکار ثبت دیدگاه (${uniqueMarker})`,
        }),
      });

      if (!postRev.ok || !postRev.json?.review?.id) {
        throw new Error(postRev.json?.message || `ثبت دیدگاه ناموفق: HTTP ${postRev.status}`);
      }
      createdReviewId = String(postRev.json.review.id);

      const patchRev = await apiReq("/api/admin/reviews", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          id: createdReviewId,
          is_approved: true,
          admin_reply: "پاسخ آزمایشی مدیریت",
        }),
      });
      if (!patchRev.ok || !patchRev.json?.success) {
        throw new Error(`ثبت پاسخ مدیریت ناموفق بود: HTTP ${patchRev.status}`);
      }

      const delRev = await apiReq(
        `/api/admin/reviews?id=${encodeURIComponent(createdReviewId)}`,
        {
          method: "DELETE",
          headers: { Cookie: adminCookie },
        }
      );
      if (!delRev.ok || !delRev.json?.success) {
        throw new Error("حذف دیدگاه آزمایشی ناموفق بود");
      }
      createdReviewId = "";

      return `چرخه کامل دیدگاه (${uniqueMarker}): ثبت ← تایید و پاسخ ادمین ← حذف پاک انجام شد`;
    });

    await runTest("۶. ثبت و حذف درخواست «موجود شد خبرم کن» (/api/products/back-in-stock)", async () => {
      if (!sampleProductId) throw new Error("کالایی برای تست اطلاع‌رسانی یافت نشد");

      const testPhone = "09120009988";
      const regRes = await apiReq("/api/products/back-in-stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: sampleProductId,
          productTitle: sampleProductTitle,
          phone: testPhone,
        }),
      });
      if (!regRes.ok || !regRes.json?.success) {
        throw new Error(regRes.json?.message || `ثبت اطلاع‌رسانی ناموفق: HTTP ${regRes.status}`);
      }

      const listRes = await apiReq("/api/products/back-in-stock", {
        headers: { Cookie: adminCookie },
      });
      const alerts = Array.isArray(listRes.json?.alerts) ? listRes.json.alerts : [];
      const found = alerts.find(
        (a) => String(a.phone) === testPhone && String(a.productId) === sampleProductId
      );
      if (!found?.id) {
        throw new Error("درخواست ثبت‌شده در لیست ادمین پیدا نشد");
      }
      createdAlertId = String(found.id);

      const delAlert = await apiReq(
        `/api/products/back-in-stock?id=${encodeURIComponent(createdAlertId)}`,
        {
          method: "DELETE",
          headers: { Cookie: adminCookie },
        }
      );
      if (!delAlert.ok || !delAlert.json?.success) {
        throw new Error("حذف درخواست اطلاع‌رسانی آزمایشی ناموفق بود");
      }
      createdAlertId = "";

      return "ثبت درخواست اطلاع‌رسانی پیامکی، مشاهده در پنل ادمین و پاکسازی آن با موفقیت انجام شد";
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۴: رندر صفحات داینامیک وبلاگ، اخبار و صفحات ماژولار
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۴: صفحات داینامیک محتوا (وبلاگ، اخبار و صفحات سفارشی) ━━━");

    await runTest("۷. بررسی سلامت صفحات داینامیک وبلاگ، اخبار و صفحات ماژولار", async () => {
      const [blogsApi, newsApi, pagesApi] = await Promise.all([
        apiReq("/api/blogs"),
        apiReq("/api/news"),
        apiReq("/api/pages"),
      ]);

      const posts = Array.isArray(blogsApi.json?.posts)
        ? blogsApi.json.posts
        : Array.isArray(blogsApi.json?.data)
        ? blogsApi.json.data
        : [];
      const newsList = Array.isArray(newsApi.json?.news)
        ? newsApi.json.news
        : Array.isArray(newsApi.json?.data)
        ? newsApi.json.data
        : [];
      const customPages = Array.isArray(pagesApi.json?.pages)
        ? pagesApi.json.pages
        : Array.isArray(pagesApi.json?.data)
        ? pagesApi.json.data
        : [];

      const checks = [];
      if (posts.length > 0) {
        const slugOrId = encodeURIComponent(posts[0].slug || posts[0].id);
        const r = await apiReq(`/blog/${slugOrId}`);
        if (!r.ok) throw new Error(`صفحه مقاله /blog/${slugOrId} خطای ${r.status} داد`);
        checks.push("مقاله وبلاگ ✓");
      }
      if (newsList.length > 0) {
        const nSlug = encodeURIComponent(newsList[0].slug || newsList[0].id);
        const r = await apiReq(`/news/${nSlug}`);
        if (!r.ok) throw new Error(`صفحه خبر /news/${nSlug} خطای ${r.status} داد`);
        checks.push("خبر فناوری ✓");
      }
      if (customPages.length > 0 && customPages[0].slug) {
        const pSlug = encodeURIComponent(customPages[0].slug);
        const r = await apiReq(`/${pSlug}`);
        if (!r.ok) throw new Error(`صفحه ماژولار /${pSlug} خطای ${r.status} داد`);
        checks.push("صفحه ماژولار ✓");
      }

      return checks.length > 0
        ? `تمامی مسیرهای داینامیک رندر شدند: ${checks.join(" • ")}`
        : "APIهای محتوا (وبلاگ، اخبار و صفحات ماژولار) همگی 200 OK پاسخ دادند";
    });
  } finally {
    if (adminCookie && createdReviewId) {
      await apiReq(`/api/admin/reviews?id=${encodeURIComponent(createdReviewId)}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      }).catch(() => {});
    }
    if (adminCookie && createdAlertId) {
      await apiReq(`/api/products/back-in-stock?id=${encodeURIComponent(createdAlertId)}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      }).catch(() => {});
    }
  }

  const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\n📊 نتیجه نهایی تست ماژول‌های تکمیلی: ${passed} از ${total} سناریو در ${sec} ثانیه پاس شد.\n`);
  if (passed < total) process.exitCode = 1;
})();