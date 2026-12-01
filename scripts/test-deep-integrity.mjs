// File Path: scripts/test-deep-integrity.mjs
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
const SUPABASE_URL = String(ENV.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_SERVICE_KEY = String(ENV.SUPABASE_SERVICE_ROLE_KEY || "").trim();

async function cleanupSupabaseRow(table, filterQuery) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) return;
  await fetch(`${SUPABASE_URL}/rest/v1/${table}?${filterQuery}`, {
    method: "DELETE",
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
    },
  }).catch(() => {});
}

async function apiReq(path, options = {}, retries = 4, timeoutMs = 45000) {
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
      if (i < retries) await new Promise((r) => setTimeout(r, 2500 * i));
    }
  }
  throw new Error(lastErr?.message || "Network Error");
}

function extractCustomerCookie(headers) {
  const rawList =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : [headers.get("set-cookie") || ""];
  for (const item of rawList) {
    const match = String(item).match(/customer_session_token=([^;]+)/);
    if (match) return `customer_session_token=${match[1]}`;
  }
  return "";
}

(async () => {
  const startedAt = Date.now();
  console.log(`\n🧬 شروع تست یکپارچگی عمیق (سفارش، انبار، مالی، ایمپورت و مدیا پروکسی) روی ${BASE_URL} ...\n`);

  if (!ADMIN_PASS) {
    console.error(
      '❌ رمز ادمین مشخص نشده است. دستور اجرا:\n   set "E2E_ADMIN_PASSWORD=رمز_شما"&& node scripts/test-deep-integrity.mjs https://axoncore.ir\n'
    );
    process.exit(1);
  }

  let passed = 0;
  let total = 0;
  let adminCookie = "";
  let createdOrderId = "";
  let createdTempProdIds = [];
  let createdContactMsgId = "";
  let createdCustomerId = "";
  let createdCustomerPhone = "";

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
    // بخش ۱: چرخه واقعی سفارش، محاسبه مالیات/پست و بازگشت انبار
    // ═══════════════════════════════════════════════════════════
    console.log("━━━ بخش ۱: چرخه واقعی سفارش، محاسبات مالی و انبار ━━━");

    await runTest("۱. ثبت سفارش واقعی آزمایشی، کسر انبار، تایید در گزارش مالی و لغو با بازگشت موجودی", async () => {
      const tag = Date.now().toString().slice(-6);
      const tempProdTitle = `محصول تست تراکنش ${tag}`;
      const tempCat = `__DEEP_CAT_${tag}__`;

      // ۱) ساخت کالای آزمایشی با موجودی ۵ عدد
      const createProd = await apiReq("/api/admin/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          title: tempProdTitle,
          category: tempCat,
          price: 200000,
          purchase_price: 140000,
          stock: 5,
          is_available: true,
          image: "/placeholder.png",
        }),
      });
      const prodObj =
        createProd.json?.product ||
        createProd.json?.data ||
        (Array.isArray(createProd.json?.products)
          ? createProd.json.products.find((p) => p.title === tempProdTitle)
          : null);
      if (!createProd.ok || !prodObj?.id) {
        throw new Error("ساخت کالای آزمایشی ناموفق بود");
      }
      const prodId = String(prodObj.id);
      createdTempProdIds.push(prodId);

      // ۲) ثبت‌نام حساب مشتری موقت روی سرور زنده و دریافت کوکی نشست واقعی
      const testPhone = `0912${Math.floor(1000000 + Math.random() * 8999999)}`;
      createdCustomerPhone = testPhone;

      const regRes = await apiReq("/api/user/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          phone: testPhone,
          username: `e2e_cust_${tag}`,
          password: `CustPass@${tag}`,
        }),
      });

      const customerCookie = extractCustomerCookie(regRes.headers);
      if (!regRes.ok || !regRes.json?.success || !customerCookie) {
        throw new Error(
          regRes.json?.message || `ایجاد نشست مشتری آزمایشی ناموفق: HTTP ${regRes.status}`
        );
      }
      createdCustomerId = String(regRes.json.user?.id || "");

      // ۳) ثبت سفارش واقعی با نشست مشتری تاییدشده
      const checkoutRes = await apiReq("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: customerCookie,
        },
        body: JSON.stringify({
          shippingMethod: "tipax",
          customer: {
            fullName: "مشتری تست یکپارچگی",
            phone: testPhone,
            province: "تهران",
            city: "تهران",
            address: "تهران، خیابان آزادی، پلاک ۱۲۳",
            postalCode: "1234567890",
          },
          items: [{ id: prodId, quantity: 2 }],
        }),
      });

      if (!checkoutRes.ok || !checkoutRes.json?.success || !checkoutRes.json?.order?.id) {
        throw new Error(
          checkoutRes.json?.message || `ثبت سفارش آزمایشی ناموفق: HTTP ${checkoutRes.status}`
        );
      }
      createdOrderId = String(checkoutRes.json.order.id);
      const orderNum = checkoutRes.json.order.order_number;

      // ۴) بررسی کسر موجودی انبار (باید از ۵ به ۳ رسیده باشد)
      const invAfterOrder = await apiReq("/api/admin/financial?type=inventory", {
        headers: { Cookie: adminCookie },
      });
      const prodAfterOrder = (invAfterOrder.json?.products || []).find(
        (p) => String(p.id) === prodId
      );
      if (!prodAfterOrder || Number(prodAfterOrder.stock) !== 3) {
        throw new Error(
          `کسر موجودی انبار نادرست است: انتظار 3 عدد، مقدار ثبت‌شده ${prodAfterOrder?.stock}`
        );
      }

      // ۵) بررسی وجود سفارش در پنل سفارشات و گزارش ماهانه مالی
      const [adminOrdersRes, monthlyFinRes] = await Promise.all([
        apiReq("/api/admin/orders", { headers: { Cookie: adminCookie } }),
        apiReq("/api/admin/financial?type=monthly", { headers: { Cookie: adminCookie } }),
      ]);
      const foundInAdmin = (adminOrdersRes.json?.orders || []).some(
        (o) => String(o.id) === createdOrderId
      );
      const foundInFin = (monthlyFinRes.json?.orders || []).some(
        (o) => String(o.id) === createdOrderId
      );
      if (!foundInAdmin || !foundInFin) {
        throw new Error("سفارش ثبت‌شده در لیست سفارشات ادمین یا گزارش مالی یافت نشد");
      }

      // ۶) لغو سفارش توسط مشتری و بررسی بازگشت ۱۰۰٪ موجودی انبار به ۵ عدد
      const cancelRes = await apiReq(
        `/api/orders/track?id=${encodeURIComponent(createdOrderId)}&phone=${encodeURIComponent(testPhone)}`,
        {
          method: "DELETE",
          headers: { Cookie: customerCookie },
        }
      );
      if (!cancelRes.ok || !cancelRes.json?.success) {
        throw new Error(cancelRes.json?.message || `لغو سفارش ناموفق: HTTP ${cancelRes.status}`);
      }
      createdOrderId = "";

      const invAfterCancel = await apiReq("/api/admin/financial?type=inventory", {
        headers: { Cookie: adminCookie },
      });
      const prodAfterCancel = (invAfterCancel.json?.products || []).find(
        (p) => String(p.id) === prodId
      );
      if (!prodAfterCancel || Number(prodAfterCancel.stock) !== 5) {
        throw new Error(
          `بازگشت موجودی پس از لغو سفارش انجام نشد: انتظار 5، مقدار فعلی ${prodAfterCancel?.stock}`
        );
      }

      // ۷) پاکسازی کامل کالا، مشتری موقت و لاگ‌های آزمایشی انبار
      await apiReq(`/api/admin/products?id=${encodeURIComponent(prodId)}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      });
      createdTempProdIds = createdTempProdIds.filter((id) => id !== prodId);

      await Promise.all([
        cleanupSupabaseRow("inventory_logs", `product_id=eq.${encodeURIComponent(prodId)}`),
        createdCustomerId
          ? cleanupSupabaseRow("customers", `id=eq.${encodeURIComponent(createdCustomerId)}`)
          : Promise.resolve(),
        cleanupSupabaseRow("crm_customers", `id=eq.${encodeURIComponent("cust_" + testPhone)}`),
      ]);
      createdCustomerId = "";
      createdCustomerPhone = "";

      return `سفارش ${orderNum} ثبت شد ← موجودی ۵ به ۳ کاهش یافت ← در مالی و سفارشات تایید شد ← لغو و بازگشت به ۵ انجام شد`;
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۲: ایمپورت گروهی و تغییر نام دسته‌بندی
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۲: ایمپورت هوشمند کالا و مدیریت دسته‌بندی‌ها ━━━");

    await runTest("۲. ایمپورت محصول با محاسبه سود، تغییر نام دسته‌بندی و پاکسازی", async () => {
      const tag = Date.now().toString().slice(-6);
      const oldCat = `__IMP_OLD_${tag}__`;
      const newCat = `__IMP_NEW_${tag}__`;
      const impSku = `IMP-SKU-${tag}`;
      const impTitle = `کالای ایمپورت آزمایشی ${tag}`;

      const importRes = await apiReq("/api/admin/import-products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          profitMargin: 25,
          products: [
            {
              "نام محصول": impTitle,
              "کد محصول": impSku,
              "قیمت تک دراپ": 400000,
              "میانگین موجودی": 8,
              "دسته بندی": oldCat,
            },
          ],
        }),
      });
      if (!importRes.ok || !importRes.json?.success) {
        throw new Error(importRes.json?.message || `ایمپورت ناموفق: HTTP ${importRes.status}`);
      }

      const renameRes = await apiReq("/api/admin/categories/rename", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ oldName: oldCat, newName: newCat }),
      });
      if (!renameRes.ok || !renameRes.json?.success) {
        throw new Error("تغییر نام دسته‌بندی ناموفق بود");
      }

      const prodsRes = await apiReq("/api/products");
      const allProds = Array.isArray(prodsRes.json?.data)
        ? prodsRes.json.data
        : Array.isArray(prodsRes.json?.products)
        ? prodsRes.json.products
        : [];
      const importedProd = allProds.find((p) => String(p.title) === impTitle);
      if (!importedProd) {
        throw new Error("محصول ایمپورت‌شده در کاتالوگ پیدا نشد");
      }
      createdTempProdIds.push(String(importedProd.id));

      if (Number(importedProd.price) !== 500000 || String(importedProd.category) !== newCat) {
        throw new Error(
          `محاسبه سود یا تغییر دسته نادرست است: price=${importedProd.price}, category=${importedProd.category}`
        );
      }

      await apiReq(`/api/admin/products?id=${encodeURIComponent(importedProd.id)}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      });
      createdTempProdIds = createdTempProdIds.filter((id) => id !== String(importedProd.id));

      return `محاسبه سود ۲۵٪ (۵۰۰,۰۰۰ تومان) + تغییر نام دسته‌بندی به ${newCat} + پاکسازی تایید شد`;
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۳: فرم تماس با ما و امنیت مدیا پروکسی
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۳: تیکت‌های تماس با ما و مدیا پروکسی ━━━");

    await runTest("۳. ثبت پیام در فرم تماس (/api/contact)، مشاهده در پنل ادمین و حذف پاک", async () => {
      const marker = `E2E_CONTACT_${Date.now().toString().slice(-6)}`;
      const postContact = await apiReq("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: "کاربر آزمایشی فرم تماس",
          phone: "09120007766",
          subject: "تست خودکار سیستم",
          message: `پیام آزمایشی بررسی یکپارچگی (${marker})`,
        }),
      });
      if (!postContact.ok || !postContact.json?.success) {
        throw new Error(postContact.json?.message || `ثبت فرم تماس ناموفق: HTTP ${postContact.status}`);
      }

      const listContact = await apiReq("/api/contact", {
        headers: { Cookie: adminCookie },
      });
      const messages = Array.isArray(listContact.json?.data) ? listContact.json.data : [];
      const foundMsg = messages.find((m) => String(m.message || "").includes(marker));
      if (!foundMsg?.id) {
        throw new Error("پیام ثبت‌شده در پنل مدیریت تماس‌ها پیدا نشد");
      }
      createdContactMsgId = String(foundMsg.id);

      const delContact = await apiReq(
        `/api/contact?id=${encodeURIComponent(createdContactMsgId)}`,
        {
          method: "DELETE",
          headers: { Cookie: adminCookie },
        }
      );
      if (!delContact.ok || !delContact.json?.success) {
        throw new Error("حذف پیام آزمایشی تماس ناموفق بود");
      }
      createdContactMsgId = "";

      return `چرخه کامل پیام تماس (${marker}): ثبت عمومی ← مشاهده در پنل ادمین ← حذف پاک انجام شد`;
    });

    await runTest("۴. بررسی مدیا پروکسی (/api/media-proxy): مسدودسازی SSRF و دانلود تصویر مجاز", async () => {
      const [ssrfLocal, ssrfPrivate, validImg] = await Promise.all([
        apiReq("/api/media-proxy?url=http://127.0.0.1:8080/secret"),
        apiReq("/api/media-proxy?url=http://169.254.169.254/latest/meta-data/"),
        apiReq(`/api/media-proxy?url=${encodeURIComponent(`${BASE_URL}/axon-core-bg.svg`)}`),
      ]);

      if (ssrfLocal.status !== 403 || ssrfPrivate.status !== 403) {
        throw new Error(
          `محافظت SSRF در برابر آدرس داخلی عمل نکرد: ${ssrfLocal.status}, ${ssrfPrivate.status}`
        );
      }
      if (!validImg.ok || !(validImg.headers.get("content-type") || "").includes("image/")) {
        throw new Error(`دریافت تصویر مجاز از مدیا پروکسی ناموفق بود: HTTP ${validImg.status}`);
      }

      return "آدرس‌های داخلی مسدود (403) • تصویر SVG معتبر با هدر ایمن تحویل داده شد";
    });
  } finally {
    if (adminCookie && createdOrderId) {
      await apiReq(`/api/admin/orders?id=${encodeURIComponent(createdOrderId)}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      }).catch(() => {});
    }
    if (adminCookie && createdTempProdIds.length > 0) {
      for (const pid of createdTempProdIds) {
        await apiReq(`/api/admin/products?id=${encodeURIComponent(pid)}`, {
          method: "DELETE",
          headers: { Cookie: adminCookie },
        }).catch(() => {});
        await cleanupSupabaseRow("inventory_logs", `product_id=eq.${encodeURIComponent(pid)}`);
      }
    }
    if (adminCookie && createdContactMsgId) {
      await apiReq(`/api/contact?id=${encodeURIComponent(createdContactMsgId)}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      }).catch(() => {});
    }
    if (createdCustomerId) {
      await cleanupSupabaseRow("customers", `id=eq.${encodeURIComponent(createdCustomerId)}`);
    }
    if (createdCustomerPhone) {
      await cleanupSupabaseRow("crm_customers", `id=eq.${encodeURIComponent("cust_" + createdCustomerPhone)}`);
    }
  }

  const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\n📊 نتیجه نهایی تست یکپارچگی عمیق: ${passed} از ${total} سناریو در ${sec} ثانیه پاس شد.\n`);
  if (passed < total) process.exitCode = 1;
})();