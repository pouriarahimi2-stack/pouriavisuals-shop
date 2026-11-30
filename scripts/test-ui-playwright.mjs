// File Path: scripts/test-ui-playwright.mjs
import fs from "fs";
import { chromium } from "playwright";

const BASE_URL = (process.argv[2] || "https://axoncore.ir").replace(/\/+$/, "");

const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
const MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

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
  const launchArgs = [
    "--disable-blink-features=AutomationControlled",
    "--no-sandbox",
  ];
  const channels = ["chrome", "msedge"];
  for (const ch of channels) {
    try {
      const b = await chromium.launch({
        channel: ch,
        headless: true,
        args: launchArgs,
      });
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
      const b = await chromium.launch({
        executablePath: exePath,
        headless: true,
        args: launchArgs,
      });
      return { browser: b, engineName: exePath.split("\\").pop() };
    }
  }

  const fallback = await chromium.launch({ headless: true, args: launchArgs });
  return { browser: fallback, engineName: "Chromium" };
}

async function dismissPopupIfPresent(page) {
  try {
    const closeBtn = page
      .locator("button:visible")
      .filter({ hasText: /^(✕|متوجه شدم|بستن)$/ })
      .first();
    if ((await closeBtn.count()) > 0) {
      await closeBtn.click({ timeout: 2000 }).catch(() => {});
    }
  } catch {}
}

async function getPageDiagnostics(page, lastStatus) {
  try {
    const url = page.url();
    const title = await page.title().catch(() => "");
    const snippet = await page
      .evaluate(() =>
        (document.body?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 140)
      )
      .catch(() => "");
    return ` [URL=${url} | HTTP=${lastStatus ?? "?"} | Title="${title}" | Text="${snippet}"]`;
  } catch {
    return "";
  }
}

(async () => {
  const startedAt = Date.now();
  console.log(`\n🎭 شروع تست مرورگر واقعی (Playwright) روی ${BASE_URL} ...\n`);

  const { browser, engineName } = await launchSystemBrowser();
  console.log(`🌐 موتور مرورگر متصل شد: ${engineName}\n`);

  let passed = 0;
  let total = 0;

  async function runStep(name, pageRef, fn) {
    total++;
    try {
      const info = await fn();
      console.log(`  ✅ [PASS] ${name}\n     ↳ ${info}`);
      passed++;
    } catch (err) {
      const diag = pageRef ? await getPageDiagnostics(pageRef.page, pageRef.status) : "";
      console.log(`  ❌ [FAIL] ${name}\n     ↳ ${err.message}${diag}`);
    }
  }

  try {
    // ═══════════════════════════════════════════════════════════
    // بخش ۱: نمای دسکتاپ (1440x900)
    // ═══════════════════════════════════════════════════════════
    console.log("━━━ بخش ۱: تعاملات دسکتاپ (1440×900) ━━━");
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent: DESKTOP_UA,
      locale: "fa-IR",
    });
    const page = await desktopCtx.newPage();
    const desktopRef = { page, status: null };
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await runStep("۱. بارگذاری صفحه اصلی، هدر، فوتر و سلامت اسکریپت‌ها", desktopRef, async () => {
      const t0 = Date.now();
      const resp = await page.goto(`${BASE_URL}/`, {
        waitUntil: "load",
        timeout: 45000,
      });
      desktopRef.status = resp?.status() ?? null;
      await dismissPopupIfPresent(page);

      const header = page.locator('header[data-axon-header="main"]');
      await header.waitFor({ state: "visible", timeout: 20000 });
      const footer = page.locator("footer");
      await footer.waitFor({ state: "visible", timeout: 20000 });

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      if (overflow) throw new Error("اسکرول افقی ناخواسته در دسکتاپ وجود دارد");
      if (pageErrors.length > 0) {
        throw new Error(`خطای جاوااسکریپت صفحه: ${pageErrors[0]}`);
      }
      return `هدر و فوتر در ${Date.now() - t0}ms رندر شدند • بدون خطای کنسول و اسکرول افقی`;
    });

    await runStep("۲. تغییر زنده تم روز و شب (Dark / Light Mode)", desktopRef, async () => {
      const initialDark = await page.evaluate(() =>
        document.documentElement.classList.contains("dark")
      );
      const themeBtn = page.locator('button[title="تغییر تم روز و شب"]').first();
      await themeBtn.waitFor({ state: "visible", timeout: 15000 });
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

    await runStep("۳. جستجوی زنده در هدر (Predictive Live Search)", desktopRef, async () => {
      const searchInput = page.locator('input[placeholder*="جستجو در کالاها"]').first();
      await searchInput.waitFor({ state: "visible", timeout: 15000 });
      await searchInput.click();
      await searchInput.fill("شیائومی");
      const dropdown = page
        .locator("text=کالاهای منطبق")
        .or(page.locator("text=جدیدترین کالاهای پیشنهادی"))
        .first();
      await dropdown.waitFor({ state: "visible", timeout: 20000 });
      await page.keyboard.press("Escape");
      return "پنجره نتایج زنده جستجو با تایپ عبارت باز و با Escape بسته شد";
    });

    await runStep("۴. بارگذاری کاتالوگ (/products)، باز کردن صفحه کالا و افزودن به سبد", desktopRef, async () => {
      const resp = await page.goto(`${BASE_URL}/products`, {
        waitUntil: "load",
        timeout: 45000,
      });
      desktopRef.status = resp?.status() ?? null;
      await dismissPopupIfPresent(page);

      const productCardLink = page.locator('a[href^="/products/"]').first();
      await productCardLink.waitFor({ state: "visible", timeout: 25000 });
      const href = await productCardLink.getAttribute("href");
      await productCardLink.click();

      await page.waitForURL(/\/products\/.+/, {
        timeout: 25000,
        waitUntil: "commit",
      });
      await dismissPopupIfPresent(page);

      const addToCartBtn = page
        .locator("button:visible")
        .filter({ hasText: /افزودن به سبد|خرید/ })
        .first();
      await addToCartBtn.waitFor({ state: "visible", timeout: 20000 });

      if (!(await addToCartBtn.isDisabled())) {
        await addToCartBtn.click();
        await page.waitForTimeout(600);
        return `صفحه کالا (${href}) باز شد و کالا با موفقیت به سبد خرید اضافه شد`;
      }
      return `صفحه کالا (${href}) رندر شد (موجودی کالا صفر بود)`;
    });

    await runStep("۵. بررسی صفحه تسویه حساب (/checkout) و فرم اطلاعات گیرنده", desktopRef, async () => {
      const resp = await page.goto(`${BASE_URL}/checkout`, {
        waitUntil: "load",
        timeout: 45000,
      });
      desktopRef.status = resp?.status() ?? null;
      await dismissPopupIfPresent(page);

      const heading = page.locator("h1").filter({ hasText: "تکمیل مشخصات گیرنده" }).first();
      await heading.waitFor({ state: "visible", timeout: 20000 });
      const selectCount = await page.locator("select").count();
      if (selectCount < 2) {
        throw new Error(`تعداد فیلدهای انتخاب استان/شهر ناقص است: ${selectCount}`);
      }
      return "فرم مشخصات گیرنده، انتخاب استان/شهر و صورتحساب رندر شدند";
    });

    await runStep("۶. باز کردن ویجت گفتگوی زنده و بررسی لود کپچای گرافیکی", desktopRef, async () => {
      const resp = await page.goto(`${BASE_URL}/`, {
        waitUntil: "load",
        timeout: 45000,
      });
      desktopRef.status = resp?.status() ?? null;
      await dismissPopupIfPresent(page);
      await page.waitForTimeout(1000);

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
      userAgent: MOBILE_UA,
      isMobile: true,
      hasTouch: true,
      locale: "fa-IR",
    });
    const mPage = await mobileCtx.newPage();
    const mobileRef = { page: mPage, status: null };

    await runStep("۷. چیدمان موبایل، عدم اسکرول افقی و نوار ناوبری پایین", mobileRef, async () => {
      const resp = await mPage.goto(`${BASE_URL}/`, {
        waitUntil: "load",
        timeout: 45000,
      });
      mobileRef.status = resp?.status() ?? null;
      await dismissPopupIfPresent(mPage);

      await mPage
        .locator('header[data-axon-header="main"]')
        .waitFor({ state: "visible", timeout: 20000 });

      const overflow = await mPage.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      if (overflow) throw new Error("صفحه اصلی در موبایل اسکرول افقی دارد!");

      const bottomNav = mPage.locator("nav.fixed.bottom-0, nav.mobile-bottom-nav").first();
      await bottomNav.waitFor({ state: "visible", timeout: 15000 });
      const linksCount = await bottomNav.locator("a, button").count();
      if (linksCount < 4) {
        throw new Error(`تعداد دکمه‌های نوار پایین ناقص است: ${linksCount}`);
      }
      return `نوار پایین موبایل با ${linksCount} دکمه فعال است • بدون اسکرول افقی`;
    });

    await runStep("۸. باز شدن منوی کشویی موبایل و صفحه ورود کاربران", mobileRef, async () => {
      const menuToggle = mPage.locator('button[aria-label="منوی ناوبری"]').first();
      await menuToggle.waitFor({ state: "visible", timeout: 15000 });
      await menuToggle.click();
      await mPage.waitForTimeout(400);

      const loginLinkInDrawer = mPage
        .locator('a[href="/login"]:visible, a[href="/account"]:visible')
        .first();
      if (!(await loginLinkInDrawer.isVisible())) {
        throw new Error("منوی کشویی موبایل باز نشد");
      }

      const resp = await mPage.goto(`${BASE_URL}/login`, {
        waitUntil: "load",
        timeout: 45000,
      });
      mobileRef.status = resp?.status() ?? null;
      await dismissPopupIfPresent(mPage);

      const tabsVisible = mPage.locator("text=شماره همراه").first();
      await tabsVisible.waitFor({ state: "visible", timeout: 20000 });
      return "منوی کشویی موبایل و تب‌های صفحه ورود در موبایل کاملاً سالم هستند";
    });

    await mobileCtx.close();
    console.log("");

    // ═══════════════════════════════════════════════════════════
    // بخش ۳: تست UI پنل مدیریت
    // ═══════════════════════════════════════════════════════════
    console.log("━━━ بخش ۳: رابط کاربری پنل مدیریت ━━━");
    const adminCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent: DESKTOP_UA,
      locale: "fa-IR",
    });
    const aPage = await adminCtx.newPage();
    const adminRef = { page: aPage, status: null };

    await runStep(
      "۹. ورود از فرم گرافیکی /admin/login و بررسی دکمه‌های آزادسازی در /admin/inventory",
      adminRef,
      async () => {
        if (!ADMIN_PASS) {
          return 'رمز ادمین ست نشده (برای اجرا: set "E2E_ADMIN_PASSWORD=رمز_شما"&& node scripts/test-ui-playwright.mjs)';
        }
        const resp = await aPage.goto(`${BASE_URL}/admin/login`, {
          waitUntil: "load",
          timeout: 45000,
        });
        adminRef.status = resp?.status() ?? null;
        await dismissPopupIfPresent(aPage);

        // در صورت بروز ChunkLoadError موقت حین دیپلوی جدید، یک‌بار بازیابی خودکار انجام شود
        const retryBtn = aPage.locator("button:visible").filter({ hasText: "تلاش مجدد" }).first();
        if ((await retryBtn.count()) > 0) {
          await aPage.reload({ waitUntil: "load", timeout: 45000 });
        }

        const loginForm = aPage
          .locator('form[data-hydrated="true"]:visible')
          .filter({ has: aPage.locator('input[type="password"]') })
          .first();
        await loginForm.waitFor({ state: "visible", timeout: 25000 });

        const userInput = loginForm.locator('input[name="username"]').first();
        const passInput = loginForm.locator('input[name="password"]').first();

        await userInput.fill(ADMIN_USER);
        await passInput.fill(ADMIN_PASS);

        const submitBtn = loginForm.locator('button[type="submit"]').first();
        await submitBtn.click();

        await aPage.waitForURL(/\/admin\/(dashboard|inventory|products|orders)/, {
          timeout: 30000,
          waitUntil: "commit",
        });

        const invResp = await aPage.goto(`${BASE_URL}/admin/inventory`, {
          waitUntil: "load",
          timeout: 45000,
        });
        adminRef.status = invResp?.status() ?? null;

        const releaseExpiredBtn = aPage
          .locator("button:visible")
          .filter({ hasText: "آزادسازی رزروهای منقضی" })
          .first();
        const releaseAllBtn = aPage
          .locator("button:visible")
          .filter({ hasText: "آزادسازی فوری همه معلق‌ها" })
          .first();

        await releaseExpiredBtn.waitFor({ state: "visible", timeout: 25000 });
        if (!(await releaseAllBtn.isVisible())) {
          throw new Error("دکمه آزادسازی فوری همه معلق‌ها در تب انبار دیده نشد");
        }

        return "ورود گرافیکی موفق • هر دو دکمه آزادسازی رزروهای انبار در UI تایید شدند";
      }
    );

    await adminCtx.close();
  } finally {
    await browser.close();
  }

  const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\n📊 نتیجه نهایی تست مرورگر واقعی: ${passed} از ${total} سناریو در ${sec} ثانیه پاس شد.\n`);
  if (passed < total) process.exitCode = 1;
})();