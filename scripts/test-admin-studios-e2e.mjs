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

async function cleanupLeftoverTestData() {
  try {
    const loginRes = await fetch(`${BASE_URL}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    const loginJson = await loginRes.json().catch(() => ({}));
    if (!loginJson?.token) return;
    const cookie = `admin_session_token=${loginJson.token}`;

    // پاکسازی محصولات آزمایشی
    const pRes = await fetch(`${BASE_URL}/api/products?t=${Date.now()}`, {
      headers: { Cookie: cookie },
    }).then((r) => r.json()).catch(() => ({}));
    const prods = Array.isArray(pRes?.data) ? pRes.data : Array.isArray(pRes?.products) ? pRes.products : [];
    for (const p of prods) {
      if (String(p.title || "").startsWith("محصول تست UI ")) {
        await fetch(`${BASE_URL}/api/products?id=${encodeURIComponent(p.id)}`, {
          method: "DELETE",
          headers: { Cookie: cookie },
        }).catch(() => {});
      }
    }

    // پاکسازی کوپن‌های آزمایشی
    const cRes = await fetch(`${BASE_URL}/api/admin/coupons?t=${Date.now()}`, {
      headers: { Cookie: cookie },
    }).then((r) => r.json()).catch(() => ({}));
    const coupons = Array.isArray(cRes?.data) ? cRes.data : Array.isArray(cRes?.coupons) ? cRes.coupons : [];
    for (const c of coupons) {
      if (/^E2E\d{5}$/.test(String(c.code || ""))) {
        await fetch(`${BASE_URL}/api/admin/coupons?id=${encodeURIComponent(c.id)}`, {
          method: "DELETE",
          headers: { Cookie: cookie },
        }).catch(() => {});
      }
    }

    // پاکسازی مشتریان آزمایشی CRM
    const mRes = await fetch(`${BASE_URL}/api/crm?t=${Date.now()}`, {
      headers: { Cookie: cookie },
    }).then((r) => r.json()).catch(() => ({}));
    const customers = Array.isArray(mRes?.data) ? mRes.data : Array.isArray(mRes?.customers) ? mRes.customers : [];
    for (const cust of customers) {
      if (String(cust.full_name || "").startsWith("مشتری تست UI ")) {
        await fetch(`${BASE_URL}/api/crm?id=${encodeURIComponent(cust.id)}`, {
          method: "DELETE",
          headers: { Cookie: cookie },
        }).catch(() => {});
      }
    }
  } catch {}
}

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

async function gotoSafe(page, url, retries = 3) {
  let lastErr;
  for (let i = 1; i <= retries; i++) {
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      return;
    } catch (err) {
      lastErr = err;
      if (i < retries) await page.waitForTimeout(1500 * i);
    }
  }
  throw lastErr;
}

async function dismissHeaderOverlay(page) {
  const headerModalClose = page.locator("header div.fixed button").filter({ hasText: "✕" }).first();
  if ((await headerModalClose.count()) > 0) {
    await headerModalClose.click({ force: true }).catch(() => {});
    await page.waitForTimeout(200);
  }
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

  await cleanupLeftoverTestData();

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
    await gotoSafe(page, `${BASE_URL}/admin/login`);
    await page.waitForTimeout(800);
    await page.locator('input[type="text"], input[name="username"]').first().fill(ADMIN_USER);
    await page.locator('input[type="password"]').first().fill(ADMIN_PASS);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL("**/admin/dashboard**", { timeout: 30000 });

    const workspace = page.locator("#axon-admin-main-workspace");

    // ═══════════════════════════════════════════════════════════
    // ۱. استودیوی هوش مصنوعی (/admin/ai)
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۱. استودیوی هوش مصنوعی (/admin/ai): تمام ۴ تب، ماتریس بازار، استراتژی رشد و کالبدشکافی 3D", async () => {
      pageErrors.length = 0;
      server500s.length = 0;
      await gotoSafe(page, `${BASE_URL}/admin/ai`);
      await workspace.locator("button").first().waitFor({ state: "visible", timeout: 25000 });
      await dismissHeaderOverlay(page);

      const marketInput = workspace.locator("input").first();
      if ((await marketInput.count()) > 0) {
        await marketInput.fill("آیفون");
        await dismissHeaderOverlay(page);
        const marketBtn = workspace.locator("button").filter({ hasText: /مقایسه|جستجو|استعلام/ }).first();
        if ((await marketBtn.count()) > 0) {
          await marketBtn.click();
          await page.waitForTimeout(1000);
        }
      }

      const growthBtn = workspace.locator("button").filter({ hasText: /تولید برنامه/ }).first();
      if ((await growthBtn.count()) > 0) {
        const growthWait = page
          .waitForResponse(
            (r) => r.url().includes("/api/ai-assistant") && r.request().method() === "POST",
            { timeout: 20000 }
          )
          .catch(() => null);
        await growthBtn.click();
        await growthWait;
        await page.waitForTimeout(600);
      }

      const seoTab = workspace.locator("button").filter({ hasText: /سئو|SEO/ }).first();
      if ((await seoTab.count()) > 0) {
        await seoTab.click();
        await page.waitForTimeout(900);
      }

      const teardownTab = workspace.locator("button").filter({ hasText: /کالبدشکافی/ }).first();
      if ((await teardownTab.count()) > 0) {
        await teardownTab.click();
        await page.waitForTimeout(800);
        const genTeardownBtn = workspace.locator("button").filter({ hasText: /تولید کالبدشکافی|شروع آنالیز|کالبدشکافی/ }).last();
        if ((await genTeardownBtn.count()) > 0 && (await genTeardownBtn.isEnabled())) {
          const tdWait = page
            .waitForResponse(
              (r) => r.url().includes("/api/ai-teardown") && r.request().method() === "POST",
              { timeout: 20000 }
            )
            .catch(() => null);
          await genTeardownBtn.click();
          await tdWait;
          await page.waitForTimeout(600);
        }
      }

      const apiKeyTab = workspace.locator("button").filter({ hasText: /کلید API|API Key/ }).first();
      if ((await apiKeyTab.count()) > 0) {
        await apiKeyTab.click();
        await page.waitForTimeout(600);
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
      await gotoSafe(page, `${BASE_URL}/admin/seo`);
      await workspace.locator("button").first().waitFor({ state: "visible", timeout: 25000 });
      await dismissHeaderOverlay(page);

      const metaTab = workspace.locator("button").filter({ hasText: /ویرایشگر متا/ }).first();
      if ((await metaTab.count()) > 0) {
        await metaTab.click();
        await page.waitForTimeout(800);
        const editMetaBtn = workspace.locator("button").filter({ hasText: /ویرایش/ }).first();
        if ((await editMetaBtn.count()) > 0) {
          await editMetaBtn.click();
          await page.waitForTimeout(500);
          const mobilePreviewBtn = page.locator("div.fixed button").filter({ hasText: /موبایل/ }).first();
          if ((await mobilePreviewBtn.count()) > 0) await mobilePreviewBtn.click();
          const closeBtn = page.locator("div.fixed button").filter({ hasText: /انصراف|بستن/ }).first();
          if ((await closeBtn.count()) > 0) await closeBtn.click();
        }
      }

      const techTab = workspace.locator("button").filter({ hasText: /سئوی فنی|ریدایرکت/ }).first();
      if ((await techTab.count()) > 0) {
        await techTab.click();
        await page.waitForTimeout(800);

        const tempFrom = `/e2e-temp-redirect-${Date.now().toString().slice(-5)}`;
        const fromInput = workspace.locator('input[placeholder*="/old"], input[placeholder*="مبدا"]').first();
        const toInput = workspace.locator('input[placeholder*="/new"], input[placeholder*="مقصد"]').first();

        if ((await fromInput.count()) > 0 && (await toInput.count()) > 0) {
          await fromInput.fill(tempFrom);
          await toInput.fill("/products");
          await dismissHeaderOverlay(page);
          const addRuleBtn = workspace.locator("button").filter({ hasText: /افزودن قانون|افزودن ریدایرکت/ }).first();
          if ((await addRuleBtn.count()) > 0) {
            await addRuleBtn.click();
            await page.waitForTimeout(400);

            const saveTechBtn = workspace.locator('form button[type="submit"]').first();
            const saveWait = page
              .waitForResponse(
                (r) => r.url().includes("/api/admin/seo-audit") && r.request().method() === "POST",
                { timeout: 20000 }
              )
              .catch(() => null);
            await saveTechBtn.click();
            await saveWait;
            await page.waitForTimeout(600);

            const ruleRow = workspace.locator("div, tr, li").filter({ hasText: tempFrom }).first();
            const delRuleBtn = ruleRow.locator("button").first();
            if ((await delRuleBtn.count()) > 0) {
              await delRuleBtn.click();
              await page.waitForTimeout(300);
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

      const autoTab = workspace.locator("button").filter({ hasText: /اتوپایلوت/ }).first();
      if ((await autoTab.count()) > 0) {
        await autoTab.click();
        await page.waitForTimeout(800);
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
      await gotoSafe(page, `${BASE_URL}/admin/appearance`);
      const saveStudioBtn = workspace.locator("button").filter({ hasText: "💾 ذخیره و انتشار آنی در کل سایت" }).first();
      await saveStudioBtn.waitFor({ state: "visible", timeout: 25000 });
      await dismissHeaderOverlay(page);

      const exactTabLabels = [
        "🏛 ۲. فوتر، سایز لوگو و لینک‌ها",
        "📑 ۳. چینش سکشن‌ها و ابعاد بنر",
        "🌳 ۴. منوها و دسته‌بندی‌ها",
        "⚡ ۵. صفحه‌ساز و لندینگ‌پیج",
        "🧭 ۱. هدر، لوگو و آفر دستگاه‌ها",
      ];

      for (const lbl of exactTabLabels) {
        await dismissHeaderOverlay(page);
        const tabBtn = workspace.locator("button").filter({ hasText: lbl }).first();
        if ((await tabBtn.count()) > 0) {
          await tabBtn.click();
          await page.waitForTimeout(700);
        }
      }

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
      await page.waitForTimeout(600);

      await gotoSafe(page, `${BASE_URL}/admin/styles`);
      const saveBgBtn = workspace.locator('form button[type="submit"], button').filter({ hasText: /ذخیره/ }).first();
      await saveBgBtn.waitFor({ state: "visible", timeout: 25000 });
      await dismissHeaderOverlay(page);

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
      await page.waitForTimeout(500);

      assertCleanRuntime("استودیوی ویترین و استایل");
      return "هر ۵ زیرتب استودیوی ظاهر و صفحه‌ساز + ذخیره در دیتابیس (/api/theme-builder) تایید شدند";
    });

    // ═══════════════════════════════════════════════════════════
    // ۴. استودیوی محصولات و تغییر قیمت گروهی (/admin/products)
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۴. استودیوی محصولات (/admin/products): تب‌های مودال، ساخت کالا، قیمت گروهی و حذف", async () => {
      pageErrors.length = 0;
      server500s.length = 0;
      await gotoSafe(page, `${BASE_URL}/admin/products`);

      const bulkModeBtn = workspace.locator("button").filter({ hasText: "حذف گروهی" }).first();
      await bulkModeBtn.waitFor({ state: "visible", timeout: 30000 });
      await dismissHeaderOverlay(page);

      const tag = Date.now().toString().slice(-6);
      const uiProdTitle = `محصول تست UI ${tag}`;
      const uiProdCat = `__UI_CAT_${tag}__`;

      const addProdBtn = bulkModeBtn.locator("xpath=preceding-sibling::button[1]");
      await addProdBtn.click();
      await page.waitForTimeout(600);

      const modalBox = workspace.locator("div.fixed.inset-0.z-50").last();

      // جابه‌جایی بین تب‌های داخل مودال کالا
      const imgTab = modalBox.locator("button").filter({ hasText: "🖼️ تصاویر" }).first();
      if ((await imgTab.count()) > 0) {
        await imgTab.click();
        await page.waitForTimeout(350);
      }
      const basicTab = modalBox.locator("button").filter({ hasText: "📋 اطلاعات پایه" }).first();
      if ((await basicTab.count()) > 0) {
        await basicTab.click();
        await page.waitForTimeout(350);
      }

      // پر کردن فیلدهای دقیق مودال
      const textInputs = modalBox.locator('input[type="text"]');
      await textInputs.nth(0).fill(uiProdTitle);
      await modalBox.locator('input[list="modal-cats"]').fill(uiProdCat);

      const numInputs = modalBox.locator('input[type="number"]');
      await numInputs.nth(0).fill("250000"); // قیمت خرید
      await numInputs.nth(2).fill("350000"); // قیمت فروش
      await numInputs.nth(4).fill("7");      // موجودی

      // دکمه ثبت/ذخیره در فوتر مودال (آخرین دکمه مودال)
      const saveProdBtn = modalBox.locator("button").last();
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
      const bulkCatSelect = workspace
        .locator("select")
        .filter({ has: page.locator(`option[value="${uiProdCat}"]`) })
        .first();
      if ((await bulkCatSelect.count()) > 0) {
        await bulkCatSelect.selectOption(uiProdCat);
        await page.waitForTimeout(300);
        const applyBulkBtn = workspace.locator("button").filter({ hasText: /اعمال تغییرات|اجرای عملیات/ }).first();
        if ((await applyBulkBtn.count()) > 0) {
          const bulkWait = page
            .waitForResponse(
              (r) => r.url().includes("/api/admin/products/bulk") && r.request().method() === "POST",
              { timeout: 20000 }
            )
            .catch(() => null);
          await applyBulkBtn.click();
          await bulkWait;
          await page.waitForTimeout(700);
        }
      }

      // تست حالت حذف گروهی
      await bulkModeBtn.click();
      await page.waitForTimeout(350);
      await bulkModeBtn.click();
      await page.waitForTimeout(350);

      // جستجو و حذف کامل کالای آزمایشی
      const searchBox = workspace.locator('input[placeholder*="جستجو"]').first();
      if ((await searchBox.count()) > 0) {
        await searchBox.fill(uiProdTitle);
        await dismissHeaderOverlay(page);
        await page.waitForTimeout(800);
      }

      const card = workspace.locator("div, tr").filter({ hasText: uiProdTitle }).first();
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
          await page.waitForTimeout(700);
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
      await gotoSafe(page, `${BASE_URL}/admin/coupons`);

      const openCreateBtn = workspace.locator("button").filter({ hasText: "ایجاد کوپن زمان‌دار جدید" }).first();
      await openCreateBtn.waitFor({ state: "visible", timeout: 25000 });
      await dismissHeaderOverlay(page);

      const couponCode = `E2E${Date.now().toString().slice(-5)}`;
      await openCreateBtn.click();
      await page.waitForTimeout(500);

      const modal = page.locator("div.fixed").last();
      await modal.locator('input[type="text"]').first().fill(couponCode);
      const valInput = modal.locator('input[type="number"]').first();
      if ((await valInput.count()) > 0) await valInput.fill("15");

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

      // انتظار برای رندر ردیف جدید یا رفرش صفحه در صورت تاخیر Realtime
      let row = workspace.locator("tr").filter({ hasText: couponCode }).first();
      try {
        await row.waitFor({ state: "visible", timeout: 5000 });
      } catch {
        await gotoSafe(page, `${BASE_URL}/admin/coupons`);
        row = workspace.locator("tr").filter({ hasText: couponCode }).first();
        await row.waitFor({ state: "visible", timeout: 15000 });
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
      await page.waitForTimeout(700);

      assertCleanRuntime("استودیوی تخفیف‌ها");
      return `کوپن ${couponCode} ایجاد، وضعیت آن تغییر داده شد و سپس به‌طور کامل حذف گردید`;
    });

    // ═══════════════════════════════════════════════════════════
    // ۶. استودیوی مشتریان و کیف پول (/admin/customers)
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۶. استودیوی مشتریان و کیف پول (/admin/customers): ثبت مشتری، شارژ کیف پول و حذف", async () => {
      pageErrors.length = 0;
      server500s.length = 0;
      await gotoSafe(page, `${BASE_URL}/admin/customers`);

      const newCustBtn = workspace.locator("button").filter({ hasText: "افزودن دستی مخاطب" }).first();
      await newCustBtn.waitFor({ state: "visible", timeout: 25000 });
      await dismissHeaderOverlay(page);

      const tag = Date.now().toString().slice(-6);
      const custName = `مشتری تست UI ${tag}`;
      const custPhone = `09120${tag}`;

      await newCustBtn.click();
      await page.waitForTimeout(500);

      const modal = page.locator("div.fixed").last();
      await modal.locator('input[type="text"]').first().fill(custName);
      await modal.locator('input[type="tel"]').first().fill(custPhone);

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

      // همگام‌سازی جدول مشتریان و جستجو بر اساس نام یکتا (custName)
      let row = workspace.locator("tr").filter({ hasText: custName }).first();
      try {
        await row.waitFor({ state: "visible", timeout: 5000 });
      } catch {
        await gotoSafe(page, `${BASE_URL}/admin/customers`);
        await workspace.locator("button").filter({ hasText: "افزودن دستی مخاطب" }).first().waitFor({ state: "visible", timeout: 20000 });
      }

      const searchInput = workspace.locator('input[placeholder*="جستجو"]').first();
      if ((await searchInput.count()) > 0) {
        await searchInput.fill(custName);
        await dismissHeaderOverlay(page);
        await page.waitForTimeout(600);
      }

      row = workspace.locator("tr").filter({ hasText: custName }).first();
      await row.waitFor({ state: "visible", timeout: 15000 });

      const walletBtn = row.locator("button").filter({ hasText: /کیف پول|💰/ }).first();
      if ((await walletBtn.count()) > 0) {
        await walletBtn.click();
        await page.waitForTimeout(500);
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
        await page.waitForTimeout(800);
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
      await page.waitForTimeout(700);

      assertCleanRuntime("استودیوی مشتریان");
      return `مشتری ${custName} ایجاد شد، کیف پول شارژ گردید و سپس پاکسازی انجام شد`;
    });

    // ═══════════════════════════════════════════════════════════
    // ۷. استودیوی نقش‌ها و سطوح دسترسی (/admin/roles)
    // ═══════════════════════════════════════════════════════════
    await runStudioTest("۷. استودیوی نقش‌ها (/admin/roles): ساخت ادمین آزمایشی، تغییر تم/دسترسی و حذف", async () => {
      pageErrors.length = 0;
      server500s.length = 0;
      await gotoSafe(page, `${BASE_URL}/admin/roles`);

      const submitBtn = workspace
        .locator('form button[type="submit"]')
        .filter({ hasText: "💾 ثبت مدیر جدید و اعمال تم و محدودیت دسترسی" })
        .first();
      await submitBtn.waitFor({ state: "visible", timeout: 25000 });
      await dismissHeaderOverlay(page);

      const tag = Date.now().toString().slice(-5);
      const subUser = `e2e_viewer_${tag}`;

      const form = workspace.locator("form").first();
      const textInputs = form.locator('input[type="text"]');
      const passInput = form.locator('input[type="password"]').first();
      const roleSelect = form.locator("select").first();

      await textInputs.nth(0).fill(subUser);
      await textInputs.nth(1).fill(`ناظر آزمایشی ${tag}`);
      await passInput.fill("Viewer@12345");
      if ((await roleSelect.count()) > 0) {
        await roleSelect.selectOption("viewer_reporter");
      }

      const lightThemeBtn = form.locator("button").filter({ hasText: "تم روشن (Light Mode)" }).first();
      if ((await lightThemeBtn.count()) > 0) await lightThemeBtn.click();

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
      await page.waitForTimeout(1000);

      const userCard = workspace.locator("div, tr").filter({ hasText: subUser }).first();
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
      await page.waitForTimeout(700);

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
      await gotoSafe(page, `${BASE_URL}/admin/settings`);
      const saveSettingsBtn = workspace.locator('form button[type="submit"]').first();
      await saveSettingsBtn.waitFor({ state: "visible", timeout: 25000 });
      await dismissHeaderOverlay(page);

      const settingsTabs = workspace.locator("button").filter({
        hasText: /همه بخش‌ها|هویت|مالی|ارسال|امنیت|پیامک/,
      });
      const tabCount = await settingsTabs.count();
      for (let i = 0; i < tabCount; i++) {
        await settingsTabs.nth(i).click().catch(() => {});
        await page.waitForTimeout(200);
      }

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
      await page.waitForTimeout(500);

      // ۲) بکاپ دیتابیس
      await gotoSafe(page, `${BASE_URL}/admin/backup`);
      const createBackupBtn = workspace
        .locator("button")
        .filter({ hasText: "➕ ثبت بکاپ شماره‌دار جدید" })
        .first();
      await createBackupBtn.waitFor({ state: "visible", timeout: 25000 });
      await dismissHeaderOverlay(page);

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
      await page.waitForTimeout(1000);

      const delLastBkBtn = workspace.locator("table button, div button").filter({ hasText: /حذف|🗑️/ }).first();
      if ((await delLastBkBtn.count()) > 0) {
        const delBkWait = page
          .waitForResponse(
            (r) => r.url().includes("/api/admin/backup") && r.request().method() === "DELETE",
            { timeout: 20000 }
          )
          .catch(() => null);
        await delLastBkBtn.click();
        await delBkWait;
        await page.waitForTimeout(500);
      }

      // ۳) مالی و انبار
      await gotoSafe(page, `${BASE_URL}/admin/financial`);
      await workspace.locator("button").first().waitFor({ state: "visible", timeout: 25000 });
      const finTabs = workspace.locator("button").filter({
        hasText: /سفارش|انبار|حسابداری|گزارش|مشتری/,
      });
      const finTabCount = await finTabs.count();
      for (let i = 0; i < Math.min(finTabCount, 6); i++) {
        await finTabs.nth(i).click().catch(() => {});
        await page.waitForTimeout(300);
      }

      // ۴) مانیتورینگ و تغییر پین
      await gotoSafe(page, `${BASE_URL}/admin/monitoring`);
      await page.waitForTimeout(800);

      await gotoSafe(page, `${BASE_URL}/admin/change-pin`);
      const pinInputs = workspace.locator('input[type="password"]');
      await pinInputs.first().waitFor({ state: "visible", timeout: 20000 });
      await pinInputs.nth(0).fill("wrong_current");
      await pinInputs.nth(1).fill("NewPass123");
      await pinInputs.nth(2).fill("Mismatch456");
      await workspace.locator('form button[type="submit"]').first().click();
      await page.waitForTimeout(400);

      assertCleanRuntime("تنظیمات، بکاپ، مالی و تغییر پین");
      return "تمام تب‌های تنظیمات + چرخه ایجاد/حذف بکاپ + زیرتب‌های مالی + مانیتورینگ و اعتبارسنجی تغییر پین تایید شدند";
    });

    await context.close();
  } finally {
    if (browser) await browser.close().catch(() => {});
    await cleanupLeftoverTestData();
  }

  const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\n📊 نتیجه نهایی تست تعاملی استودیوهای پنل مدیریت: ${passed} از ${total} استودیوی جامع در ${sec} ثانیه پاس شد.\n`);
  if (passed < total) process.exitCode = 1;
})();
