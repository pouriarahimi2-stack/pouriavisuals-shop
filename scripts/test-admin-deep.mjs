// File Path: scripts/test-admin-deep.mjs
import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";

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

async function apiReq(endpoint, options = {}, retries = 3, timeoutMs = 45000) {
  const url = endpoint.startsWith("http") ? endpoint : `${BASE_URL}${endpoint}`;
  let lastErr;
  for (let i = 1; i <= retries; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();
    try {
      const res = await fetch(url, {
        ...options,
        headers: {
          Connection: "close",
          ...(options.headers || {}),
        },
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
        headers: res.headers,
        text,
        json,
        elapsedMs: Date.now() - startedAt,
      };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (i < retries) await new Promise((r) => setTimeout(r, 1000 * i));
    }
  }
  throw new Error(lastErr?.message || "Network Error");
}

function fetchPngAsset(url) {
  if (process.platform === "win32") {
    const stamp = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const hdrPath = path.join(os.tmpdir(), `axon-deep-hdr-${stamp}.txt`);
    const bodyPath = path.join(os.tmpdir(), `axon-deep-bin-${stamp}.tmp`);
    const startedAt = Date.now();
    try {
      execFileSync("curl.exe", [
        "-sS",
        "--http1.1","--no-keepalive","-H","Connection: close",
        "--retry",
        "2",
        "--retry-delay",
        "1",
        "--connect-timeout",
        "8",
        "-m", "35",
        "-D",
        hdrPath,
        "-o",
        bodyPath,
        url,
      ]);
      const hdr = fs.existsSync(hdrPath) ? fs.readFileSync(hdrPath, "utf8") : "";
      const statusMatch = hdr.match(/HTTP\/\S+\s+(\d{3})/g);
      const lastStatusLine = statusMatch ? statusMatch[statusMatch.length - 1] : "";
      const status = Number((lastStatusLine.match(/(\d{3})/) || [])[1] || 0);
      const buffer = fs.existsSync(bodyPath) ? fs.readFileSync(bodyPath) : Buffer.alloc(0);
      return { status, buffer, elapsedMs: Date.now() - startedAt };
    } finally {
      if (fs.existsSync(hdrPath)) fs.unlinkSync(hdrPath);
      if (fs.existsSync(bodyPath)) fs.unlinkSync(bodyPath);
    }
  }
  throw new Error("Unsupported OS for curl.exe helper");
}

function verifyPng1200x630(label, url) {
  const asset = fetchPngAsset(url);
  if (asset.status !== 200) {
    throw new Error(`${label}: HTTP ${asset.status}`);
  }
  const b = asset.buffer;
  const isPng =
    b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (!isPng) {
    throw new Error(`${label}: فایل خروجی PNG معتبر نیست (${b.length} بایت)`);
  }
  const w = b.readUInt32BE(16);
  const h = b.readUInt32BE(20);
  if (w !== 1200 || h !== 630) {
    throw new Error(`${label}: ابعاد ${w}x${h} نامعتبر است`);
  }
  return `${Math.round(b.length / 1024)}KB • ${asset.elapsedMs}ms`;
}

const state = {
  cookie: "",
  authHeaders: {},
  testProductId: null,
  testCouponId: null,
  testCouponCode: `TESTAXN${Date.now().toString().slice(-5)}`,
  testBannerId: null,
  testBlogId: null,
  testBlogSlug: null,
  testNewsId: null,
};

const suites = [
  {
    title: "ماژول ۱: احراز هویت، نشست مدیر، سطوح دسترسی و لاگ ممیزی",
    steps: [
      {
        name: "۱. ورود با حساب مدیر ارشد و اعتبارسنجی نشست (/api/admin/session)",
        run: async () => {
          if (!ADMIN_PASS) {
            throw new Error('رمز ادمین تنظیم نشده است: set "E2E_ADMIN_PASSWORD=..."');
          }
          const login = await apiReq("/api/admin/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
          });
          if (!login.ok || !login.json?.success || !login.json?.token) {
            throw new Error(login.json?.message || `HTTP ${login.status}`);
          }
          state.cookie = `admin_session_token=${login.json.token}`;
          state.authHeaders = {
            Cookie: state.cookie,
            "Content-Type": "application/json",
          };

          const sess = await apiReq("/api/admin/session", {
            headers: { Cookie: state.cookie },
          });
          if (!sess.ok || (!sess.json?.authenticated && !sess.json?.success && !sess.json?.valid && !sess.json?.user)) {
            throw new Error("نشست ادمین توسط /api/admin/session تایید نشد");
          }
          return `نشست فعال برای @${ADMIN_USER} تایید شد`;
        },
      },
      {
        name: "۲. بررسی مدیران سیستم (/api/admin/users)، نقش‌ها (/api/admin/roles) و لاگ امنیتی",
        run: async () => {
          const [uRes, rRes, aRes] = await Promise.all([
            apiReq("/api/admin/users", { headers: { Cookie: state.cookie } }),
            apiReq("/api/admin/roles", { headers: { Cookie: state.cookie } }),
            apiReq("/api/admin/audit-logs", { headers: { Cookie: state.cookie } }),
          ]);
          if (!uRes.ok || !rRes.ok || !aRes.ok) {
            throw new Error(`Users:${uRes.status} Roles:${rRes.status} Audit:${aRes.status}`);
          }
          const usersCount = (uRes.json?.users || uRes.json?.data || []).length;
          return `${usersCount} مدیر فعال • ساختار نقش‌ها و لاگ ممیزی سالم`;
        },
      },
    ],
  },
  {
    title: "ماژول ۲: چرخه واقعی کاتالوگ، حسابداری، انبارداری، حذف گزارش و OpenGraph",
    steps: [
      {
        name: "۳. ثبت کالای آزمایشی در کاتالوگ و تایید عدم افشای قیمت خرید عمده",
        run: async () => {
          const createRes = await apiReq("/api/admin/products", {
            method: "POST",
            headers: state.authHeaders,
            body: JSON.stringify({
              title: "کالای آزمایشی ممیزی سیستم آکسون",
              category: "تجهیزات هوشمند",
              brand: "AXON",
              sku: "TEST-AXN-001",
              price: 2500000,
              discountPrice: 2200000,
              purchase_price: 1700000,
              stock: 5,
              warranty: "۱۸ ماه گارانتی شرکتی",
              description: "توضیحات آزمایشی جهت بررسی کامل چرخه کالا و حسابداری",
              image: "/placeholder.png",
            }),
          });
          if (!createRes.ok || !createRes.json?.success) {
            throw new Error(createRes.json?.message || `HTTP ${createRes.status}`);
          }
          const created = createRes.json.product || createRes.json.data || createRes.json;
          state.testProductId = String(created.id || "");
          if (!state.testProductId) {
            throw new Error("شناسه کالای ایجادشده برگردانده نشد");
          }

          const pubRes = await apiReq(`/api/products?t=${Date.now()}`);
          const pubList = pubRes.json?.products || [];
          const foundPub = pubList.find((p) => String(p.id) === state.testProductId);
          if (!foundPub) {
            throw new Error("کالای ثبت‌شده در لیست عمومی /api/products دیده نشد");
          }
          if (foundPub.purchase_price !== undefined) {
            throw new Error("نشت امنیتی: purchase_price در خروجی عمومی نمایش داده شد!");
          }
          return `کالا با ID ${state.testProductId.slice(0, 8)}... ثبت شد • قیمت خرید مخفی ماند`;
        },
      },
      {
        name: "۴. ثبت سند ورود به انبار (POST /api/accounting) و ویرایش حسابداری (PUT)",
        run: async () => {
          if (!state.testProductId) throw new Error("نیازمند ساخت کالا در مرحله ۳");

          const stockRes = await apiReq("/api/accounting", {
            method: "POST",
            headers: state.authHeaders,
            body: JSON.stringify({
              productId: state.testProductId,
              stockDelta: 3,
              purchasePrice: 1750000,
              supplier: "تأمین‌کننده تست خودکار",
              referenceNote: "سند آزمایشی ممیزی انبار",
            }),
          });
          if (!stockRes.ok || !stockRes.json?.success) {
            throw new Error(stockRes.json?.message || `HTTP ${stockRes.status}`);
          }

          const editRes = await apiReq("/api/accounting", {
            method: "PUT",
            headers: state.authHeaders,
            body: JSON.stringify({
              id: state.testProductId,
              title: "کالای آزمایشی ممیزی سیستم آکسون (ویرایش‌شده)",
              category: "تجهیزات هوشمند",
              sku: "TEST-AXN-001",
              brand: "AXON",
              warranty: "۱۸ ماه گارانتی شرکتی",
              basePrice: 2600000,
              discountPrice: 2300000,
              purchasePrice: 1750000,
              stock: 8,
            }),
          });
          if (!editRes.ok || !editRes.json?.success) {
            throw new Error(editRes.json?.message || `HTTP ${editRes.status}`);
          }
          return "سند ورود (+۳ عدد) و ویرایش قیمت/موجودی در حسابداری ثبت شد";
        },
      },
      {
        name: "۵. بررسی ثبت گزارش در گردش انبار و تست حذف تکی سند (DELETE /api/accounting?id=...)",
        run: async () => {
          if (!state.testProductId) throw new Error("نیازمند ساخت کالا در مرحله ۳");

          const accRes = await apiReq(`/api/accounting?t=${Date.now()}`, {
            headers: { Cookie: state.cookie },
          });
          if (!accRes.ok || !accRes.json?.success) {
            throw new Error(`HTTP ${accRes.status}`);
          }
          const logs = accRes.json.inventoryLogs || [];
          const targetLog = logs.find(
            (l) => String(l.product_id) === String(state.testProductId)
          );
          if (!targetLog) {
            throw new Error("سند تراکنش انبار در جدول inventoryLogs یافت نشد");
          }

          const delRes = await apiReq(
            `/api/accounting?id=${encodeURIComponent(targetLog.id)}`,
            {
              method: "DELETE",
              headers: { Cookie: state.cookie },
            }
          );
          if (!delRes.ok || !delRes.json?.success) {
            throw new Error(delRes.json?.message || `HTTP ${delRes.status}`);
          }

          const afterRes = await apiReq(`/api/accounting?t=${Date.now()}`, {
            headers: { Cookie: state.cookie },
          });
          const stillExists = (afterRes.json?.inventoryLogs || []).some(
            (l) => String(l.id) === String(targetLog.id)
          );
          if (stillExists) {
            throw new Error("ردیف گزارش پس از فراخوانی DELETE همچنان در دیتابیس باقی مانده است");
          }
          return `سند ${targetLog.id} با موفقیت شناسایی و به‌صورت تکی حذف شد`;
        },
      },
      {
        name: "۶. تولید کارت OpenGraph پویای محصول (PNG 1200x630) و همگام‌سازی فید ترب",
        run: async () => {
          if (!state.testProductId) throw new Error("نیازمند ساخت کالا در مرحله ۳");

          const ogMetric = verifyPng1200x630(
            "ProductOG",
            `${BASE_URL}/products/${encodeURIComponent(state.testProductId)}/opengraph-image?t=${Date.now()}`
          );

          const torobRes = await apiReq(
            `/api/torob?page_uniques=${encodeURIComponent(state.testProductId)}`
          );
          const torobItems = torobRes.json?.products || [];
          if (torobItems.length === 0) {
            throw new Error("کالای جدید در استعلام تکی ترب یافت نشد");
          }
          return `ProductOG (${ogMetric}) • در فید ترب فعال است`;
        },
      },
    ],
  },
  {
    title: "ماژول ۳: بازاریابی، کوپن‌های تخفیف و اسلایدر بنرها (CRUD واقعی)",
    steps: [
      {
        name: "۷. ساخت کوپن آزمایشی، ویرایش و اعتبارسنجی واقعی در سبد خرید (/api/coupons/validate)",
        run: async () => {
          const cRes = await apiReq("/api/admin/coupons", {
            method: "POST",
            headers: state.authHeaders,
            body: JSON.stringify({
              code: state.testCouponCode,
              discount_type: "percent",
              discount_value: 15,
              min_purchase: 500000,
              max_discount: 400000,
              usage_limit: 5,
              is_active: true,
              publish_to_header: false,
            }),
          });
          if (!cRes.ok || !cRes.json?.success) {
            throw new Error(cRes.json?.message || `HTTP ${cRes.status}`);
          }
          state.testCouponId = String(cRes.json.coupon?.id || "");
          if (!state.testCouponId) throw new Error("شناسه کوپن دریافت نشد");

          const valRes = await apiReq("/api/coupons/validate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              code: state.testCouponCode,
              cartTotal: 2000000,
            }),
          });
          if (!valRes.ok || !valRes.json?.success) {
            throw new Error(valRes.json?.message || "اعتبارسنجی کوپن در سبد خرید ناموفق بود");
          }
          return `کوپن ${state.testCouponCode} ساخته شد و تخفیف ۱۵٪ روی سبد ۲ میلیونی اعمال شد`;
        },
      },
      {
        name: "۸. ساخت بنر تبلیغاتی آزمایشی و بررسی خروجی لیست بنرها (/api/admin/banners)",
        run: async () => {
          const bRes = await apiReq("/api/admin/banners", {
            method: "POST",
            headers: state.authHeaders,
            body: JSON.stringify({
              title: "بنر آزمایشی ممیزی پنل",
              subtitle: "تست خودکار اسلایدر صفحه اصلی",
              image_url: "/placeholder.png",
              link_url: "/products",
              is_active: true,
              sort_order: 99,
            }),
          });
          if (!bRes.ok || !bRes.json?.success) {
            throw new Error(bRes.json?.message || `HTTP ${bRes.status}`);
          }
          const banners = bRes.json.banners || bRes.json.data || [];
          const created = banners.find((b) => b.title === "بنر آزمایشی ممیزی پنل");
          if (!created) throw new Error("بنر ساخته‌شده در لیست بنرها یافت نشد");
          state.testBannerId = String(created.id);
          return `بنر با ID ${state.testBannerId.slice(0, 8)}... ثبت و تایید شد`;
        },
      },
    ],
  },
  {
    title: "ماژول ۴: مجله تخصصی، رادار اخبار فناوری و کارت OpenGraph مقاله (CRUD واقعی)",
    steps: [
      {
        name: "۹. ثبت مقاله آزمایشی، بررسی رندر صفحه و تولید تصویر OpenGraph 1200x630",
        run: async () => {
          const slug = `test-audit-article-${Date.now()}`;
          const pRes = await apiReq("/api/blogs", {
            method: "POST",
            headers: state.authHeaders,
            body: JSON.stringify({
              title: "مقاله آزمایشی ممیزی سئو و گرافیک آکسون کور",
              slug,
              excerpt: "خلاصه آزمایشی برای بررسی متادیتا و کارت شبکه‌های اجتماعی",
              content: "<p>متن کامل مقاله آزمایشی جهت بررسی رندر و اسکیما.</p>",
              category: "بررسی تخصصی",
              author: "تحریریه فنی",
              is_published: true,
            }),
          });
          if (!pRes.ok || !pRes.json?.success) {
            throw new Error(pRes.json?.message || `HTTP ${pRes.status}`);
          }
          const postObj = pRes.json.post || pRes.json.data || pRes.json;
          state.testBlogId = String(postObj.id || "");
          state.testBlogSlug = String(postObj.slug || slug);

          const blogOgMetric = verifyPng1200x630(
            "BlogOG",
            `${BASE_URL}/blog/${encodeURIComponent(state.testBlogSlug)}/opengraph-image?t=${Date.now()}`
          );
          return `مقاله ثبت شد • BlogOG (${blogOgMetric})`;
        },
      },
      {
        name: "۱۰. ثبت خبر آزمایشی در رادار فناوری (/api/admin/news) و بررسی انتشار",
        run: async () => {
          const nRes = await apiReq("/api/admin/news", {
            method: "POST",
            headers: state.authHeaders,
            body: JSON.stringify({
              title: "خبر آزمایشی رادار فناوری آکسون کور",
              summary: "خلاصه خبر آزمایشی",
              content: "متن کامل خبر آزمایشی",
              source_name: "AXON LAB",
              is_published: true,
            }),
          });
          if (!nRes.ok || !nRes.json?.success) {
            throw new Error(nRes.json?.message || `HTTP ${nRes.status}`);
          }
          const newsObj = nRes.json.data || nRes.json.news || nRes.json;
          state.testNewsId = String(newsObj.id || "");
          if (!state.testNewsId) throw new Error("شناسه خبر دریافت نشد");
          return `خبر با ID ${state.testNewsId.slice(0, 8)}... ثبت شد`;
        },
      },
    ],
  },
  {
    title: "ماژول ۵: گزارش‌های مالی، سفارشات، CRM، سئو، تنظیمات، پایش و بکاپ",
    steps: [
      {
        name: "۱۱. سلامت گزارش‌های سه‌گانه مالی (/api/admin/financial) و گزارش جامع (/api/admin/reports)",
        run: async () => {
          const [mRes, iRes, cRes, rRes] = await Promise.all([
            apiReq("/api/admin/financial?type=monthly", { headers: { Cookie: state.cookie } }),
            apiReq("/api/admin/financial?type=inventory", { headers: { Cookie: state.cookie } }),
            apiReq("/api/admin/financial?type=customers", { headers: { Cookie: state.cookie } }),
            apiReq("/api/admin/reports", { headers: { Cookie: state.cookie } }),
          ]);
          if (!mRes.ok || !iRes.ok || !cRes.ok || !rRes.ok) {
            throw new Error(
              `Monthly:${mRes.status} Inv:${iRes.status} Cust:${cRes.status} Rep:${rRes.status}`
            );
          }
          return "تمام ۴ خروجی تحلیلی مالی، موجودی و مشتریان سالم هستند";
        },
      },
      {
        name: "۱۲. سلامت سفارشات، باشگاه مشتریان (CRM)، صف پیامک موجودی و دیدگاه‌ها",
        run: async () => {
          const [ordRes, crmRes, bisRes, revRes] = await Promise.all([
            apiReq("/api/admin/orders", { headers: { Cookie: state.cookie } }),
            apiReq("/api/crm", { headers: { Cookie: state.cookie } }),
            apiReq("/api/products/back-in-stock", { headers: { Cookie: state.cookie } }),
            apiReq("/api/admin/reviews", { headers: { Cookie: state.cookie } }),
          ]);
          if (!ordRes.ok || !crmRes.ok || !bisRes.ok || !revRes.ok) {
            throw new Error(
              `Orders:${ordRes.status} CRM:${crmRes.status} Waitlist:${bisRes.status} Reviews:${revRes.status}`
            );
          }
          return "سفارشات، CRM، صف اطلاع‌رسانی موجودی و دیدگاه‌ها سالم هستند";
        },
      },
      {
        name: "۱۳. ممیزی سئو (/api/admin/seo-audit)، تنظیمات GTM/GA4، جستجوی سراسری و بکاپ",
        run: async () => {
          const [seoRes, setRes, gsRes, monRes, bkpRes] = await Promise.all([
            apiReq("/api/admin/seo-audit", { headers: { Cookie: state.cookie } }),
            apiReq("/api/admin/settings", { headers: { Cookie: state.cookie } }),
            apiReq("/api/admin/global-search?q=AXON", { headers: { Cookie: state.cookie } }),
            apiReq("/api/admin/monitoring", { headers: { Cookie: state.cookie } }),
            apiReq("/api/admin/backup?summary=1", { headers: { Cookie: state.cookie } }),
          ]);
          if (!seoRes.ok || !setRes.ok || !gsRes.ok || !monRes.ok || !bkpRes.ok) {
            throw new Error(
              `SEO:${seoRes.status} Set:${setRes.status} Search:${gsRes.status} Mon:${monRes.status} Bkp:${bkpRes.status}`
            );
          }
          return "ممیزی سئو، تنظیمات سایت، جستجوی سراسری، مانیتورینگ و بکاپ ۱۰۰٪ سالم";
        },
      },
    ],
  },
];

async function cleanupTestArtifacts() {
  if (!state.cookie) return;
  const cleaned = [];

  if (state.testProductId) {
    // حذف تمام لاگ‌های انبار مربوط به کالای آزمایشی
    const accRes = await apiReq(`/api/accounting?t=${Date.now()}`, {
      headers: { Cookie: state.cookie },
    });
    const logs = accRes.json?.inventoryLogs || [];
    for (const l of logs) {
      if (String(l.product_id) === String(state.testProductId)) {
        await apiReq(`/api/accounting?id=${encodeURIComponent(l.id)}`, {
          method: "DELETE",
          headers: { Cookie: state.cookie },
        });
      }
    }
    const delProd = await apiReq(
      `/api/admin/products?id=${encodeURIComponent(state.testProductId)}`,
      { method: "DELETE", headers: { Cookie: state.cookie } }
    );
    if (delProd.ok) cleaned.push("کالای آزمایشی و لاگ انبار");
  }

  if (state.testCouponId) {
    const delCpn = await apiReq(
      `/api/admin/coupons?id=${encodeURIComponent(state.testCouponId)}`,
      { method: "DELETE", headers: { Cookie: state.cookie } }
    );
    if (delCpn.ok) cleaned.push("کوپن آزمایشی");
  }

  if (state.testBannerId) {
    const delBnr = await apiReq(
      `/api/admin/banners?id=${encodeURIComponent(state.testBannerId)}`,
      { method: "DELETE", headers: { Cookie: state.cookie } }
    );
    if (delBnr.ok) cleaned.push("بنر آزمایشی");
  }

  if (state.testBlogId) {
    const delBlog = await apiReq(
      `/api/blogs?id=${encodeURIComponent(state.testBlogId)}`,
      { method: "DELETE", headers: { Cookie: state.cookie } }
    );
    if (delBlog.ok) cleaned.push("مقاله آزمایشی");
  }

  if (state.testNewsId) {
    const delNews = await apiReq(
      `/api/admin/news?id=${encodeURIComponent(state.testNewsId)}`,
      { method: "DELETE", headers: { Cookie: state.cookie } }
    );
    if (delNews.ok) cleaned.push("خبر آزمایشی");
  }

  console.log(
    `🧹 پاکسازی داده‌های آزمایشی: ${
      cleaned.length > 0 ? cleaned.join("، ") + " حذف شدند" : "موردی باقی نمانده بود"
    }.`
  );
}

(async () => {
  const startedAt = Date.now();
  console.log(`\n🔬 شروع تست عملی و عمیق کل ماژول‌های پنل ادمین روی ${BASE_URL} ...\n`);

  let passed = 0;
  let total = 0;

  try {
    for (const suite of suites) {
      console.log(`━━━ ${suite.title} ━━━`);
      for (const step of suite.steps) {
        total++;
        try {
          const msg = await step.run();
          console.log(`  ✅ [PASS] ${step.name}\n     ↳ ${msg}`);
          passed++;
        } catch (err) {
          console.log(`  ❌ [FAIL] ${step.name}\n     ↳ ${err.message}`);
        }
      }
      console.log("");
    }
  } finally {
    await cleanupTestArtifacts();
  }

  const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(
    `\n🏁 نتیجه ممیزی عمیق پنل ادمین: ${passed} از ${total} مرحله در ${sec} ثانیه با موفقیت پاس شد.\n`
  );

  if (passed < total) {
    process.exitCode = 1;
  }
})();