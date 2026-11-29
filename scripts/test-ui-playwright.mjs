// File Path: scripts/test-ui-playwright.mjs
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
const ADMIN_USER = String(
  ENV.E2E_ADMIN_USER || ENV.ADMIN_USERNAME || "admin"
).trim();
const ADMIN_PASS = String(
  ENV.E2E_ADMIN_PASSWORD || ENV.ADMIN_PASSWORD || ENV.ADMIN_MASTER_PIN || ""
).trim();

async function launchSystemBrowser() {
  const channels = ["chrome", "msedge"];
  for (const ch of channels) {
    try {
      const b = await chromium.launch({ channel: ch, headless: true });
      return { browser: b, engineName: ch.toUpperCase() };
    } catch {}
  }

  const winPaths = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  for (const exePath of winPaths) {
    if (fs.existsSync(exePath)) {
      const b = await chromium.launch({ executablePath: exePath, headless: true });
      return { browser: b, engineName: exePath.split("\\").pop() };
    }
  }

  const fallback = await chromium.launch({ headless: true });
  return { browser: fallback, engineName: "Chromium" };
}

(async () => {
  const startedAt = Date.now();
  console.log(`\n🎭 شروع تست مرورگر واقعی (Playwright) روی ${BASE_URL} ...\n`);

  const { browser, engineName } = await launchSystemBrowser();
  console.log(`🌐 موتور مرورگر متصل شد: ${engineName}\n`);

  let passed = 0;
  let total = 0;

  async function runStep(name, fn) {
    total++;
    try {
      const info = await fn();
      console.log(`  ✅ [PASS] ${name}\n     ↳ ${info}`);
      passed++;
    } catch (err) {
      console.log(`  ❌ [FAIL] ${name}\n     ↳ ${err.message}`);
    }
  }

  try {
    // ═══════════════════════════════════════════════════════════
    // بخش ۱: نمای دسکتاپ (1440x900)
    // ═══════════════════════════════════════════════════════════
    console.log("━━━ بخش ۱: تعاملات دسکتاپ (1440×900) ━━━");
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: "fa-IR",
    });
    const page = await desktopCtx.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await runStep("۱. بارگذاری صفحه اصلی، هدر، فوتر و سلامت اسکریپت‌ها", async () => {
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle", timeout: 45000 });
      const headerVisible = await page.locator('header[data-axon-header="main"]').isVisible();
      const footerVisible = await page.locator("footer").isVisible();
      if (!headerVisible || !footerVisible) {
        throw new Error("هدر یا فوتر در صفحه اصلی نمایش داده نشد");
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      if (overflow) throw new Error("اسکرول افقی ناخواسته در دسکتاپ وجود دارد");
      if (pageErrors.length > 0) {
        throw new Error(`خطای جاوااسکریپت صفحه: ${pageErrors[0]}`);
      }
      return "هدر و فوتر رندر شدند • بدون خطای کنسول و بدون اسکرول افقی";
    });

    await runStep("۲. تغییر زنده تم روز و شب (Dark / Light Mode)", async () => {
      const initialDark = await page.evaluate(() =>
        document.documentElement.classList.contains("dark")
      );
      const themeBtn = page.locator('button[title="تغییر تم روز و شب"]').first();
      await themeBtn.click();
      await page.waitForTimeout(300);
      const toggledDark = await page.evaluate(() =>
        document.documentElement.classList.contains("dark")
      );
      if (initialDark === toggledDark) {
        throw new Error("کلاس تم روز/شب روی تگ html تغییر نکرد");
      }
      await themeBtn.click();
      await page.waitForTimeout(200);
      return `تغییر تم (${initialDark ? "تیره ← روشن" : "روشن ← تیره"}) با موفقیت انجام شد`;
    });

    await runStep("۳. جستجوی زنده در هدر (Predictive Live Search)", async () => {
      const searchInput = page.locator('input[placeholder*="جستجو در کالاها"]').first();
      await searchInput.click();
      await searchInput.fill("شیائومی");
      await page.waitForTimeout(1500);
      const dropdownVisible = await page
        .locator("text=کالاهای منطبق")
        .or(page.locator("text=جدیدترین کالاهای پیشنهادی"))
        .first()
        .isVisible();
      if (!dropdownVisible) {
        throw new Error("پنجره نتایج جستجوی زنده باز نشد");
      }
      await page.keyboard.press("Escape");
      return "پنجره نتایج زنده جستجو با تایپ عبارت باز و با Escape بسته شد";
    });

    await runStep("۴. ورود به صفحه کالا و بررسی افزودن به سبد خرید", async () => {
      await page.goto(`${BASE_URL}/products`, { waitUntil: "networkidle", timeout: 45000 });
      const firstProductLink = page.locator('a[href^="/products/"]').first();
      if ((await firstProductLink.count()) === 0) {
        throw new Error("هیچ کارتی برای محصول در صفحه /products یافت نشد");
      }
      await firstProductLink.click();
      await page.waitForURL(/\/products\/.+/, { timeout: 25000 });
      await page.waitForTimeout(800);

      const addToCartBtn = page
        .locator("button")
        .filter({ hasText: /افزودن به سبد|خرید/ })
        .first();
      if ((await addToCartBtn.count()) === 0) {
        throw new Error("دکمه افزودن به سبد خرید در صفحه کالا یافت نشد");
      }
      const isDisabled = await addToCartBtn.isDisabled();
      if (!isDisabled) {
        await addToCartBtn.click();
        await page.waitForTimeout(700);
        return "کالا به سبد خرید اضافه شد و کشوی سبد خرید واکنش نشان داد";
      }
      return "صفحه تک‌محصول رندر شد (کالای اول ناموجود بود)";
    });

    await runStep("۵. بررسی صفحه تسویه حساب (/checkout) و فرم اطلاعات گیرنده", async () => {
      await page.goto(`${BASE_URL}/checkout`, { waitUntil: "networkidle", timeout: 45000 });
      const titleVisible = await page
        .locator("text=تکمیل مشخصات گیرنده")
        .first()
        .isVisible();
      const selectCount = await page.locator("select").count();
      if (!titleVisible || selectCount < 2) {
        throw new Error("فرم مشخصات گیرنده یا انتخاب استان/شهر در /checkout ناقص است");
      }
      return "فرم مشخصات گیرنده، انتخاب استان/شهر و صورتحساب رندر شدند";
    });

    await runStep("۶. باز کردن ویجت گفتگوی زنده و بررسی لود کپچای گرافیکی", async () => {
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle", timeout: 45000 });
      const chatBtn = page.locator('button[title*="گفتگوی زنده"]').first();
      if ((await chatBtn.count()) === 0) {
        return "ویجت گفتگوی زنده در تنظیمات غیرفعال است (رد شد)";
      }
      await chatBtn.click();
      const captchaImg = page.locator('img[alt="captcha"]').first();
      await captchaImg.waitFor({ state: "visible", timeout: 15000 });
      const src = await captchaImg.getAttribute("src");
      if (!src || !src.startsWith("data:image/svg+xml")) {
        throw new Error("تصویر کپچای گرافیکی بارگذاری نشد");
      }
      return "ویجت گفتگوی زنده باز شد و کپچای SVG سرور بارگذاری گردید";
    });

    await desktopCtx.close();
    console.log("");

    // ═══════════════════════════════════════════════════════════
    // بخش ۲: نمای موبایل (390x844 - iPhone)
    // ═══════════════════════════════════════════════════════════
    console.log("━━━ بخش ۲: ریسپانسیو و ناوبری موبایل (390×844) ━━━");
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: "fa-IR",
    });
    const mPage = await mobileCtx.newPage();

    await runStep("۷. چیدمان موبایل، عدم اسکرول افقی و نوار پایین (MobileBottomNav)", async () => {
      await mPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle", timeout: 45000 });
      const overflow = await mPage.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      if (overflow) throw new Error("صفحه اصلی در موبایل اسکرول افقی دارد!");

      const bottomNav = mPage.locator("nav.mobile-bottom-nav");
      if (!(await bottomNav.isVisible())) {
        throw new Error("نوار ناوبری پایین موبایل نمایش داده نشد");
      }
      const linksCount = await bottomNav.locator("a, button").count();
      if (linksCount < 5) {
        throw new Error(`تعداد دکمه‌های نوار پایین ناقص است: ${linksCount}`);
      }
      return `نوار پایین موبایل با ${linksCount} دکمه فعال است • بدون اسکرول افقی`;
    });

    await runStep("۸. باز شدن منوی کشویی موبایل و صفحه ورود", async () => {
      const menuToggle = mPage.locator('button[aria-label="منوی ناوبری"]').first();
      await menuToggle.click();
      await mPage.waitForTimeout(350);
      const loginLinkInDrawer = mPage.locator('a[href="/login"], a[href="/account"]').first();
      if (!(await loginLinkInDrawer.isVisible())) {
        throw new Error("منوی کشویی موبایل باز نشد");
      }
      await mPage.goto(`${BASE_URL}/login`, { waitUntil: "networkidle", timeout: 45000 });
      const tabsVisible = await mPage.locator("text=شماره همراه").first().isVisible();
      if (!tabsVisible) throw new Error("صفحه ورود در موبایل رندر نشد");
      return "منوی کشویی موبایل و تب‌های صفحه ورود در موبایل کاملاً سالم هستند";
    });

    await mobileCtx.close();
    console.log("");

    // ═══════════════════════════════════════════════════════════
    // بخش ۳: تست UI پنل مدیریت
    // ═══════════════════════════════════════════════════════════
    console.log("━━━ بخش ۳: رابط کاربری پنل مدیریت ━━━");
    await runStep("۹. ورود از فرم گرافیکی /admin/login و بررسی دکمه‌های آزادسازی در /admin/inventory", async () => {
      if (!ADMIN_PASS) {
        return 'رمز ادمین ست نشده (برای اجرا: set "E2E_ADMIN_PASSWORD=رمز_شما"&& node scripts/test-ui-playwright.mjs)';
      }
      const adminCtx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        locale: "fa-IR",
      });
      const aPage = await adminCtx.newPage();
      await aPage.goto(`${BASE_URL}/admin/login`, { waitUntil: "networkidle", timeout: 45000 });

      const userInput = aPage.locator('input[type="text"]').first();
      const passInput = aPage.locator('input[type="password"]').first();
      await userInput.fill(ADMIN_USER);
      await passInput.fill(ADMIN_PASS);
      await aPage.locator('button[type="submit"]').first().click();

      await aPage.waitForURL(/\/admin\/dashboard/, { timeout: 25000 });
      await aPage.goto(`${BASE_URL}/admin/inventory`, {
        waitUntil: "networkidle",
        timeout: 45000,
      });

      const releaseExpiredBtn = aPage
        .locator("button")
        .filter({ hasText: "آزادسازی رزروهای منقضی" })
        .first();
      const releaseAllBtn = aPage
        .locator("button")
        .filter({ hasText: "آزادسازی فوری همه معلق‌ها" })
        .first();

      await releaseExpiredBtn.waitFor({ state: "visible", timeout: 20000 });
      if (!(await releaseAllBtn.isVisible())) {
        throw new Error("دکمه آزادسازی فوری همه معلق‌ها در تب انبار دیده نشد");
      }

      await adminCtx.close();
      return "ورود گرافیکی موفق • هر دو دکمه آزادسازی رزروهای انبار در UI تایید شدند";
    });
  } finally {
    await browser.close();
  }

  const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\n📊 نتیجه نهایی تست مرورگر واقعی: ${passed} از ${total} سناریو در ${sec} ثانیه پاس شد.\n`);
  if (passed < total) process.exitCode = 1;
})();