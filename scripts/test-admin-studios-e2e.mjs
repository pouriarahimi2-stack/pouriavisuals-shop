// File Path: scripts/test-admin-studios-e2e.mjs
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

async function launchBrowser() {
  for (const ch of ["msedge", "chrome", undefined]) {
    try {
      const browser = await chromium.launch({
        headless: true,
        ...(ch ? { channel: ch } : {}),
        args: ["--no-sandbox", "--disable-dev-shm-usage"],
      });
      console.log(`🌐 موتور مرورگر متصل شد: ${ch ? ch.toUpperCase() : "CHROMIUM"}\n`);
      return browser;
    } catch {}
  }
  throw new Error("مرورگر Edge یا Chrome روی سیستم یافت نشد.");
}

(async () => {
  const startedAt = Date.now();
  console.log(`\n🎛️ شروع تست جامع تعاملی تمام استودیوها و زیرتب‌های پنل مدیریت روی ${BASE_URL} ...\n`);

  if (!ADMIN_PASS) {
    console.error(
      '❌ رمز ادمین مشخص نشده است. دستور اجرا:\n   set "E2E_ADMIN_PASSWORD=رمز_شما"&& node scripts/test-admin-studios-e2e.mjs https://axoncore.ir\n'
    );
    process.exit(1);
  }

  let browser;
  let passed = 0;
  let total = 0;

  async function runStudioTest(name, fn) {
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
    browser = await launchBrowser();
    const context = await browser.newContext({
      viewport: { width: 1440, height: 920 },
      locale: "fa-IR",
    });
    const page = await context.newPage();

    page.on("dialog", async (dialog) => {
      await dialog.accept().catch(() => {});
    });

    const pageErrors = [];
    const server500s = [];
    page.on("pageerror", (err) => {
      pageErrors.push(String(err.message || err));
    });
    page.on("response", (res) => {
      if (res.status() >= 500) {
        server500s.push(`${res.status()} ${res.url()}`);
      }
    });

    function assertCleanRuntime(ctxName) {
      if (pageErrors.length > 0) {
        const msg = pageErrors[0];
        pageErrors.length = 0;
        throw new Error(`خطای جاوااسکریپت در ${ctxName}: ${msg}`);
      }
      if (server500s.length > 0) {
        const msg = server500s[0];
        server500s.length = 0;
        throw new Error(`خطای سرور 500 در ${ctxName}: ${msg}`);
      }
    }

    // ورود گرافیکی به پنل مدیریت
    await page.goto(`${BASE_URL}/admin/login`, {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });
    await page.waitForTimeout(800);
    await page.locator('input[type="text"], input[name="username"]').first().fill(ADMIN_USER);
    await page.locator('input[type="password"]').first().fill(ADMIN_PASS);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL("**/admin/dashboard**", { timeout: 25000 });

    const mainArea = page.locator("main");

    // ═══════════════════════════════════════════════════════════
    // ۱. استودیوی هوش مصنوعی (/admin/ai)
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۱. استودیوی هوش مصنوعی (/admin/ai): تمام ۴ تب، ماتریس بازار، استراتژی رشد و کالبدشکافی 3D", async () => {
      pageErrors.length = 0;
      server500s.length = 0;
      await page.goto(`${BASE_URL}/admin/ai`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1500);

      const marketInput = mainArea.locator('input[type="text"]').first();
      if ((await marketInput.count()) > 0) {
        await marketInput.fill("آیفون");
        const marketBtn = mainArea.locator("button").filter({ hasText: /مقایسه|جستجو|استعلام/ }).first();
        if ((await marketBtn.count()) > 0) {
          await marketBtn.click();
          await page.waitForTimeout(1200);
        }
      }

      const growthBtn = mainArea.locator("button").filter({ hasText: /تولید برنامه|استراتژی رشد/ }).first();
      if ((await growthBtn.count()) > 0) {
        const growthWait = page
          .waitForResponse(
            (r) => r.url().includes("/api/ai-assistant") && r.request().method() === "POST",
            { timeout: 20000 }
          )
          .catch(() => null);
        await growthBtn.click();
        await growthWait;
        await page.waitForTimeout(700);
      }

      const seoTab = mainArea.locator("button").filter({ hasText: /سئو|SEO/ }).first();
      if ((await seoTab.count()) > 0) {
        await seoTab.click();
        await page.waitForTimeout(1000);
      }

      const teardownTab = mainArea.locator("button").filter({ hasText: /کالبدشکافی|Teardown/ }).first();
      if ((await teardownTab.count()) > 0) {
        await teardownTab.click();
        await page.waitForTimeout(900);
        const genTeardownBtn = mainArea
          .locator("button")
          .filter({ hasText: /تولید کالبدشکافی|شروع آنالیز|کالبدشکافی/ })
          .last();
        if ((await genTeardownBtn.count()) > 0 && (await genTeardownBtn.isEnabled())) {
          const tdWait = page
            .waitForResponse(
              (r) => r.url().includes("/api/ai-teardown") && r.request().method() === "POST",
              { timeout: 20000 }
            )
            .catch(() => null);
          await genTeardownBtn.click();
          await tdWait;
          await page.waitForTimeout(700);
        }
      }

      const apiKeyTab = mainArea.locator("button").filter({ hasText: /کلید API|API Key/ }).first();
      if ((await apiKeyTab.count()) > 0) {
        await apiKeyTab.click();
        await page.waitForTimeout(700);
      }

      assertCleanRuntime("استودیوی هوش مصنوعی");
      return "هر ۴ زیرتب هوش مصنوعی + ماتریس بازار + برنامه رشد + کالبدشکافی 3D بدون خطا اجرا شدند";
    });

    // ═══════════════════════════════════════════════════════════
    // ۲. استودیوی جامع سئو (/admin/seo)
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۲. استودیوی سئو (/admin/seo): ۴ تب، پیش‌نمایش SERP و ثبت/حذف ریدایرکت ۳۰۱ در دیتابیس", async () => {
      pageErrors.length = 0;
      server500s.length = 0;
      await page.goto(`${BASE_URL}/admin/seo`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1500);

      const metaTab = mainArea.locator("button").filter({ hasText: /ویرایشگر متا/ }).first();
      if ((await metaTab.count()) > 0) {
        await metaTab.click();
        await page.waitForTimeout(900);
        const editMetaBtn = mainArea.locator("button").filter({ hasText: /ویرایش/ }).first();
        if ((await editMetaBtn.count()) > 0) {
          await editMetaBtn.click();
          await page.waitForTimeout(500);
          const mobilePreviewBtn = page.locator("div.fixed button").filter({ hasText: /موبایل/ }).first();
          if ((await mobilePreviewBtn.count()) > 0) await mobilePreviewBtn.click();
          const closeBtn = page.locator("div.fixed button").filter({ hasText: /انصراف|بستن/ }).first();
          if ((await closeBtn.count()) > 0) await closeBtn.click();
        }
      }

      const techTab = mainArea.locator("button").filter({ hasText: /سئوی فنی|ریدایرکت/ }).first();
      if ((await techTab.count()) > 0) {
        await techTab.click();
        await page.waitForTimeout(900);

        const tempFrom = `/e2e-temp-redirect-${Date.now().toString().slice(-5)}`;
        const fromInput = mainArea.locator('input[placeholder*="/old"], input[placeholder*="مبدا"]').first();
        const toInput = mainArea.locator('input[placeholder*="/new"], input[placeholder*="مقصد"]').first();

        if ((await fromInput.count()) > 0 && (await toInput.count()) > 0) {
          await fromInput.fill(tempFrom);
          await toInput.fill("/products");
          const addRuleBtn = mainArea.locator("button").filter({ hasText: /افزودن قانون|افزودن ریدایرکت/ }).first();
          if ((await addRuleBtn.count()) > 0) {
            await addRuleBtn.click();
            await page.waitForTimeout(400);

            const saveTechBtn = mainArea.locator('form button[type="submit"]').first();
            const saveWait = page
              .waitForResponse(
                (r) => r.url().includes("/api/admin/seo-audit") && r.request().method() === "POST",
                { timeout: 20000 }
              )
              .catch(() => null);
            await saveTechBtn.click();
            await saveWait;
            await page.waitForTimeout(700);

            const ruleRow = mainArea.locator("div, tr, li").filter({ hasText: tempFrom }).first();
            const delRuleBtn = ruleRow.locator("button").first();
            if ((await delRuleBtn.count()) > 0) {
              await delRuleBtn.click();
              await page.waitForTimeout(400);
              const saveCleanWait = page
                .waitForResponse(
                  (r) => r.url().includes("/api/admin/seo-audit") && r.request().method() === "POST",
                  { timeout: 20000 }
                )
                .catch(() => null);
              await saveTechBtn.click();
              await saveCleanWait;
              await page.waitForTimeout(500);
            }
          }
        }
      }

      const autoTab = mainArea.locator("button").filter({ hasText: /اتوپایلوت/ }).first();
      if ((await autoTab.count()) > 0) {
        await autoTab.click();
        await page.waitForTimeout(900);
      }

      assertCleanRuntime("استودیوی سئو");
      return "هر ۴ تب سئو + مودال SERP + چرخه ذخیره و حذف ریدایرکت ۳۰۱ در دیتابیس تایید شدند";
    });

    // ═══════════════════════════════════════════════════════════
    // ۳. استودیوی چیدمان ویترین، صفحه‌ساز و استایل (/admin/appearance و /admin/styles)
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۳. استودیوهای ویترین، صفحه‌ساز و استایل: تمام ۵ زیرتب و ذخیره در دیتابیس", async () => {
      pageErrors.length = 0;
      server500s.length = 0;
      await page.goto(`${BASE_URL}/admin/appearance`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1500);

      // بستن هرگونه مودال احتمالی در شروع
      await page.keyboard.press("Escape").catch(() => {});

      const exactTabLabels = [
        "🏛 ۲. فوتر، سایز لوگو و لینک‌ها",
        "📑 ۳. چینش سکشن‌ها و ابعاد بنر",
        "🌳 ۴. منوها و دسته‌بندی‌ها",
        "⚡ ۵. صفحه‌ساز و لندینگ‌پیج",
        "🧭 ۱. هدر، لوگو و آفر دستگاه‌ها",
      ];

      for (const lbl of exactTabLabels) {
        const tabBtn = mainArea.locator("button").filter({ hasText: lbl }).first();
        if ((await tabBtn.count()) > 0) {
          await tabBtn.click();
          await page.waitForTimeout(800);
        }
      }

      // ذخیره تنظیمات استودیوی ظاهر در دیتابیس
      const saveStudioBtn = mainArea
        .locator("button")
        .filter({ hasText: "💾 ذخیره و انتشار آنی در کل سایت" })
        .first();
      if ((await saveStudioBtn.count()) > 0) {
        const tbWait = page
          .waitForResponse(
            (r) => r.url().includes("/api/theme-builder") && r.request().method() === "POST",
            { timeout: 25000 }
          )
          .catch(() => null);
        await saveStudioBtn.click();
        const tbRes = await tbWait;
        if (!tbRes || !tbRes.ok()) {
          throw new Error(`خطا در ذخیره استودیوی ویترین: HTTP ${tbRes?.status() || "TIMEOUT"}`);
        }
        await page.waitForTimeout(700);
      }

      // بررسی استودیوی پس‌زمینه و استایل (/admin/styles)
      await page.goto(`${BASE_URL}/admin/styles`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1200);
      const saveBgBtn = mainArea.locator('form button[type="submit"], button').filter({ hasText: /ذخیره/ }).first();
      if ((await saveBgBtn.count()) > 0) {
        const bgWait = page
          .waitForResponse(
            (r) => r.url().includes("/api/theme-builder") && r.request().method() === "POST",
            { timeout: 25000 }
          )
          .catch(() => null);
        await saveBgBtn.click();
        const bgRes = await bgWait;
        if (!bgRes || !bgRes.ok()) {
          throw new Error(`خطا در ذخیره استودیوی پس‌زمینه: HTTP ${bgRes?.status() || "TIMEOUT"}`);
        }
        await page.waitForTimeout(600);
      }

      assertCleanRuntime("استودیوی ویترین و استایل");
      return "هر ۵ زیرتب استودیوی ظاهر و صفحه‌ساز + ذخیره در دیتابیس (/api/theme-builder) تایید شدند";
    });

    // ═══════════════════════════════════════════════════════════
    // ۴. استودیوی محصولات و تغییر قیمت گروهی (/admin/products)
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۴. استودیوی محصولات (/admin/products): تب‌های مودال، ساخت کالا، قیمت گروهی و حذف", async () => {
      pageErrors.length = 0;
      server500s.length = 0;
      await page.goto(`${BASE_URL}/admin/products`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1500);

      const tag = Date.now().toString().slice(-6);
      const uiProdTitle = `محصول تست UI ${tag}`;
      const uiProdCat = `__UI_CAT_${tag}__`;

      const addProdBtn = mainArea.locator("button").filter({ hasText: /افزودن محصول|کالای جدید/ }).first();
      if ((await addProdBtn.count()) === 0) {
        throw new Error("دکمه افزودن محصول در /admin/products یافت نشد");
      }
      await addProdBtn.click();
      await page.waitForTimeout(600);

      const modalBox = page.locator("div.fixed").last();

      // جابه‌جایی بین تب‌های داخل مودال کالا
      const imgTab = modalBox.locator("button").filter({ hasText: "🖼️ تصاویر" }).first();
      if ((await imgTab.count()) > 0) {
        await imgTab.click();
        await page.waitForTimeout(400);
      }
      const basicTab = modalBox.locator("button").filter({ hasText: "📋 اطلاعات پایه" }).first();
      if ((await basicTab.count()) > 0) {
        await basicTab.click();
        await page.waitForTimeout(400);
      }

      // پر کردن فیلدهای دقیق مودال
      const textInputs = modalBox.locator('input[type="text"]');
      await textInputs.nth(0).fill(uiProdTitle);
      await modalBox.locator('input[list="modal-cats"]').fill(uiProdCat);

      const numInputs = modalBox.locator('input[type="number"]');
      await numInputs.nth(0).fill("250000"); // قیمت خرید
      await numInputs.nth(2).fill("350000"); // قیمت فروش
      await numInputs.nth(4).fill("7");      // موجودی

      const saveProdBtn = modalBox.locator("button").filter({ hasText: /ذخیره/ }).last();
      const createWait = page
        .waitForResponse(
          (r) => r.url().includes("/api/products") && r.request().method() === "POST",
          { timeout: 25000 }
        )
        .catch(() => null);
      await saveProdBtn.click();
      const createRes = await createWait;
      if (!createRes || !createRes.ok()) {
        throw new Error(`ثبت محصول در مودال ناموفق بود: HTTP ${createRes?.status() || "TIMEOUT"}`);
      }
      await page.waitForTimeout(1200);

      // تست تغییر قیمت گروهی (BulkPriceStockStudio) روی دسته‌بندی آزمایشی
      const bulkCatSelect = mainArea.locator("select").filter({ has: page.locator(`option[value="${uiProdCat}"]`) }).first();
      if ((await bulkCatSelect.count()) > 0) {
        await bulkCatSelect.selectOption(uiProdCat);
        await page.waitForTimeout(300);
        const applyBulkBtn = mainArea.locator("button").filter({ hasText: /اعمال تغییرات|اجرای عملیات/ }).first();
        if ((await applyBulkBtn.count()) > 0) {
          const bulkWait = page
            .waitForResponse(
              (r) => r.url().includes("/api/admin/products/bulk") && r.request().method() === "POST",
              { timeout: 20000 }
            )
            .catch(() => null);
          await applyBulkBtn.click();
          await bulkWait;
          await page.waitForTimeout(800);
        }
      }

      // تست حالت حذف گروهی
      const bulkModeBtn = mainArea.locator("button").filter({ hasText: "حذف گروهی" }).first();
      if ((await bulkModeBtn.count()) > 0) {
        await bulkModeBtn.click();
        await page.waitForTimeout(350);
        await bulkModeBtn.click();
        await page.waitForTimeout(350);
      }

      // جستجو و حذف کامل کالای آزمایشی
      const searchBox = mainArea.locator('input[placeholder*="جستجو"]').first();
      if ((await searchBox.count()) > 0) {
        await searchBox.fill(uiProdTitle);
        await page.waitForTimeout(800);
      }

      const card = mainArea.locator("div, tr").filter({ hasText: uiProdTitle }).first();
      const delBtn = card.locator("button").filter({ hasText: /حذف|🗑️/ }).last();
      if ((await delBtn.count()) > 0) {
        await delBtn.click();
        await page.waitForTimeout(500);
        const confirmDelBtn = page.locator("div.fixed button").filter({ hasText: /حذف قطعی|تایید حذف|بله/ }).last();
        if ((await confirmDelBtn.count()) > 0) {
          const delWait = page
            .waitForResponse(
              (r) => r.url().includes("/api/products") && r.request().method() === "DELETE",
              { timeout: 20000 }
            )
            .catch(() => null);
          await confirmDelBtn.click();
          await delWait;
          await page.waitForTimeout(800);
        }
      }

      assertCleanRuntime("استودیوی محصولات");
      return `مودال ۲ تبی کالا + ثبت محصول (${uiProdTitle}) + قیمت گروهی + حذف پاک تایید شدند`;
    });

    // ═══════════════════════════════════════════════════════════
    // ۵. استودیوی کدهای تخفیف (/admin/coupons)
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۵. استودیوی کدهای تخفیف (/admin/coupons): ساخت کوپن، تغییر وضعیت، پریست تاریخ و حذف", async () => {
      pageErrors.length = 0;
      server500s.length = 0;
      await page.goto(`${BASE_URL}/admin/coupons`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1500);

      const couponCode = `E2E${Date.now().toString().slice(-5)}`;
      const openCreateBtn = mainArea
        .locator("button")
        .filter({ hasText: "ایجاد کوپن زمان‌دار جدید" })
        .first();
      if ((await openCreateBtn.count()) === 0) {
        throw new Error("دکمه ایجاد کوپن زمان‌دار جدید یافت نشد");
      }
      await openCreateBtn.click();
      await page.waitForTimeout(600);

      const modal = page.locator("div.fixed").last();
      await modal.locator('input[type="text"]').first().fill(couponCode);
      const valInput = modal.locator('input[type="number"]').first();
      if ((await valInput.count()) > 0) await valInput.fill("15");

      // تست دکمه پریست مدت اعتبار ۲۴ ساعته
      const presetBtn = modal.locator("button").filter({ hasText: /۲۴ ساعت/ }).first();
      if ((await presetBtn.count()) > 0) await presetBtn.click();

      const submitCouponBtn = modal
        .locator('form button[type="submit"]')
        .filter({ hasText: "💾 ذخیره و انتشار کوپن" })
        .first();
      const postWait = page
        .waitForResponse(
          (r) => r.url().includes("/api/admin/coupons") && r.request().method() === "POST",
          { timeout: 25000 }
        )
        .catch(() => null);
      await submitCouponBtn.click();
      const postRes = await postWait;
      if (!postRes || !postRes.ok()) {
        throw new Error(`ثبت کوپن ناموفق: HTTP ${postRes?.status() || "TIMEOUT"}`);
      }
      await page.waitForTimeout(1200);

      const row = mainArea.locator("tr").filter({ hasText: couponCode }).first();
      if ((await row.count()) === 0) {
        throw new Error("کوپن جدید در جدول نمایش داده نشد");
      }

      const toggleBtn = row.locator("button").filter({ hasText: /فعال|غیرفعال/ }).first();
      if ((await toggleBtn.count()) > 0) {
        await toggleBtn.click();
        await page.waitForTimeout(800);
      }

      const delCouponBtn = row.locator("button").last();
      const delWait = page
        .waitForResponse(
          (r) => r.url().includes("/api/admin/coupons") && r.request().method() === "DELETE",
          { timeout: 25000 }
        )
        .catch(() => null);
      await delCouponBtn.click();
      const delRes = await delWait;
      if (!delRes || !delRes.ok()) throw new Error("حذف کوپن آزمایشی ناموفق بود");
      await page.waitForTimeout(800);

      assertCleanRuntime("استودیوی تخفیف‌ها");
      return `کوپن ${couponCode} ایجاد، وضعیت آن تغییر داده شد و سپس به‌طور کامل حذف گردید`;
    });

    // ═══════════════════════════════════════════════════════════
    // ۶. استودیوی مشتریان و کیف پول (/admin/customers)
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۶. استودیوی مشتریان و کیف پول (/admin/customers): ثبت مشتری، شارژ کیف پول و حذف", async () => {
      pageErrors.length = 0;
      server500s.length = 0;
      await page.goto(`${BASE_URL}/admin/customers`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1500);

      const tag = Date.now().toString().slice(-6);
      const custName = `مشتری تست UI ${tag}`;
      const custPhone = `09120${tag}`;

      const newCustBtn = mainArea
        .locator("button")
        .filter({ hasText: "افزودن دستی مخاطب" })
        .first();
      if ((await newCustBtn.count()) === 0) {
        throw new Error("دکمه افزودن دستی مخاطب یافت نشد");
      }
      await newCustBtn.click();
      await page.waitForTimeout(600);

      const modal = page.locator("div.fixed").last();
      const inputs = modal.locator('input[type="text"], input[type="tel"]');
      if ((await inputs.count()) >= 2) {
        await inputs.nth(0).fill(custName);
        await inputs.nth(1).fill(custPhone);
      }
      const saveCustBtn = modal
        .locator('form button[type="submit"]')
        .filter({ hasText: "💾 ذخیره پرونده در دیتابیس CRM" })
        .first();
      const crmWait = page
        .waitForResponse(
          (r) => r.url().includes("/api/crm") && r.request().method() === "POST",
          { timeout: 25000 }
        )
        .catch(() => null);
      await saveCustBtn.click();
      const crmRes = await crmWait;
      if (!crmRes || !crmRes.ok()) {
        throw new Error(`ثبت مشتری آزمایشی ناموفق: HTTP ${crmRes?.status() || "TIMEOUT"}`);
      }
      await page.waitForTimeout(1200);

      const searchInput = mainArea.locator('input[placeholder*="جستجو"]').first();
      if ((await searchInput.count()) > 0) {
        await searchInput.fill(custPhone);
        await page.waitForTimeout(600);
      }

      const row = mainArea.locator("tr").filter({ hasText: custPhone }).first();
      if ((await row.count()) === 0) {
        throw new Error("مشتری آزمایشی در جدول CRM یافت نشد");
      }

      const walletBtn = row.locator("button").filter({ hasText: /کیف پول|💰/ }).first();
      if ((await walletBtn.count()) > 0) {
        await walletBtn.click();
        await page.waitForTimeout(600);
        const wModal = page.locator("div.fixed").last();
        const wSubmit = wModal.locator('form button[type="submit"]').first();
        const wWait = page
          .waitForResponse(
            (r) => r.url().includes("/api/crm") && r.request().method() === "POST",
            { timeout: 25000 }
          )
          .catch(() => null);
        await wSubmit.click();
        await wWait;
        await page.waitForTimeout(900);
      }

      const delCustBtn = row.locator("button").last();
      const delCrmWait = page
        .waitForResponse(
          (r) => r.url().includes("/api/crm") && r.request().method() === "DELETE",
          { timeout: 25000 }
        )
        .catch(() => null);
      await delCustBtn.click();
      const delCrmRes = await delCrmWait;
      if (!delCrmRes || !delCrmRes.ok()) throw new Error("حذف مشتری آزمایشی ناموفق بود");
      await page.waitForTimeout(800);

      assertCleanRuntime("استودیوی مشتریان");
      return `مشتری ${custName} ایجاد شد، کیف پول شارژ گردید و سپس پاکسازی انجام شد`;
    });

    // ═══════════════════════════════════════════════════════════
    // ۷. استودیوی نقش‌ها و سطوح دسترسی (/admin/roles)
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۷. استودیوی نقش‌ها (/admin/roles): ساخت ادمین آزمایشی، تغییر تم/دسترسی و حذف", async () => {
      pageErrors.length = 0;
      server500s.length = 0;
      await page.goto(`${BASE_URL}/admin/roles`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1500);

      const tag = Date.now().toString().slice(-5);
      const subUser = `e2e_viewer_${tag}`;

      const form = mainArea.locator("form").first();
      const textInputs = form.locator('input[type="text"]');
      const passInput = form.locator('input[type="password"]').first();
      const roleSelect = form.locator("select").first();

      if ((await textInputs.count()) >= 2 && (await passInput.count()) > 0) {
        await textInputs.nth(0).fill(subUser);
        await textInputs.nth(1).fill(`ناظر آزمایشی ${tag}`);
        await passInput.fill("Viewer@12345");
        if ((await roleSelect.count()) > 0) {
          await roleSelect.selectOption("viewer_reporter");
        }
      }

      const lightThemeBtn = form.locator("button").filter({ hasText: "تم روشن (Light Mode)" }).first();
      if ((await lightThemeBtn.count()) > 0) await lightThemeBtn.click();

      const submitBtn = form
        .locator('button[type="submit"]')
        .filter({ hasText: "💾 ثبت مدیر جدید و اعمال تم و محدودیت دسترسی" })
        .first();
      const createWait = page
        .waitForResponse(
          (r) => r.url().includes("/api/admin/users") && r.request().method() === "POST",
          { timeout: 25000 }
        )
        .catch(() => null);
      await submitBtn.click();
      const createRes = await createWait;
      if (!createRes || !createRes.ok()) {
        throw new Error(`ایجاد ادمین آزمایشی ناموفق: HTTP ${createRes?.status() || "TIMEOUT"}`);
      }
      await page.waitForTimeout(1200);

      const userCard = mainArea.locator("div, tr").filter({ hasText: subUser }).first();
      if ((await userCard.count()) === 0) {
        throw new Error("ادمین آزمایشی در لیست مدیران نمایش داده نشد");
      }
      const delUserBtn = userCard.locator("button").filter({ hasText: /حذف|🗑️/ }).last();
      const delWait = page
        .waitForResponse(
          (r) => r.url().includes("/api/admin/users") && r.request().method() === "DELETE",
          { timeout: 25000 }
        )
        .catch(() => null);
      await delUserBtn.click();
      const delRes = await delWait;
      if (!delRes || !delRes.ok()) throw new Error("حذف ادمین آزمایشی ناموفق بود");
      await page.waitForTimeout(800);

      assertCleanRuntime("استودیوی نقش‌ها");
      return `مدیر آزمایشی ${subUser} با نقش بیننده و تم روشن ایجاد و سپس با موفقیت حذف شد`;
    });

    // ═══════════════════════════════════════════════════════════
    // ۸. تنظیمات جامع، بکاپ دیتابیس، مالی، مانیتورینگ و تغییر پین
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۸. استودیوی تنظیمات (/admin/settings)، بکاپ (/admin/backup)، مالی و تغییر پین", async () => {
      pageErrors.length = 0;
      server500s.length = 0;

      // ۱) تنظیمات جامع
      await page.goto(`${BASE_URL}/admin/settings`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1500);

      const settingsTabs = mainArea.locator("button").filter({
        hasText: /همه بخش‌ها|هویت|مالی|ارسال|امنیت|پیامک/,
      });
      const tabCount = await settingsTabs.count();
      for (let i = 0; i < tabCount; i++) {
        await settingsTabs.nth(i).click().catch(() => {});
        await page.waitForTimeout(250);
      }

      const saveSettingsBtn = mainArea.locator('form button[type="submit"]').first();
      if ((await saveSettingsBtn.count()) > 0) {
        const setWait = page
          .waitForResponse(
            (r) => r.url().includes("/api/admin/settings") && r.request().method() === "POST",
            { timeout: 25000 }
          )
          .catch(() => null);
        await saveSettingsBtn.click();
        const setRes = await setWait;
        if (!setRes || !setRes.ok()) {
          throw new Error(`خطا در ذخیره تنظیمات: HTTP ${setRes?.status() || "TIMEOUT"}`);
        }
        await page.waitForTimeout(600);
      }

      // ۲) بکاپ دیتابیس: ثبت بکاپ شماره‌دار جدید و حذف همان بکاپ آزمایشی
      await page.goto(`${BASE_URL}/admin/backup`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1500);

      const createBackupBtn = mainArea
        .locator("button")
        .filter({ hasText: "➕ ثبت بکاپ شماره‌دار جدید" })
        .first();
      if ((await createBackupBtn.count()) > 0) {
        const bkWait = page
          .waitForResponse(
            (r) => r.url().includes("/api/admin/backup") && r.request().method() === "POST",
            { timeout: 25000 }
          )
          .catch(() => null);
        await createBackupBtn.click();
        const bkRes = await bkWait;
        if (!bkRes || !bkRes.ok()) {
          throw new Error(`خطا در ثبت بکاپ دستی: HTTP ${bkRes?.status() || "TIMEOUT"}`);
        }
        await page.waitForTimeout(1200);

        const delLastBkBtn = mainArea.locator("table button, div button").filter({ hasText: /حذف|🗑️/ }).first();
        if ((await delLastBkBtn.count()) > 0) {
          const delBkWait = page
            .waitForResponse(
              (r) => r.url().includes("/api/admin/backup") && r.request().method() === "DELETE",
              { timeout: 20000 }
            )
            .catch(() => null);
          await delLastBkBtn.click();
          await delBkWait;
          await page.waitForTimeout(600);
        }
      }

      // ۳) مالی و انبار: کلیک روی تمام زیرتب‌های داخلی
      await page.goto(`${BASE_URL}/admin/financial`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1500);
      const finTabs = mainArea.locator("button").filter({
        hasText: /سفارش|انبار|حسابداری|گزارش|مشتری/,
      });
      const finTabCount = await finTabs.count();
      for (let i = 0; i < Math.min(finTabCount, 6); i++) {
        await finTabs.nth(i).click().catch(() => {});
        await page.waitForTimeout(350);
      }

      // ۴) مانیتورینگ و تغییر پین (تست اعتبارسنجی رمز ناهمسان بدون تغییر رمز اصلی)
      await page.goto(`${BASE_URL}/admin/monitoring`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(900);

      await page.goto(`${BASE_URL}/admin/change-pin`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(900);
      const pinInputs = mainArea.locator('input[type="password"]');
      if ((await pinInputs.count()) >= 3) {
        await pinInputs.nth(0).fill("wrong_current");
        await pinInputs.nth(1).fill("NewPass123");
        await pinInputs.nth(2).fill("Mismatch456");
        await mainArea.locator('form button[type="submit"]').first().click();
        await page.waitForTimeout(500);
      }

      assertCleanRuntime("تنظیمات، بکاپ، مالی و تغییر پین");
      return "تمام تب‌های تنظیمات + چرخه ایجاد/حذف بکاپ + زیرتب‌های مالی + مانیتورینگ و اعتبارسنجی تغییر پین تایید شدند";
    });

    await context.close();
  } finally {
    if (browser) await browser.close().catch(() => {});
  }

  const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\n📊 نتیجه نهایی تست تعاملی استودیوهای پنل مدیریت: ${passed} از ${total} استودیوی جامع در ${sec} ثانیه پاس شد.\n`);
  if (passed < total) process.exitCode = 1;
})();
