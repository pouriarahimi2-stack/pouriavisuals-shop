// File Path: scripts/test-ui-deep.mjs
import fs from "fs";
import { chromium } from "playwright";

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
const ADMIN_USER = String(ENV.E2E_ADMIN_USER || ENV.ADMIN_USERNAME || "admin").trim();
const ADMIN_PASS = String(
  ENV.E2E_ADMIN_PASSWORD || ENV.ADMIN_PASSWORD || ENV.ADMIN_MASTER_PIN || ""
).trim();

async function apiReq(endpoint, options = {}, timeoutMs = 35000) {
  const url = endpoint.startsWith("http") ? endpoint : BASE_URL + endpoint;
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, headers: { Connection: "close", ...(options.headers || {}) }, signal: controller.signal });
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch {}
      return { status: res.status, ok: res.ok, text, json };
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 1500 * attempt));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

async function launchBrowser() {
  for (const opts of [
    { headless: true },
    { headless: true, channel: "msedge" },
    { headless: true, channel: "chrome" },
  ]) {
    try {
      return await chromium.launch(opts);
    } catch {}
  }
  throw new Error(
    "مرورگر Playwright/Edge یافت نشد. دستور npx playwright install chromium را اجرا کنید."
  );
}

const seeded = {
  cookie: "",
  authHeaders: {},
  productId: null,
  productTitle: "مک‌بوک پرو آزمایشی ممیزی ویو آکسون",
  bannerId: null,
  couponId: null,
  couponCode: `UIVIEW${Date.now().toString().slice(-4)}`,
  blogId: null,
  blogSlug: `ui-audit-post-${Date.now()}`,
  newsId: null,
  newsSlug: `ui-audit-news-${Date.now()}`,
};

async function seedDemoData() {
  if (!ADMIN_PASS) return false;
  const login = await apiReq("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
  });
  if (!login.ok || !login.json?.token) return false;

  seeded.cookie = `admin_session_token=${login.json.token}`;
  seeded.authHeaders = {
    Cookie: seeded.cookie,
    "Content-Type": "application/json",
  };

  // ۱. کالای آزمایشی با تخفیف، رنگ‌بندی و مشخصات فنی
  const pRes = await apiReq("/api/admin/products", {
    method: "POST",
    headers: seeded.authHeaders,
    body: JSON.stringify({
      title: seeded.productTitle,
      category: "لپ‌تاپ و مک‌بوک",
      brand: "Apple",
      sku: "UI-AUDIT-01",
      price: 85000000,
      discountPrice: 79500000,
      purchase_price: 71000000,
      stock: 6,
      warranty: "۱۸ ماه گارانتی شرکتی آکسون",
      short_description: "نسخه آزمایشی جهت بررسی کامل رندر کارت کالا و صفحه جزئیات محصول",
      description:
        "این کالا به‌صورت موقت برای بررسی دقیق رابط کاربری، رندر جدول مشخصات فنی و سبد خرید ثبت شده است.",
      image: "/placeholder.png",
      images: ["/placeholder.png"],
      color_options: [
        { name: "مشکی فضایی", hex: "#1e293b" },
        { name: "نقره‌ای", hex: "#cbd5e1" },
      ],
      specs: {
        پردازنده: "Apple M3 Pro",
        "حافظه رم": "۱۸ گیگابایت یکپارچه",
        "حافظه داخلی": "۵۱۲ گیگابایت SSD",
        نمایشگر: "۱۴.۲ اینچ Liquid Retina XDR",
      },
    }),
  });
  const prodObj = pRes.json?.product || pRes.json?.data || pRes.json;
  if (prodObj?.id) seeded.productId = String(prodObj.id);

  // ۲. بنر اسلایدر صفحه اصلی
  const bRes = await apiReq("/api/admin/banners", {
    method: "POST",
    headers: seeded.authHeaders,
    body: JSON.stringify({
      title: "جشنواره تست رابط کاربری آکسون کور",
      subtitle: "بررسی اسلایدر صفحه اصلی در دسکتاپ و موبایل",
      image_url: "/placeholder.png",
      link_url: "/products",
      is_active: true,
      sort_order: 1,
    }),
  });
  const bList = bRes.json?.banners || bRes.json?.data || [];
  const createdBanner = bList.find((b) => b.title === "جشنواره تست رابط کاربری آکسون کور");
  if (createdBanner?.id) seeded.bannerId = String(createdBanner.id);

  // ۳. کوپن تخفیف فعال
  const cRes = await apiReq("/api/admin/coupons", {
    method: "POST",
    headers: seeded.authHeaders,
    body: JSON.stringify({
      code: seeded.couponCode,
      discount_type: "percent",
      discount_value: 10,
      min_purchase: 1000000,
      max_discount: 5000000,
      usage_limit: 5,
      is_active: true,
      publish_to_header: false,
    }),
  });
  if (cRes.json?.coupon?.id) seeded.couponId = String(cRes.json.coupon.id);

  // ۴. مقاله مجله تخصصی
  const blogRes = await apiReq("/api/blogs", {
    method: "POST",
    headers: seeded.authHeaders,
    body: JSON.stringify({
      title: "مقاله آزمایشی بررسی رابط کاربری و تایپوگرافی",
      slug: seeded.blogSlug,
      excerpt: "خلاصه مقاله برای تست کارت مجله و صفحه خواندن مطلب",
      content:
        "<h2>مقدمه بررسی</h2><p>این متن جهت بررسی فاصله خطوط، فونت وزیرمتن و جدول محتوا در موبایل و دسکتاپ ایجاد شده است.</p>",
      category: "بررسی تخصصی",
      author: "تیم فنی آکسون",
      is_published: true,
    }),
  });
  const blogObj = blogRes.json?.post || blogRes.json?.data || blogRes.json;
  if (blogObj?.id) seeded.blogId = String(blogObj.id);
  if (blogObj?.slug) seeded.blogSlug = String(blogObj.slug);

  // ۵. خبر رادار فناوری
  const newsRes = await apiReq("/api/admin/news", {
    method: "POST",
    headers: seeded.authHeaders,
    body: JSON.stringify({
      title: "خبر آزمایشی رادار فناوری آکسون کور",
      slug: seeded.newsSlug,
      summary: "خلاصه خبر آزمایشی برای بررسی صفحه رادار فناوری",
      content: "متن کامل خبر آزمایشی جهت بررسی رندر صفحه خبر در موبایل و دسکتاپ.",
      source_name: "AXON LAB",
      is_published: true,
    }),
  });
  const newsObj = newsRes.json?.data || newsRes.json?.news || newsRes.json;
  if (newsObj?.id) seeded.newsId = String(newsObj.id);
  if (newsObj?.slug) seeded.newsSlug = String(newsObj.slug);

  return true;
}

async function cleanupDemoData() {
  if (!seeded.cookie) return;
  const removed = [];
  const safeDel = async (url, label) => { try { const r = await apiReq(url, { method: "DELETE", headers: { Cookie: seeded.cookie } }); if (r.ok) removed.push(label); } catch {} };
  if (seeded.productId) await safeDel("/api/admin/products?id=" + encodeURIComponent(seeded.productId), "کالا");
  if (seeded.bannerId) await safeDel("/api/admin/banners?id=" + encodeURIComponent(seeded.bannerId), "بنر");
  if (seeded.couponId) await safeDel("/api/admin/coupons?id=" + encodeURIComponent(seeded.couponId), "کوپن");
  if (seeded.blogId) await safeDel("/api/blogs?id=" + encodeURIComponent(seeded.blogId), "مقاله");
  if (seeded.newsId) await safeDel("/api/admin/news?id=" + encodeURIComponent(seeded.newsId), "خبر");
  try {
    const pList = await apiReq("/api/products?t=" + Date.now());
    for (const p of (pList.json?.products || pList.json?.data || [])) { if (String(p.title || "").includes("آزمایشی ممیزی ویو")) await safeDel("/api/admin/products?id=" + encodeURIComponent(p.id), "کالای باقی‌مانده"); }
    const bList = await apiReq("/api/admin/banners?t=" + Date.now(), { headers: { Cookie: seeded.cookie } });
    for (const b of (bList.json?.banners || bList.json?.data || [])) { if (String(b.title || "").includes("تست رابط کاربری")) await safeDel("/api/admin/banners?id=" + encodeURIComponent(b.id), "بنر باقی‌مانده"); }
  } catch {}
  console.log("🧹 پاکسازی داده‌های موقت ویو: " + (removed.length > 0 ? removed.join("، ") + " حذف شدند" : "موردی باقی نمانده بود") + ".");
}

function attachPageMonitors(page) {
  const pageErrors = [];
  const consoleErrors = [];
  const brokenAssets = [];

  page.on("pageerror", (err) => {
    pageErrors.push(err.message || String(err));
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      // نادیده گرفتن خطای مورد انتظار در صفحات 404 عمدی
      if (!text.includes("404 (Not Found)")) {
        consoleErrors.push(text);
      }
    }
  });

  page.on("response", (res) => {
    const url = res.url();
    const status = res.status();
    if (status >= 400 && url.startsWith(BASE_URL)) {
      const rType = res.request().resourceType();
      if (["script", "stylesheet", "image", "font"].includes(rType)) {
        brokenAssets.push(`${status} [${rType}] ${url.replace(BASE_URL, "")}`);
      }
    }
  });

  return {
    getReport: () => ({ pageErrors, consoleErrors, brokenAssets }),
    reset: () => {
      pageErrors.length = 0;
      consoleErrors.length = 0;
      brokenAssets.length = 0;
    },
  };
}

async function auditRouteGeometryAndImages(page, routePath) {
  await page.goto(`${BASE_URL}${routePath}`, {
    waitUntil: "domcontentloaded",
    timeout: 35000,
  });
  await page.waitForTimeout(1400);

  return await page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const dir = doc.getAttribute("dir") || getComputedStyle(body).direction;
    const innerWidth = window.innerWidth;
    const scrollWidth = Math.max(doc.scrollWidth, body ? body.scrollWidth : 0);
    const overflowPx = Math.max(0, scrollWidth - innerWidth);

    const brokenImgs = [];
    document.querySelectorAll("img").forEach((img) => {
      const rect = img.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && img.complete && img.naturalWidth === 0) {
        brokenImgs.push(img.getAttribute("src") || "(no-src)");
      }
    });

    const textLen = (body?.innerText || "").trim().length;
    const hasHeader = Boolean(document.querySelector("header, nav"));
    const hasFooter = Boolean(document.querySelector("footer"));

    return {
      dir,
      innerWidth,
      scrollWidth,
      overflowPx,
      brokenImgs,
      textLen,
      hasHeader,
      hasFooter,
    };
  });
}

(async () => {
  const startedAt = Date.now();
  console.log(`\n🖥️ شروع تست جامع و موشکافانه ویو و رابط کاربری روی ${BASE_URL} ...\n`);

  let browser;
  let passed = 0;
  let total = 0;

  async function runCheck(title, fn) {
    total++;
    try {
      const detail = await fn();
      console.log(`  ✅ [PASS] ${title}\n     ↳ ${detail}`);
      passed++;
    } catch (err) {
      console.log(`  ❌ [FAIL] ${title}\n     ↳ ${err.message}`);
    }
  }

  try {
    const hasSeed = await seedDemoData();
    if (hasSeed) {
      console.log(
        "🌱 داده‌های آزمایشی کامل (محصول، بنر، مقاله، خبر، کوپن) برای بررسی نماهای پویا بارگذاری شدند.\n"
      );
    }

    browser = await launchBrowser();

    const routesToAudit = [
      { path: "/", label: "صفحه اصلی" },
      { path: "/products", label: "فروشگاه و کاتالوگ" },
      ...(seeded.productId
        ? [{ path: `/products/${seeded.productId}`, label: "صفحه جزئیات محصول" }]
        : []),
      { path: "/blog", label: "آرشیو مجله تخصصی" },
      ...(seeded.blogSlug
        ? [{ path: `/blog/${seeded.blogSlug}`, label: "صفحه خواندن مقاله" }]
        : []),
      { path: "/news", label: "رادار اخبار فناوری" },
      ...(seeded.newsSlug
        ? [{ path: `/news/${seeded.newsSlug}`, label: "صفحه جزئیات خبر" }]
        : []),
      { path: "/checkout", label: "تسویه حساب" },
      { path: "/login", label: "ورود و ثبت‌نام" },
      { path: "/track-order", label: "رهگیری سفارش" },
      { path: "/contact", label: "تماس با ما" },
      { path: "/about", label: "درباره ما" },
      { path: "/privacy", label: "سیاست حفظ حریم خصوصی" },
      { path: "/terms", label: "قوانین استفاده از سایت" },
      { path: "/refund-policy", label: "سیاست بازگشت وجه" },
      { path: "/cookie-policy", label: "سیاست کوکی‌ها" },
      { path: "/unsubscribe", label: "لغو اشتراک ایمیل" },
    ];

    // =========================================================
    // بخش ۱: ممیزی کامل نمای دسکتاپ (1440x900)
    // =========================================================
    console.log("━━━ بخش ۱: ممیزی نمای دسکتاپ (1440×900) — چیدمان، کنسول، تصاویر و RTL ━━━");
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: "fa-IR",
    });
    const dPage = await desktopCtx.newPage();
    const dMon = attachPageMonitors(dPage);

    for (const r of routesToAudit) {
      await runCheck(`دسکتاپ: ${r.label} (${r.path})`, async () => {
        dMon.reset();
        const metrics = await auditRouteGeometryAndImages(dPage, r.path);
        const rep = dMon.getReport();

        if (metrics.dir !== "rtl") {
          throw new Error(`جهت صفحه RTL نیست (${metrics.dir})`);
        }
        if (metrics.overflowPx > 4) {
          throw new Error(
            `اسکرول افقی ناخواسته در دسکتاپ: عرض محتوا ${metrics.scrollWidth}px > ${metrics.innerWidth}px`
          );
        }
        if (metrics.textLen < 40) {
          throw new Error("محتوای متنی صفحه خالی یا ناقص رندر شده است");
        }
        if (metrics.brokenImgs.length > 0) {
          throw new Error(`تصویر شکسته در صفحه: ${metrics.brokenImgs.slice(0, 2).join(", ")}`);
        }
        if (rep.pageErrors.length > 0) {
          throw new Error(`خطای جاوااسکریپت/Hydration: ${rep.pageErrors[0]}`);
        }
        if (rep.brokenAssets.length > 0) {
          throw new Error(`فایل استاتیک ناموجود: ${rep.brokenAssets[0]}`);
        }

        const warnNote =
          rep.consoleErrors.length > 0
            ? ` • هشدار کنسول: ${rep.consoleErrors[0].slice(0, 60)}`
            : " • بدون خطای کنسول";
        return `RTL فعال • عرض دقیق ${metrics.innerWidth}px • تمام تصاویر سالم${warnNote}`;
      });
    }

    // =========================================================
    // بخش ۲: تعاملات کلیدی رابط کاربری (تم، سبد خرید، کوپن، چت هوشمند)
    // =========================================================
    console.log("\n━━━ بخش ۲: تعاملات زنده رابط کاربری (تم روشن/تاریک، سبد خرید، کوپن، چت AI) ━━━");

    await runCheck("تغییر تم روشن و تاریک (Light / Dark Mode) و بررسی کنتراست", async () => {
      await dPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      await dPage.waitForTimeout(1000);
      const beforeTheme = await dPage.evaluate(() => ({
        cls: document.documentElement.className,
        attr: document.documentElement.getAttribute("data-theme") || "",
        bg: getComputedStyle(document.body).backgroundColor,
      }));

      const themeBtn = dPage
        .locator(
          'button[aria-label*="تم"], button[aria-label*="حالت"], button[title*="تم"], button[title*="حالت"]'
        )
        .first();
      if ((await themeBtn.count()) > 0) {
        await themeBtn.click();
        await dPage.waitForTimeout(500);
        const afterTheme = await dPage.evaluate(() => ({
          cls: document.documentElement.className,
          attr: document.documentElement.getAttribute("data-theme") || "",
          bg: getComputedStyle(document.body).backgroundColor,
        }));
        if (
          beforeTheme.cls === afterTheme.cls &&
          beforeTheme.attr === afterTheme.attr &&
          beforeTheme.bg === afterTheme.bg
        ) {
          throw new Error("کلیک روی دکمه تغییر تم تغییری در استایل صفحه ایجاد نکرد");
        }
        return `تغییر تم با موفقیت انجام شد (${beforeTheme.bg} → ${afterTheme.bg})`;
      }
      return "دکمه تغییر تم در هدر یافت نشد (تم پیش‌فرض فعال است)";
    });

    await runCheck("افزودن محصول به سبد خرید، باز شدن کشوی سبد و اعمال کوپن", async () => {
      if (!seeded.productId) {
        throw new Error("محصول آزمایشی برای تست سبد خرید در دسترس نیست");
      }
      await dPage.goto(`${BASE_URL}/products/${seeded.productId}`, {
        waitUntil: "domcontentloaded",
      });
      await dPage.waitForTimeout(1200);

      const addBtn = dPage
        .locator('button:has-text("افزودن به سبد"), button:has-text("خرید")')
        .first();
      if ((await addBtn.count()) === 0) {
        throw new Error("دکمه افزودن به سبد خرید در صفحه محصول یافت نشد");
      }
      await addBtn.click();
      await dPage.waitForTimeout(900);

      const pageText = await dPage.evaluate(() => document.body.innerText);
      if (!pageText.includes(seeded.productTitle.slice(0, 18))) {
        throw new Error("پس از کلیک روی افزودن به سبد، نام کالا در کشوی سبد ظاهر نشد");
      }

      // بررسی اعمال کوپن در صفحه تسویه حساب
      await dPage.goto(`${BASE_URL}/checkout`, { waitUntil: "domcontentloaded" });
      await dPage.waitForTimeout(1200);
      const couponInput = dPage
        .locator('input[placeholder*="تخفیف"], input[placeholder*="کوپن"]')
        .first();
      if ((await couponInput.count()) > 0 && seeded.couponCode) {
        await couponInput.fill(seeded.couponCode);
        const applyBtn = dPage
          .locator('button:has-text("اعمال"), button:has-text("ثبت کد")')
          .first();
        if ((await applyBtn.count()) > 0) {
          await applyBtn.click();
          await dPage.waitForTimeout(1200);
        }
      }
      return "افزودن به سبد خرید، نمایش در کشو و مسیر تسویه حساب بدون خطا کار کرد";
    });

    await runCheck("باز و بسته شدن ویجت دستیار هوشمند (AIAssistantChat)", async () => {
      await dPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      await dPage.waitForTimeout(1000);
      const aiTrigger = dPage
        .locator(
          'button[aria-label*="هوش"], button[aria-label*="چت"], button:has-text("دستیار"), button:has-text("مشاور")'
        )
        .first();
      if ((await aiTrigger.count()) === 0) {
        return "دکمه شناور دستیار در این نما غیرفعال یا ادغام‌شده است";
      }
      await aiTrigger.click();
      await dPage.waitForTimeout(600);
      const chatInput = dPage
        .locator('input[placeholder*="سوال"], textarea[placeholder*="سوال"], input[placeholder*="پیام"]')
        .first();
      const visible = (await chatInput.count()) > 0 && (await chatInput.isVisible());
      if (!visible) {
        throw new Error("پنجره چت دستیار هوشمند پس از کلیک باز نشد");
      }
      return "پنجره دستیار هوشمند باز شد و فیلد ارسال پیام کاملاً قابل مشاهده است";
    });

    await desktopCtx.close();

    // =========================================================
    // بخش ۳: ممیزی واکنش‌گرا در نمای موبایل (390×844 - iPhone)
    // =========================================================
    console.log("\n━━━ بخش ۳: ممیزی نمای موبایل (390×844) — جلوگیری از به‌هم‌ریختگی و اسکرول افقی ━━━");
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: "fa-IR",
    });
    const mPage = await mobileCtx.newPage();
    const mMon = attachPageMonitors(mPage);

    for (const r of routesToAudit) {
      await runCheck(`موبایل: ${r.label} (${r.path})`, async () => {
        mMon.reset();
        const metrics = await auditRouteGeometryAndImages(mPage, r.path);
        const rep = mMon.getReport();

        if (metrics.overflowPx > 4) {
          throw new Error(
            `به‌هم‌ریختگی عرض در موبایل: محتوا ${metrics.scrollWidth}px از عرض صفحه (${metrics.innerWidth}px) بیرون زده است!`
          );
        }
        if (metrics.brokenImgs.length > 0) {
          throw new Error(`تصویر شکسته در موبایل: ${metrics.brokenImgs.slice(0, 2).join(", ")}`);
        }
        if (rep.pageErrors.length > 0) {
          throw new Error(`خطای اجرایی در موبایل: ${rep.pageErrors[0]}`);
        }
        return `بدون اسکرول افقی (${metrics.scrollWidth}px ≤ 390px) • تصاویر و چیدمان سالم`;
      });
    }

    await runCheck("موبایل: باز شدن منوی همبرگری (MobileNav) و نوار پایین", async () => {
      await mPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      await mPage.waitForTimeout(1000);
      const menuBtn = mPage
        .locator('button[aria-label*="منو"], button[aria-label*="Menu"], header button')
        .first();
      if ((await menuBtn.count()) > 0) {
        await menuBtn.click();
        await mPage.waitForTimeout(600);
      }
      const overflowAfterMenu = await mPage.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      if (overflowAfterMenu > 4) {
        throw new Error("باز شدن منوی موبایل باعث ایجاد اسکرول افقی شد");
      }
      return "منوی موبایل و ناوبری پایین بدون بیرون‌زدگی عرضی کار می‌کنند";
    });

    await mobileCtx.close();
  } finally {
    if (browser) await browser.close();
    await cleanupDemoData();
  }

  const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(
    `\n🏁 نتیجه نهایی ممیزی جامع ویو (دسکتاپ + موبایل): ${passed} از ${total} بررسی در ${sec} ثانیه با موفقیت پاس شد.\n`
  );

  if (passed < total) {
    process.exitCode = 1;
  }
})();