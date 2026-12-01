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
  console.log(`\n🔍 شروع تست عمیق مرورگر واقعی (تمام صفحات عمومی، صفحه کالا و ۲۴ ماژول پنل مدیریت) روی ${BASE_URL} ...\n`);

  if (!ADMIN_PASS) {
    console.error(
      '❌ رمز ادمین مشخص نشده است. دستور اجرا:\n   set "E2E_ADMIN_PASSWORD=رمز_شما"&& node scripts/test-ui-deep.mjs https://axoncore.ir\n'
    );
    process.exit(1);
  }

  let browser;
  let passed = 0;
  let total = 0;

  async function runStep(name, fn) {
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
      viewport: { width: 1440, height: 900 },
      locale: "fa-IR",
    });
    const page = await context.newPage();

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

    // ═══════════════════════════════════════════════════════════
    // بخش ۱: بررسی تمام صفحات عمومی فروشگاه در مرورگر واقعی
    // ═══════════════════════════════════════════════════════════
    console.log("━━━ بخش ۱: رندر و سلامت صفحات عمومی فروشگاه ━━━");

    await runStep("۱. رندر صفحات /about، /track، /account و /login بدون خطای Runtime", async () => {
      const publicRoutes = ["/about", "/track", "/account", "/login"];
      for (const route of publicRoutes) {
        pageErrors.length = 0;
        server500s.length = 0;
        const res = await page.goto(`${BASE_URL}${route}`, {
          waitUntil: "domcontentloaded",
          timeout: 45000,
        });
        await page.waitForTimeout(1000);
        const bodyText = await page.evaluate(() => document.body.innerText || "");
        if (!res || res.status() >= 500 || bodyText.includes("Application error")) {
          throw new Error(`خطای رندر در مسیر ${route}`);
        }
        if (pageErrors.length > 0) {
          throw new Error(`خطای جاوااسکریپت در ${route}: ${pageErrors[0]}`);
        }
      }
      return "هر ۴ صفحه عمومی با موفقیت کامل و بدون خطای کنسول رندر شدند";
    });

    await runStep("۲. باز کردن صفحه اختصاصی کالا (/products/[id])، مجله وبلاگ (/blog) و رادار اخبار (/news)", async () => {
      // ۱) بررسی صفحه اختصاصی اولین محصول کاتالوگ
      const prodsRes = await fetch(`${BASE_URL}/api/products`).then((r) => r.json()).catch(() => ({}));
      const prodList = Array.isArray(prodsRes?.data)
        ? prodsRes.data
        : Array.isArray(prodsRes?.products)
        ? prodsRes.products
        : [];
      let visitedProduct = false;
      if (prodList.length > 0 && prodList[0].id) {
        pageErrors.length = 0;
        const pRes = await page.goto(`${BASE_URL}/products/${encodeURIComponent(prodList[0].id)}`, {
          waitUntil: "domcontentloaded",
          timeout: 45000,
        });
        await page.waitForTimeout(1200);
        if (!pRes || pRes.status() >= 500 || pageErrors.length > 0) {
          throw new Error(`خطا در رندر صفحه جزئیات کالا: ${pageErrors[0] || pRes?.status()}`);
        }
        visitedProduct = true;
      }

      // ۲) بررسی مجله وبلاگ
      await page.goto(`${BASE_URL}/blog`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1000);
      const blogLink = page.locator('a[href^="/blog/"]').first();
      let visitedBlogDetail = false;
      if ((await blogLink.count()) > 0) {
        const href = await blogLink.getAttribute("href");
        if (href) {
          await page.goto(`${BASE_URL}${href}`, {
            waitUntil: "domcontentloaded",
            timeout: 45000,
          });
          await page.waitForTimeout(800);
          visitedBlogDetail = true;
        }
      }

      // ۳) بررسی رادار اخبار
      await page.goto(`${BASE_URL}/news`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1000);
      const newsLink = page.locator('a[href^="/news/"]').first();
      let visitedNewsDetail = false;
      if ((await newsLink.count()) > 0) {
        const href = await newsLink.getAttribute("href");
        if (href) {
          await page.goto(`${BASE_URL}${href}`, {
            waitUntil: "domcontentloaded",
            timeout: 45000,
          });
          await page.waitForTimeout(800);
          visitedNewsDetail = true;
        }
      }

      return `صفحات داینامیک بررسی شدند (جزئیات کالا: ${visitedProduct ? "✓" : "ندارد"} • مقاله: ${visitedBlogDetail ? "✓" : "ندارد"} • خبر: ${visitedNewsDetail ? "✓" : "ندارد"})`;
    });

    await runStep("۳. پر کردن و ارسال واقعی فرم تماس با ما (/contact) در مرورگر", async () => {
      await page.goto(`${BASE_URL}/contact`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1200);

      const marker = `UI_CONTACT_${Date.now().toString().slice(-6)}`;
      const contactForm = page
        .locator("form")
        .filter({ has: page.locator('input[type="tel"]') })
        .first();

      if ((await contactForm.count()) === 0) {
        throw new Error("فرم ارسال تیکت در صفحه /contact یافت نشد");
      }

      const textInputs = contactForm.locator('input[type="text"]');
      const phoneInput = contactForm.locator('input[type="tel"]').first();
      const textarea = contactForm.locator("textarea").first();

      await textInputs.nth(0).fill("تست مرورگر کاربر");
      await phoneInput.fill("09120005544");
      if ((await textInputs.count()) >= 2) {
        await textInputs.nth(1).fill("بررسی عملکرد فرم تماس");
      }
      await textarea.fill(`پیام تست گرافیکی مرورگر (${marker})`);

      const submitBtn = contactForm.locator('button[type="submit"]').first();
      const responsePromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/contact") &&
          res.request().method() === "POST",
        { timeout: 25000 }
      );

      await submitBtn.click();
      const apiRes = await responsePromise;
      await page.waitForTimeout(800);

      const pageContent = await page.evaluate(() => document.body.innerText || "");
      if (!apiRes.ok() || !pageContent.includes("تیکت شما با موفقیت ثبت شد")) {
        throw new Error(
          `تاییدیه ثبت تیکت نمایش داده نشد (HTTP ${apiRes.status()})`
        );
      }

      // پاکسازی پیام آزمایشی از دیتابیس از طریق API ادمین
      const loginRes = await fetch(`${BASE_URL}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
      });
      const loginJson = await loginRes.json();
      if (loginJson?.token) {
        const cookie = `admin_session_token=${loginJson.token}`;
        const listRes = await fetch(`${BASE_URL}/api/contact`, {
          headers: { Cookie: cookie },
        });
        const listJson = await listRes.json();
        const found = (listJson?.data || []).find((m) =>
          String(m.message || "").includes(marker)
        );
        if (found?.id) {
          await fetch(`${BASE_URL}/api/contact?id=${encodeURIComponent(found.id)}`, {
            method: "DELETE",
            headers: { Cookie: cookie },
          });
        }
      }

      return "فرم تماس در مرورگر واقعی ارسال شد، پیام «تیکت شما با موفقیت ثبت شد» نمایش یافت و رکورد پاکسازی شد";
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۲: بررسی تمام ۲۴ ماژول پنل مدیریت در مرورگر واقعی
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۲: باز کردن و بررسی تک‌تک ۲۴ ماژول پنل مدیریت ━━━");

    await runStep("۴. ورود گرافیکی به پنل مدیریت و بررسی سلامت ۱۱ ماژول اول (فروش، انبار و مشتریان)", async () => {
      await page.goto(`${BASE_URL}/admin/login`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(1000);

      const userInput = page.locator('input[type="text"], input[name="username"]').first();
      const passInput = page.locator('input[type="password"]').first();
      await userInput.fill(ADMIN_USER);
      await passInput.fill(ADMIN_PASS);
      await page.locator('button[type="submit"]').first().click();
      await page.waitForURL("**/admin/dashboard**", { timeout: 25000 });

      const batch1 = [
        "/admin/dashboard",
        "/admin/products",
        "/admin/orders",
        "/admin/financial",
        "/admin/inventory",
        "/admin/customers",
        "/admin/coupons",
        "/admin/banners",
        "/admin/messages",
        "/admin/reviews",
        "/admin/reports",
      ];

      for (const route of batch1) {
        pageErrors.length = 0;
        server500s.length = 0;
        await page.goto(`${BASE_URL}${route}`, {
          waitUntil: "domcontentloaded",
          timeout: 45000,
        });
        await page.waitForTimeout(1200);

        if (page.url().includes("/admin/login")) {
          throw new Error(`نشست ادمین در مسیر ${route} قطع شد`);
        }
        const txt = await page.evaluate(() => document.body.innerText || "");
        if (txt.includes("Application error") || txt.includes("Unhandled Runtime Error")) {
          throw new Error(`خطای رندر React در صفحه ${route}`);
        }
        if (pageErrors.length > 0) {
          throw new Error(`خطای کنسول در ${route}: ${pageErrors[0]}`);
        }
        if (server500s.length > 0) {
          throw new Error(`خطای سرور 500 در ${route}: ${server500s[0]}`);
        }
      }

      return "هر ۱۱ ماژول عملیاتی پنل بدون خطای کنسول و بدون خطای سرور بارگذاری شدند";
    });

    await runStep("۵. بررسی سلامت ۱۳ ماژول دوم پنل (هوش مصنوعی، سئو، طراحی، نقش‌ها، بکاپ و مانیتورینگ)", async () => {
      const batch2 = [
        "/admin/ai",
        "/admin/seo",
        "/admin/blog",
        "/admin/news",
        "/admin/pages",
        "/admin/menu",
        "/admin/appearance",
        "/admin/styles",
        "/admin/roles",
        "/admin/settings",
        "/admin/backup",
        "/admin/audit-logs",
        "/admin/monitoring",
      ];

      for (const route of batch2) {
        pageErrors.length = 0;
        server500s.length = 0;
        await page.goto(`${BASE_URL}${route}`, {
          waitUntil: "domcontentloaded",
          timeout: 45000,
        });
        await page.waitForTimeout(1200);

        if (page.url().includes("/admin/login")) {
          throw new Error(`نشست ادمین در مسیر ${route} قطع شد`);
        }
        const txt = await page.evaluate(() => document.body.innerText || "");
        if (txt.includes("Application error") || txt.includes("Unhandled Runtime Error")) {
          throw new Error(`خطای رندر React در صفحه ${route}`);
        }
        if (pageErrors.length > 0) {
          throw new Error(`خطای کنسول در ${route}: ${pageErrors[0]}`);
        }
        if (server500s.length > 0) {
          throw new Error(`خطای سرور 500 در ${route}: ${server500s[0]}`);
        }
      }

      return "هر ۱۳ ماژول مدیریتی و فنی بدون کوچک‌ترین خطای UI یا API بارگذاری شدند";
    });

    await context.close();
  } finally {
    if (browser) await browser.close().catch(() => {});
  }

  const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\n📊 نتیجه نهایی تست عمیق مرورگر واقعی: ${passed} از ${total} سناریو در ${sec} ثانیه پاس شد.\n`);
  if (passed < total) process.exitCode = 1;
})();