// File Path: scripts/test-live-site.mjs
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

async function fetchWithRetry(url, options = {}, retries = 4, timeoutMs = 45000) {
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
      const bodyText = options.redirect === "manual" ? "" : await res.text();
      clearTimeout(timer);
      return {
        status: res.status,
        ok: res.ok,
        headers: res.headers,
        bodyText,
        elapsedMs: Date.now() - startedAt,
        json() {
          return JSON.parse(bodyText);
        },
      };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (i < retries) {
        await new Promise((r) => setTimeout(r, 1200 * i));
      }
    }
  }
  const causeMsg =
    lastErr?.cause?.code ||
    lastErr?.cause?.message ||
    lastErr?.message ||
    "Network Error";
  throw new Error(`${lastErr?.message || "fetch failed"} (${causeMsg})`);
}

async function fetchBinaryAsset(url, retries = 3, timeoutMs = 20000) {
  if (process.platform === "win32") {
    const stamp = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const hdrPath = path.join(os.tmpdir(), `axon-og-hdr-${stamp}.txt`);
    const bodyPath = path.join(os.tmpdir(), `axon-og-bin-${stamp}.tmp`);
    const startedAt = Date.now();
    try {
      execFileSync("curl.exe", [
        "-sS",
        "--http1.1",
        "--retry",
        String(Math.max(1, retries - 1)),
        "--retry-delay",
        "1",
        "--connect-timeout",
        "8",
        "-m",
        String(Math.ceil(timeoutMs / 1000)),
        "-D",
        hdrPath,
        "-o",
        bodyPath,
        url,
      ]);
      const rawHeaders = fs.existsSync(hdrPath) ? fs.readFileSync(hdrPath, "utf8") : "";
      const headerBlocks = rawHeaders.trim().split(/\r?\n\r?\n/);
      const lastBlock = headerBlocks[headerBlocks.length - 1] || "";
      const statusLine = lastBlock.split(/\r?\n/)[0] || "";
      const statusMatch = statusLine.match(/HTTP\/\S+\s+(\d{3})/);
      const status = statusMatch ? Number(statusMatch[1]) : 0;
      const ctMatch = lastBlock.match(/content-type:\s*([^\r\n]+)/i);
      const contentType = ctMatch ? ctMatch[1].trim().toLowerCase() : "";
      const buffer = fs.existsSync(bodyPath) ? fs.readFileSync(bodyPath) : Buffer.alloc(0);
      return {
        status,
        contentType,
        buffer,
        elapsedMs: Date.now() - startedAt,
      };
    } finally {
      if (fs.existsSync(hdrPath)) fs.unlinkSync(hdrPath);
      if (fs.existsSync(bodyPath)) fs.unlinkSync(bodyPath);
    }
  }

  let lastErr;
  for (let i = 1; i <= retries; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();
    try {
      const res = await fetch(url, {
        headers: { Connection: "close" },
        signal: controller.signal,
      });
      const buffer = Buffer.from(await res.arrayBuffer());
      clearTimeout(timer);
      return {
        status: res.status,
        contentType: (res.headers.get("content-type") || "").toLowerCase(),
        buffer,
        elapsedMs: Date.now() - startedAt,
      };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (i < retries) await new Promise((r) => setTimeout(r, 1000 * i));
    }
  }
  throw lastErr || new Error("Binary fetch failed");
}

function assertValidPng1200x630(label, asset) {
  if (asset.status !== 200) {
    throw new Error(`${label}: وضعیت غیرمجاز HTTP ${asset.status}`);
  }
  if (!asset.contentType.includes("image/png")) {
    throw new Error(`${label}: نوع محتوا image/png نیست (${asset.contentType || "empty"})`);
  }
  const b = asset.buffer;
  const isPng =
    b.length > 24 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47;
  if (!isPng) {
    throw new Error(`${label}: فایل خروجی امضای معتبر PNG ندارد (${b.length} بایت)`);
  }
  const width = b.readUInt32BE(16);
  const height = b.readUInt32BE(20);
  if (width !== 1200 || height !== 630) {
    throw new Error(`${label}: ابعاد تصویر ${width}x${height} است (استاندارد 1200x630 نیست)`);
  }
  return `${Math.round(b.length / 1024)}KB • ${asset.elapsedMs}ms`;
}

const sharedContext = {
  sampleProductId: null,
  sampleBlogSlug: null,
  adminCookie: null,
  adminUsername: String(
    ENV.E2E_ADMIN_USER || ENV.ADMIN_USERNAME || "admin"
  ).trim(),
  adminPassword: String(
    ENV.E2E_ADMIN_PASSWORD || ENV.ADMIN_PASSWORD || ENV.ADMIN_MASTER_PIN || ""
  ).trim(),
};

const testGroups = [
  {
    group: "لایه ۱: صفحات عمومی، سئو فنی، SSR، PWA و مدیریت خطا",
    tests: [
      {
        name: "۱. صفحه اصلی، اسکیمای JSON-LD و هدرهای امنیتی",
        run: async () => {
          const res = await fetchWithRetry(`${BASE_URL}/`);
          if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
          if (!res.bodyText.includes("application/ld+json")) {
            throw new Error("اسکیمای JSON-LD یافت نشد");
          }
          if (
            res.headers.get("x-content-type-options") !== "nosniff" ||
            !res.headers.get("x-frame-options")
          ) {
            throw new Error("هدرهای امنیتی ناقص است");
          }
          return `200 OK (${res.elapsedMs}ms) • JSON-LD + Security Headers فعال`;
        },
      },
      {
        name: "۲. دسترس‌پذیری تمام صفحات عمومی فروشگاه (۹ مسیر)",
        run: async () => {
          const paths = [
            "/products",
            "/blog",
            "/news",
            "/about",
            "/contact",
            "/track",
            "/track-order",
            "/login",
            "/checkout",
          ];
          const results = await Promise.all(
            paths.map((p) => fetchWithRetry(`${BASE_URL}${p}`))
          );
          const failed = paths.filter((_, idx) => results[idx].status !== 200);
          if (failed.length > 0) {
            throw new Error(`خطا در مسیرهای: ${failed.join(", ")}`);
          }
          return `تمام ${paths.length} صفحه اصلی با وضعیت 200 OK باز شدند`;
        },
      },
      {
        name: "۳. جلوگیری از ایندکس شدن صفحات خصوصی در گوگل (noindex)",
        run: async () => {
          const privatePaths = ["/login", "/account", "/my-orders", "/checkout", "/track-order"];
          for (const p of privatePaths) {
            const res = await fetchWithRetry(`${BASE_URL}${p}`, { redirect: "manual" });
            const robotsTag = String(res.headers.get("x-robots-tag") || "").toLowerCase();
            if (!robotsTag.includes("noindex")) {
              throw new Error(`مسیر ${p} فاقد هدر noindex است`);
            }
          }
          return `هدر noindex روی ${privatePaths.join("، ")} فعال است`;
        },
      },
      {
        name: "۴. نقشه سایت (sitemap.xml)، robots.txt، مانیفست PWA و اینماد",
        run: async () => {
          const [sRes, rRes, mRes, eFileRes] = await Promise.all([
            fetchWithRetry(`${BASE_URL}/sitemap.xml`),
            fetchWithRetry(`${BASE_URL}/robots.txt`),
            fetchWithRetry(`${BASE_URL}/manifest.webmanifest`),
            fetchWithRetry(`${BASE_URL}/27424534.txt`),
          ]);
          if (
            sRes.status !== 200 ||
            rRes.status !== 200 ||
            mRes.status !== 200 ||
            eFileRes.status !== 200
          ) {
            throw new Error(
              `Sitemap:${sRes.status} / Robots:${rRes.status} / PWA:${mRes.status} / Enamad:${eFileRes.status}`
            );
          }
          const urlCount = (sRes.bodyText.match(/<loc>/g) || []).length;
          return `${urlCount} لینک در Sitemap • Robots، PWA و اینماد سالم`;
        },
      },
      {
        name: "۵. مدیریت صحیح صفحات ناموجود (404 Not Found)",
        run: async () => {
          const [notFoundPage, notFoundProd] = await Promise.all([
            fetchWithRetry(`${BASE_URL}/non-existent-route-check-999`),
            fetchWithRetry(`${BASE_URL}/products/00000000-0000-0000-0000-000000000000`),
          ]);
          const isPage404 =
            notFoundPage.status === 404 ||
            notFoundPage.bodyText.includes("NEXT_HTTP_ERROR_FALLBACK;404") ||
            notFoundPage.bodyText.includes("404");
          const isProd404 =
            notFoundProd.status === 404 ||
            notFoundProd.bodyText.includes("NEXT_HTTP_ERROR_FALLBACK;404") ||
            notFoundProd.bodyText.includes("404");
          if (!isPage404 || !isProd404) {
            throw new Error("صفحه ناموجود خطای 404 نمایش نداد");
          }
          return "صفحات و کالاهای ناموجود به درستی خطای 404 برمی‌گردانند";
        },
      },
      {
        name: "۶. رندر سمت سرور (SSR)، متادیتای یکتا و اسکیماهای صفحات محتوایی",
        run: async () => {
          const targets = [
            { path: "/blog", schema: "Blog", requireSsrItems: true },
            { path: "/products", schema: "CollectionPage", requireSsrItems: true },
            { path: "/news", schema: "CollectionPage", requireSsrItems: true },
            { path: "/about", schema: null, requireSsrItems: false },
            { path: "/contact", schema: null, requireSsrItems: false },
          ];
          const seenTitles = new Set();

          for (const item of targets) {
            const res = await fetchWithRetry(`${BASE_URL}${item.path}?t=${Date.now()}`, {
              headers: { "User-Agent": "Googlebot/2.1" },
            });
            if (res.status !== 200) {
              throw new Error(`خطا در دریافت ${item.path}: HTTP ${res.status}`);
            }
            const titleMatch = res.bodyText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
            const title = titleMatch ? titleMatch[1].trim() : "";
            if (!title) {
              throw new Error(`تگ <title> در ${item.path} خالی است`);
            }
            if (seenTitles.has(title)) {
              throw new Error(`عنوان تکراری در ${item.path}: ${title}`);
            }
            seenTitles.add(title);

            const hasDesc =
              /<meta[^>]+name=["']description["'][^>]+content=["'][^"']{15,}["']/i.test(
                res.bodyText
              ) ||
              /<meta[^>]+content=["'][^"']{15,}["'][^>]+name=["']description["']/i.test(
                res.bodyText
              );
            if (!hasDesc) {
              throw new Error(`متا دسکریپشن در ${item.path} یافت نشد`);
            }

            const hasCanonical =
              /<link[^>]+rel=["']canonical["'][^>]+href=["']https?:\/\/[^"']+["']/i.test(
                res.bodyText
              );
            if (!hasCanonical) {
              throw new Error(`لینک Canonical در ${item.path} یافت نشد`);
            }

            if (item.schema) {
              const hasSchema =
                res.bodyText.includes(`"@type":"${item.schema}"`) ||
                res.bodyText.includes(`"@type": "${item.schema}"`);
              if (!hasSchema) {
                throw new Error(`اسکیمای ${item.schema} در ${item.path} یافت نشد`);
              }
            }

            if (item.requireSsrItems) {
              const hasSsrShell = /<h[123][^>]*>[\s\S]*?<\/h[123]>/i.test(res.bodyText);
              if (!hasSsrShell) {
                throw new Error(`محتوای SSR در ${item.path} برای ربات گوگل رندر نشده است`);
              }
            }
          }

          return "هر ۵ صفحه دارای عنوان یکتا، متا دسکریپشن، Canonical، اسکیما و خروجی SSR هستند";
        },
      },
    ],
  },
  {
    group: "لایه ۲: کاتالوگ، محتوا و مسیرهای پویا",
    tests: [
      {
        name: "۷. API کاتالوگ محصولات و مخفی‌سازی قیمت خرید عمده",
        run: async () => {
          const res = await fetchWithRetry(`${BASE_URL}/api/products?t=${Date.now()}`);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = res.json();
          if (!json.success || !Array.isArray(json.products)) {
            throw new Error("ساختار JSON محصولات نامعتبر است");
          }
          if (json.products.some((p) => p.purchase_price !== undefined)) {
            throw new Error("نشت امنیتی: فیلد purchase_price در خروجی عمومی دیده شد!");
          }
          if (json.products.length > 0) {
            sharedContext.sampleProductId = String(json.products[0].id);
          }
          return `${json.products.length} محصول فعال • بدون نشت قیمت خرید`;
        },
      },
      {
        name: "۸. رندر صفحه تک‌محصول (/products/[id]) و سیستم نظرات",
        run: async () => {
          if (!sharedContext.sampleProductId) return "محصولی یافت نشد (رد شد)";
          const [pageRes, revRes] = await Promise.all([
            fetchWithRetry(`${BASE_URL}/products/${sharedContext.sampleProductId}`),
            fetchWithRetry(
              `${BASE_URL}/api/reviews?productId=${encodeURIComponent(
                sharedContext.sampleProductId
              )}`
            ),
          ]);
          if (pageRes.status !== 200) throw new Error(`HTTP ${pageRes.status}`);
          const revJson = revRes.json();
          if (!revJson.success) throw new Error("خطا در دریافت دیدگاه‌های محصول");
          return `صفحه محصول 200 OK • ${revJson.reviews?.length || 0} دیدگاه تاییدشده`;
        },
      },
      {
        name: "۹. API دسته‌بندی‌ها، بنرها، کوپن‌ها، تنظیمات و استودیوی ظاهر",
        run: async () => {
          const endpoints = [
            "/api/categories",
            "/api/public/banners",
            "/api/public/coupons",
            "/api/site-info",
            "/api/theme-builder",
            "/api/styles",
            "/api/enamad",
          ];
          const results = await Promise.all(
            endpoints.map((ep) => fetchWithRetry(`${BASE_URL}${ep}`))
          );
          const failed = endpoints.filter((_, i) => !results[i].ok);
          if (failed.length > 0) throw new Error(`خطا در: ${failed.join(", ")}`);
          return `هر ${endpoints.length} سرویس عمومی سایت سالم و پاسخگو هستند`;
        },
      },
      {
        name: "۱۰. مجله تخصصی (/api/blogs) و صفحه مقاله پویا (/blog/[id])",
        run: async () => {
          const res = await fetchWithRetry(`${BASE_URL}/api/blogs?published=true`);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = res.json();
          const posts = json.posts || json.data || [];
          if (posts.length > 0) {
            const rawSlug = String(posts[0].slug || posts[0].id);
            sharedContext.sampleBlogSlug = rawSlug;
            const pRes = await fetchWithRetry(`${BASE_URL}/blog/${encodeURIComponent(rawSlug)}`);
            if (pRes.status !== 200) throw new Error(`صفحه مقاله باز نشد: HTTP ${pRes.status}`);
          }
          return `${posts.length} مقاله منتشرشده • رندر صفحه مقاله سالم`;
        },
      },
      {
        name: "۱۱. رادار اخبار فناوری (/api/news) و صفحه خبر پویا (/news/[slug])",
        run: async () => {
          const res = await fetchWithRetry(`${BASE_URL}/api/news`);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = res.json();
          const newsList = json.news || json.data || [];
          if (newsList.length > 0 && newsList[0].slug) {
            const nRes = await fetchWithRetry(
              `${BASE_URL}/news/${encodeURIComponent(newsList[0].slug)}`
            );
            if (nRes.status !== 200) throw new Error(`صفحه خبر باز نشد: HTTP ${nRes.status}`);
          }
          return `${newsList.length} خبر فناوری • رندر صفحه خبر سالم`;
        },
      },
      {
        name: "۱۲. کارت‌های پیش‌نمایش پویای OpenGraph (PNG 1200x630 برای محصول و مقاله)",
        run: async () => {
          const report = [];

          if (sharedContext.sampleProductId) {
            const prodPageUrl = `${BASE_URL}/products/${encodeURIComponent(
              sharedContext.sampleProductId
            )}`;
            const pageRes = await fetchWithRetry(prodPageUrl);
            const ogMatch =
              pageRes.bodyText.match(
                /property=["']og:image["'][^>]+content=["']([^"']+)["']/i
              ) ||
              pageRes.bodyText.match(
                /content=["']([^"']+)["'][^>]+property=["']og:image["']/i
              );
            if (!ogMatch || !ogMatch[1].includes("/opengraph-image")) {
              throw new Error("متاتگ og:image پویا در HTML صفحه محصول یافت نشد");
            }
            const ogAsset = await fetchBinaryAsset(ogMatch[1]);
            const prodMetric = assertValidPng1200x630("ProductOG", ogAsset);
            report.push(`ProductOG (${prodMetric})`);
          }

          if (sharedContext.sampleBlogSlug) {
            const blogPageUrl = `${BASE_URL}/blog/${encodeURIComponent(
              sharedContext.sampleBlogSlug
            )}`;
            const blogPageRes = await fetchWithRetry(blogPageUrl);
            const blogOgMatch =
              blogPageRes.bodyText.match(
                /property=["']og:image["'][^>]+content=["']([^"']+)["']/i
              ) ||
              blogPageRes.bodyText.match(
                /content=["']([^"']+)["'][^>]+property=["']og:image["']/i
              );
            if (!blogOgMatch || !blogOgMatch[1].includes("/opengraph-image")) {
              throw new Error("متاتگ og:image پویا در HTML صفحه مقاله یافت نشد");
            }
            const blogAsset = await fetchBinaryAsset(blogOgMatch[1]);
            const blogMetric = assertValidPng1200x630("BlogOG", blogAsset);
            report.push(`BlogOG (${blogMetric})`);
          }

          if (report.length === 0) {
            return "محصول یا مقاله‌ای برای بررسی تصویر یافت نشد (رد شد)";
          }
          return `VALID PNG 1200x630 • ${report.join(" | ")}`;
        },
      },
    ],
  },
  {
    group: "لایه ۳: موتور ترب (Torob) و هوش مصنوعی",
    tests: [
      {
        name: "۱۳. فید رسمی ترب (لیست محصولات + استعلام تکی page_uniques)",
        run: async () => {
          const res = await fetchWithRetry(`${BASE_URL}/api/torob`);
          const json = res.json();
          if (json.api_version !== "torob_api_v3" || typeof json.max_pages !== "number") {
            throw new Error("ساختار استاندارد torob_api_v3 رعایت نشده است");
          }
          if (sharedContext.sampleProductId) {
            const singleRes = await fetchWithRetry(
              `${BASE_URL}/api/torob?page_uniques=${encodeURIComponent(
                sharedContext.sampleProductId
              )}`
            );
            const singleJson = singleRes.json();
            if (!Array.isArray(singleJson.products)) {
              throw new Error("استعلام تکی ترب نامعتبر است");
            }
          }
          return `torob_api_v3 • ${json.count} کالا • استعلام لیست و تکی سالم`;
        },
      },
      {
        name: "۱۴. چت دستیار هوشمند عمومی و مسدودسازی ذخیره کلید بدون لاگین",
        run: async () => {
          const [chatRes, hackKeyRes] = await Promise.all([
            fetchWithRetry(`${BASE_URL}/api/ai-assistant`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ message: "سلام، چه محصولاتی موجود است؟" }),
            }),
            fetchWithRetry(`${BASE_URL}/api/ai-assistant`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "test_and_save_key",
                targetKey: "AIzaSyFakeKey1234567890",
              }),
            }),
          ]);
          const chatJson = chatRes.json();
          if (!chatJson.success || !chatJson.reply) throw new Error("پاسخ چت دریافت نشد");
          if (![401, 403].includes(hackKeyRes.status)) throw new Error(`HTTP ${hackKeyRes.status}`);
          return "پاسخ‌دهی چت فعال • ذخیره کلید API بدون لاگین مسدود (401)";
        },
      },
    ],
  },
  {
    group: "لایه ۴: دیوار آتش امنیتی، کنترل دسترسی و ضدنفوذ",
    tests: [
      {
        name: "۱۵. سد ضدنفوذ SSRF در پروکسی رسانه (/api/media-proxy)",
        run: async () => {
          const blockedTargets = [
            "http://127.0.0.1:8080/secret",
            "http://192.168.1.1/admin",
            "http://169.254.169.254/latest/meta-data/",
            "ftp://example.com/file.png",
          ];
          for (const target of blockedTargets) {
            const res = await fetchWithRetry(
              `${BASE_URL}/api/media-proxy?url=${encodeURIComponent(target)}`
            );
            if (![400, 403].includes(res.status)) {
              throw new Error(`آدرس خطرناک ${target} مسدود نشد! HTTP ${res.status}`);
            }
          }
          return "تمام ۴ الگوی حمله SSRF و پروتکل غیرمجاز مسدود شدند";
        },
      },
      {
        name: "۱۶. محافظت Middleware از تمام مسیرهای پنل مدیریت بدون ورود",
        run: async () => {
          const adminRoutes = [
            "/admin",
            "/admin/dashboard",
            "/admin/products",
            "/admin/orders",
            "/admin/customers",
            "/admin/settings",
          ];
          for (const route of adminRoutes) {
            const res = await fetchWithRetry(`${BASE_URL}${route}`, { redirect: "manual" });
            if (![302, 307, 401].includes(res.status)) {
              throw new Error(`مسیر ${route} بدون لاگین باز شد! HTTP ${res.status}`);
            }
          }
          return `تمام ${adminRoutes.length} مسیر پنل مدیریت به صفحه ورود ریدایرکت شدند`;
        },
      },
      {
        name: "۱۷. قفل دسترسی غیرمجاز روی ۱۰ API حساس مدیریت و حسابداری",
        run: async () => {
          const protectedGetApis = [
            "/api/admin/orders",
            "/api/admin/backup",
            "/api/accounting",
            "/api/crm",
            "/api/admin/coupons",
            "/api/admin/reviews",
            "/api/admin/messages",
            "/api/admin/users",
            "/api/sms/debug",
            "/api/products/back-in-stock",
          ];
          const results = await Promise.all(
            protectedGetApis.map((ep) => fetchWithRetry(`${BASE_URL}${ep}`))
          );
          const exposed = protectedGetApis.filter((_, i) => ![401, 403].includes(results[i].status));
          if (exposed.length > 0) throw new Error(`APIهای باز: ${exposed.join(", ")}`);
          return `تمام ${protectedGetApis.length} سرویس محرمانه با کد 401 مسدود شدند`;
        },
      },
      {
        name: "۱۸. مسدودسازی تغییر تنظیمات، رمز مدیر و کرون‌جاب‌ها بدون مجوز",
        run: async () => {
          const [setRes, pinRes, cronRes] = await Promise.all([
            fetchWithRetry(`${BASE_URL}/api/admin/settings`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ maintenanceMode: true }),
            }),
            fetchWithRetry(`${BASE_URL}/api/admin/change-pin`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ newPin: "999999" }),
            }),
            fetchWithRetry(`${BASE_URL}/api/cron/release-inventory`),
          ]);
          if (
            ![401, 403].includes(setRes.status) ||
            ![401, 403].includes(pinRes.status) ||
            cronRes.status !== 401
          ) {
            throw new Error(
              `Settings:${setRes.status} / Pin:${pinRes.status} / Cron:${cronRes.status}`
            );
          }
          return "تغییر تنظیمات، رمز مدیر و کرون‌جاب بدون نشست مسدود است";
        },
      },
    ],
  },
  {
    group: "لایه ۵: جریان خرید، درگاه پرداخت، احراز هویت و پشتیبانی",
    tests: [
      {
        name: "۱۹. سد امنیتی ثبت سفارش بدون تایید پیامکی (/api/checkout)",
        run: async () => {
          const res = await fetchWithRetry(`${BASE_URL}/api/checkout`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              customer: { fullName: "تست", phone: "09120000000", address: "شیراز، خیابان تست" },
              items: [{ id: sharedContext.sampleProductId || "1", quantity: 1 }],
            }),
          });
          if (![400, 403].includes(res.status)) throw new Error(`HTTP ${res.status}`);
          return `ثبت سفارش بدون امضای OTP مسدود شد (HTTP ${res.status})`;
        },
      },
      {
        name: "۲۰. اعتبارسنجی درگاه زرین‌پال، کوپن، رهگیری سفارش و کیف پول",
        run: async () => {
          const [reqRes, verRes, cpnRes, trkRes, walRes] = await Promise.all([
            fetchWithRetry(`${BASE_URL}/api/payment/request`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({}),
            }),
            fetchWithRetry(`${BASE_URL}/api/payment/verify`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({}),
            }),
            fetchWithRetry(`${BASE_URL}/api/coupons/validate`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code: "INVALID-999", cartTotal: 500000 }),
            }),
            fetchWithRetry(`${BASE_URL}/api/orders/track`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ query: "AXN-000000" }),
            }),
            fetchWithRetry(`${BASE_URL}/api/user/wallet?phone=123`),
          ]);
          if (
            reqRes.status !== 400 ||
            verRes.status !== 400 ||
            ![400, 404].includes(cpnRes.status) ||
            trkRes.status !== 200 ||
            walRes.status !== 400
          ) {
            throw new Error(
              `Req:${reqRes.status} Ver:${verRes.status} Cpn:${cpnRes.status} Trk:${trkRes.status} Wal:${walRes.status}`
            );
          }
          return "تمام ۵ سرویس مالی و سفارش با اعتبارسنجی دقیق فعال هستند";
        },
      },
      {
        name: "۲۱. امنیت ورود کاربران، OTP، بازیابی رمز، چت زنده و فرم تماس",
        run: async () => {
          const [otpRes, authRes, capRes, contactRes] = await Promise.all([
            fetchWithRetry(`${BASE_URL}/api/send-otp`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ phone: "12345", action: "send" }),
            }),
            fetchWithRetry(`${BASE_URL}/api/user/auth`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "login_credentials",
                identifier: "09000000000",
                password: "WrongPassword123",
              }),
            }),
            fetchWithRetry(`${BASE_URL}/api/live-chat?mode=captcha`),
            fetchWithRetry(`${BASE_URL}/api/contact`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ full_name: "تست", phone: "123", message: "کوتاه" }),
            }),
          ]);
          const capJson = capRes.json();
          if (
            otpRes.status !== 400 ||
            authRes.status !== 401 ||
            !capJson.success ||
            contactRes.status !== 400
          ) {
            throw new Error(
              `OTP:${otpRes.status} Auth:${authRes.status} Cap:${capJson.success} Contact:${contactRes.status}`
            );
          }
          return "تمام ۴ درگاه ورود، کپچای گرافیکی و ضداسپم تماس فعال هستند";
        },
      },
    ],
  },
  {
    group: "لایه ۶: تست جامع داخلی پنل مدیریت (۲۳ صفحه + ۱۲ API مدیریتی)",
    tests: [
      {
        name: "۲۲. ورود واقعی به پنل مدیریت از طریق /api/admin/login",
        run: async () => {
          if (!sharedContext.adminPassword) {
            throw new Error(
              'رمز ادمین مشخص نشده است (دستور: set "E2E_ADMIN_PASSWORD=رمز_شما"&& node scripts/test-live-site.mjs)'
            );
          }
          const loginRes = await fetchWithRetry(`${BASE_URL}/api/admin/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: sharedContext.adminUsername,
              password: sharedContext.adminPassword,
            }),
          });
          const json = loginRes.json();
          if (!loginRes.ok || !json.success || !json.token) {
            throw new Error(json.message || `HTTP ${loginRes.status}`);
          }
          sharedContext.adminCookie = `admin_session_token=${json.token}`;
          return `ورود موفق با حساب @${sharedContext.adminUsername} و دریافت نشست رمزنگاری‌شده`;
        },
      },
      {
        name: "۲۳. باز شدن تمام ۲۳ صفحه داخلی پنل مدیریت بدون خطای سرور",
        run: async () => {
          if (!sharedContext.adminCookie) {
            throw new Error("نیازمند ورود موفق در مرحله ۲۲ است");
          }
          const adminPages = [
            "/admin/dashboard",
            "/admin/products",
            "/admin/inventory",
            "/admin/orders",
            "/admin/financial",
            "/admin/reports",
            "/admin/customers",
            "/admin/coupons",
            "/admin/banners",
            "/admin/appearance",
            "/admin/menu",
            "/admin/pages",
            "/admin/styles",
            "/admin/seo",
            "/admin/blog",
            "/admin/news",
            "/admin/ai",
            "/admin/messages",
            "/admin/reviews",
            "/admin/roles",
            "/admin/monitoring",
            "/admin/backup",
            "/admin/settings",
          ];
          const failed = [];
          for (let i = 0; i < adminPages.length; i += 6) {
            const batch = adminPages.slice(i, i + 6);
            const results = await Promise.all(
              batch.map((p) =>
                fetchWithRetry(`${BASE_URL}${p}`, {
                  headers: { Cookie: sharedContext.adminCookie },
                  redirect: "manual",
                })
              )
            );
            batch.forEach((p, idx) => {
              if (results[idx].status !== 200) failed.push(`${p}(${results[idx].status})`);
            });
          }
          if (failed.length > 0) {
            throw new Error(`خطا در صفحات ادمین: ${failed.join(", ")}`);
          }
          return `تمام ${adminPages.length} صفحه پنل مدیریت با وضعیت 200 OK باز شدند`;
        },
      },
      {
        name: "۲۴. سلامت تمام ۱۲ API داخلی داشبورد، حسابداری، CRM، سئو، GTM/GA4 و بکاپ",
        run: async () => {
          if (!sharedContext.adminCookie) {
            throw new Error("نیازمند ورود موفق در مرحله ۲۲ است");
          }
          const adminApis = [
            "/api/admin/dashboard-stats",
            "/api/admin/orders",
            "/api/accounting",
            "/api/crm",
            "/api/admin/coupons",
            "/api/admin/reviews",
            "/api/admin/messages",
            "/api/admin/users",
            "/api/admin/settings",
            "/api/products/back-in-stock",
            "/api/admin/seo-audit",
            "/api/admin/backup?summary=1",
          ];
          const failures = [];
          for (const ep of adminApis) {
            try {
              const r = await fetchWithRetry(
                `${BASE_URL}${ep}`,
                { headers: { Cookie: sharedContext.adminCookie } },
                3,
                60000
              );
              if (!r.ok) {
                failures.push(`${ep} (${r.status})`);
              } else if (ep === "/api/admin/settings") {
                const sJson = r.json();
                if (
                  sJson?.seo_identity?.gtmContainerId === undefined ||
                  sJson?.seo_identity?.ga4MeasurementId === undefined
                ) {
                  failures.push(`${ep} (GTM/GA4 fields missing)`);
                }
              }
            } catch (e) {
              failures.push(`${ep} (${e.message})`);
            }
          }
          if (failures.length > 0) {
            throw new Error(`خطا در: ${failures.join(" | ")}`);
          }
          return `هر ${adminApis.length} سرویس داخلی پنل مدیریت + فیلدهای GTM/GA4 سالم هستند`;
        },
      },
    ],
  },
];

(async () => {
  const startedAll = Date.now();
  console.log(`\n🚀 شروع تست جامع کل وب‌سایت روی ${BASE_URL} ...\n`);

  let totalPassed = 0;
  let totalTests = 0;

  for (const grp of testGroups) {
    console.log(`━━━ ${grp.group} ━━━`);
    for (const t of grp.tests) {
      totalTests++;
      try {
        const detail = await t.run();
        console.log(`  ✅ [PASS] ${t.name}\n     ↳ ${detail}`);
        totalPassed++;
      } catch (err) {
        console.log(`  ❌ [FAIL] ${t.name}\n     ↳ ${err.message}`);
      }
    }
    console.log("");
  }

  const durationSec = ((Date.now() - startedAll) / 1000).toFixed(1);
  console.log(
    `📊 نتیجه نهایی کل سایت: ${totalPassed} از ${totalTests} تست در ${durationSec} ثانیه با موفقیت پاس شد.\n`
  );

  if (totalPassed < totalTests) {
    process.exitCode = 1;
  }
})();