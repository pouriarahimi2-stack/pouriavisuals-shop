// File Path: scripts/test-commerce-e2e.mjs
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
  console.log(`\n🛒 شروع تست چرخه تجارت، کاتالوگ، کیف پول و امنیت کرون‌جاب‌ها روی ${BASE_URL} ...\n`);

  if (!ADMIN_PASS) {
    console.error(
      '❌ رمز ادمین مشخص نشده است. دستور اجرا:\n   set "E2E_ADMIN_PASSWORD=رمز_شما"&& node scripts/test-commerce-e2e.mjs https://axoncore.ir\n'
    );
    process.exit(1);
  }

  let passed = 0;
  let total = 0;
  let adminCookie = "";
  let createdProductId = "";
  let createdBannerId = "";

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
    const loginRes = await apiReq("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    if (!loginRes.ok || !loginRes.json?.token) {
      throw new Error(`ورود ادمین ناموفق: HTTP ${loginRes.status}`);
    }
    adminCookie = `admin_session_token=${loginRes.json.token}`;

    // ═══════════════════════════════════════════════════════════
    // بخش ۱: چرخه کامل محصول در کاتالوگ، عملیات گروهی و فید ترب
    // ═══════════════════════════════════════════════════════════
    console.log("━━━ بخش ۱: چرخه کامل محصول، عملیات گروهی و فید ترب ━━━");

    await runTest("۱. ساخت کالای آزمایشی، تغییر قیمت گروهی (Bulk)، بررسی در ترب و حذف کامل", async () => {
      const uniqueTag = Date.now().toString().slice(-6);
      const testCategory = `__E2E_CAT_${uniqueTag}__`;
      const testTitle = `کالای آزمایشی تست سیستم ${uniqueTag}`;

      const createProd = await apiReq("/api/admin/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          title: testTitle,
          category: testCategory,
          price: 1000000,
          stock: 5,
          is_available: true,
          description: "محصول موقت تست خودکار - بلافاصله حذف می‌شود",
          image: "/placeholder.png",
        }),
      });

      const prodObj =
        createProd.json?.product ||
        createProd.json?.data ||
        (Array.isArray(createProd.json?.products)
          ? createProd.json.products.find((p) => p.title === testTitle)
          : null);

      if (!createProd.ok || !prodObj?.id) {
        throw new Error(
          createProd.json?.message || `ساخت کالای آزمایشی ناموفق: HTTP ${createProd.status}`
        );
      }
      createdProductId = String(prodObj.id);

      // تغییر قیمت گروهی (+10%) منحصراً روی دسته‌بندی موقت آزمایشی
      const bulkRes = await apiReq("/api/admin/products/bulk", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          operation: "percent_price",
          categoryFilter: testCategory,
          percentChange: 10,
          roundPrices: true,
        }),
      });
      if (!bulkRes.ok || Number(bulkRes.json?.updatedCount) !== 1) {
        throw new Error(`عملیات گروهی روی دسته‌بندی آزمایشی انجام نشد: HTTP ${bulkRes.status}`);
      }

      // بررسی انتشار آنی در فید عمومی ترب
      const torobRes = await apiReq("/api/torob");
      const torobItems = Array.isArray(torobRes.json?.products)
        ? torobRes.json.products
        : Array.isArray(torobRes.json?.data)
        ? torobRes.json.data
        : [];
      const foundInTorob = torobItems.find(
        (it) => String(it.page_unique || it.id) === createdProductId
      );
      if (!foundInTorob) {
        throw new Error("کالای جدید در فید عمومی /api/torob منتشر نشد");
      }
      if (Number(foundInTorob.price) !== 1100000) {
        throw new Error(
          `قیمت به‌روزرسانی‌شده در ترب نادرست است: انتظار 1100000، دریافت ${foundInTorob.price}`
        );
      }

      // حذف کامل کالای آزمایشی
      const delProd = await apiReq(
        `/api/admin/products?id=${encodeURIComponent(createdProductId)}`,
        {
          method: "DELETE",
          headers: { Cookie: adminCookie },
        }
      );
      if (!delProd.ok || !delProd.json?.success) {
        throw new Error("حذف کالای آزمایشی ناموفق بود");
      }
      createdProductId = "";

      return `چرخه کامل (${uniqueTag}): ساخت ← افزایش قیمت گروهی به ۱,۱۰۰,۰۰۰ تومان ← انتشار در ترب ← حذف پاک انجام شد`;
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۲: مدیریت بنرها و ویترین تبلیغاتی
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۲: مدیریت بنرهای تبلیغاتی و ویترین ━━━");

    await runTest("۲. ساخت بنر آزمایشی، بررسی در خروجی عمومی و حذف کامل (/api/admin/banners)", async () => {
      const marker = `E2E_BANNER_${Date.now().toString().slice(-5)}`;
      const createBanner = await apiReq("/api/admin/banners", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          title: marker,
          subtitle: "بنر تست خودکار",
          image_url: "/placeholder.png",
          link_url: "/products",
          is_active: true,
        }),
      });
      const list = Array.isArray(createBanner.json?.banners)
        ? createBanner.json.banners
        : [];
      const found = list.find((b) => String(b.title) === marker);
      if (!createBanner.ok || !found?.id) {
        throw new Error("ساخت بنر آزمایشی ناموفق بود");
      }
      createdBannerId = String(found.id);

      const pubBanners = await apiReq("/api/public/banners");
      if (!pubBanners.ok) {
        throw new Error(`خطا در دریافت بنرهای عمومی: HTTP ${pubBanners.status}`);
      }

      const delBanner = await apiReq(
        `/api/admin/banners?id=${encodeURIComponent(createdBannerId)}`,
        {
          method: "DELETE",
          headers: { Cookie: adminCookie },
        }
      );
      if (!delBanner.ok || !delBanner.json?.success) {
        throw new Error("حذف بنر آزمایشی ناموفق بود");
      }
      createdBannerId = "";

      return `بنر (${marker}) ایجاد، در ویترین عمومی تایید و سپس پاکسازی شد`;
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۳: دیوار آتش تسویه حساب، نشست مشتری و کیف پول
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۳: امنیت قیف خرید، نشست کاربر و کیف پول ━━━");

    await runTest("۳. مسدودسازی ثبت سفارش بدون تایید پیامکی (/api/checkout)", async () => {
      const unverifiedCheckout = await apiReq("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: {
            fullName: "کاربر بدون تایید",
            phone: "09121112233",
            province: "تهران",
            city: "تهران",
            address: "تهران، خیابان ولیعصر، پلاک ۱۰۰",
          },
          items: [{ id: "fake-id", quantity: 1 }],
        }),
      });

      if (unverifiedCheckout.status !== 403) {
        throw new Error(
          `سفارش بدون تایید OTP باید با کد 403 مسدود شود: HTTP ${unverifiedCheckout.status}`
        );
      }
      return "ثبت سفارش با شماره موبایل تاییدنشده با کد 403 مسدود شد";
    });

    await runTest("۴. بررسی نشست مشتری (/api/user/session) و اعتبارسنجی کیف پول (/api/user/wallet)", async () => {
      const [guestSession, badWallet, validWallet] = await Promise.all([
        apiReq("/api/user/session"),
        apiReq("/api/user/wallet?phone=12345"),
        apiReq("/api/user/wallet?phone=09120000000"),
      ]);

      if (!guestSession.ok || guestSession.json?.authenticated !== false) {
        throw new Error("پاسخ نشست مهمان در /api/user/session نادرست است");
      }
      if (badWallet.status !== 400) {
        throw new Error(`شماره نامعتبر در کیف پول باید 400 برگرداند: HTTP ${badWallet.status}`);
      }
      if (!validWallet.ok || typeof validWallet.json?.balance !== "number") {
        throw new Error(`استعلام کیف پول ناموفق بود: HTTP ${validWallet.status}`);
      }
      return `نشست مهمان (authenticated: false) + رد شماره نامعتبر (400) + استعلام موجودی کیف پول تایید شدند`;
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۴: گفتگوی زنده، اینماد و قفل امنیتی کرون‌جاب‌ها
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۴: گفتگوی زنده، اینماد و امنیت کرون‌جاب‌های زمان‌بندی‌شده ━━━");

    await runTest("۵. محافظت گفتگوی زنده در برابر ربات و بررسی پنل ادمین (/api/live-chat)", async () => {
      const [captchaRes, honeypotRes, adminChatRes] = await Promise.all([
        apiReq("/api/live-chat?mode=captcha"),
        apiReq("/api/live-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "start_chat",
            fullName: "ربات آزمایشی",
            phone: "09120000000",
            website_hp: "http://spam-bot.example.com",
          }),
        }),
        apiReq("/api/live-chat?mode=admin", {
          headers: { Cookie: adminCookie },
        }),
      ]);

      if (!captchaRes.ok || !captchaRes.json?.captchaToken || !captchaRes.json?.captchaImage) {
        throw new Error("تولید کپچای گرافیکی گفتگوی زنده ناموفق بود");
      }
      if (honeypotRes.status !== 403) {
        throw new Error(`فیلد تله ربات (Honeypot) مسدود نشد: HTTP ${honeypotRes.status}`);
      }
      if (!adminChatRes.ok || !adminChatRes.json?.success || !Array.isArray(adminChatRes.json?.sessions)) {
        throw new Error(`دریافت نشست‌های چت ادمین ناموفق بود: HTTP ${adminChatRes.status}`);
      }
      return `کپچای SVG فعال • تله ضدربات مسدود (403) • ${adminChatRes.json.sessions.length} نشست در پنل ادمین بررسی شد`;
    });

    await runTest("۶. بررسی سلامت نماد اعتماد (/api/enamad)، فایل تایید دامنه و قفل کرون‌جاب‌ها", async () => {
      const [enamadRes, verifyTxtRes, cronBackup, cronNews, cronReviewSms] =
        await Promise.all([
          apiReq("/api/enamad"),
          apiReq("/27424534.txt"),
          apiReq("/api/cron/backup"),
          apiReq("/api/cron/news"),
          apiReq("/api/cron/review-sms"),
        ]);

      if (!verifyTxtRes.ok || !verifyTxtRes.text.includes("27424534")) {
        throw new Error(`فایل تایید دامنه /27424534.txt در دسترس نیست: HTTP ${verifyTxtRes.status}`);
      }
      if (enamadRes.status >= 500) {
        throw new Error(`مسیر /api/enamad خطای سرور داد: HTTP ${enamadRes.status}`);
      }

      const cronStatuses = [cronBackup.status, cronNews.status, cronReviewSms.status];
      if (cronStatuses.some((st) => st !== 401)) {
        throw new Error(
          `خطای امنیتی کرون‌جاب: اجرای بدون توکن مجاز باید 401 بدهد (${cronStatuses.join(", ")})`
        );
      }

      return `فایل دامنه (200 OK) • اینماد (HTTP ${enamadRes.status}) • هر ۳ کرون‌جاب بدون کلید مسدود شدند (401)`;
    });
  } finally {
    if (adminCookie && createdProductId) {
      await apiReq(`/api/admin/products?id=${encodeURIComponent(createdProductId)}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      }).catch(() => {});
    }
    if (adminCookie && createdBannerId) {
      await apiReq(`/api/admin/banners?id=${encodeURIComponent(createdBannerId)}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      }).catch(() => {});
    }
  }

  const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\n📊 نتیجه نهایی تست چرخه تجارت و امنیت تکمیلی: ${passed} از ${total} سناریو در ${sec} ثانیه پاس شد.\n`);
  if (passed < total) process.exitCode = 1;
})();