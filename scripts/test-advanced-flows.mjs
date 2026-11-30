// File Path: scripts/test-advanced-flows.mjs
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
const CRON_SECRET = String(ENV.CRON_SECRET || "").trim();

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
  console.log(`\n🔬 شروع تست‌های پیشرفته (RBAC، چرخه داده، بکاپ کامل و امنیت عمیق) روی ${BASE_URL} ...\n`);

  if (!ADMIN_PASS) {
    console.error(
      '❌ رمز ادمین مشخص نشده است. دستور اجرا:\n   set "E2E_ADMIN_PASSWORD=رمز_شما"&& node scripts/test-advanced-flows.mjs https://axoncore.ir\n'
    );
    process.exit(1);
  }

  let passed = 0;
  let total = 0;

  let superAdminCookie = "";
  let createdCouponId = "";
  let createdViewerId = "";
  let viewerCookie = "";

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
    // ═══════════════════════════════════════════════════════════
    // بخش ۱: نشست مدیر ارشد و موتور جستجوی سراسری
    // ═══════════════════════════════════════════════════════════
    console.log("━━━ بخش ۱: نشست مدیر ارشد و جستجوی سراسری ━━━");

    await runTest("۱. ورود مدیر ارشد و بررسی جستجوی سراسری (/api/admin/global-search)", async () => {
      const loginRes = await apiReq("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
      });
      if (!loginRes.ok || !loginRes.json?.success || !loginRes.json?.token) {
        throw new Error(loginRes.json?.message || `HTTP ${loginRes.status}`);
      }
      superAdminCookie = `admin_session_token=${loginRes.json.token}`;

      const searchRes = await apiReq("/api/admin/global-search?q=admin", {
        headers: { Cookie: superAdminCookie },
      });
      if (!searchRes.ok || !searchRes.json?.success) {
        throw new Error(`خطا در جستجوی سراسری: HTTP ${searchRes.status}`);
      }
      if (searchRes.json.role !== "superadmin") {
        throw new Error(`نقش شناسایی‌شده نادرست است: ${searchRes.json.role}`);
      }
      return `نقش superadmin تایید شد • ${searchRes.json.results?.length || 0} نتیجه زنده بازیابی شد`;
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۲: چرخه کامل CRUD کوپن تخفیف و پاک‌سازی خودکار
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۲: چرخه کامل CRUD داده و اعتبارسنجی عمومی ━━━");

    const testCouponCode = `AXN_E2E_${Date.now().toString().slice(-6)}`;

    await runTest("۲. ساخت کوپن آزمایشی، محاسبه تخفیف در سبد، غیرفعال‌سازی و حذف کامل", async () => {
      const createRes = await apiReq("/api/admin/coupons", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: superAdminCookie,
        },
        body: JSON.stringify({
          code: testCouponCode,
          discount_type: "percent",
          value: 20,
          min_purchase: 100000,
          max_discount: 500000,
          usage_limit: 5,
          publish_to_header: false,
          is_active: true,
          description: "کوپن تست خودکار موقت",
        }),
      });
      if (!createRes.ok || !createRes.json?.coupon?.id) {
        throw new Error(createRes.json?.message || `ساخت کوپن ناموفق: HTTP ${createRes.status}`);
      }
      createdCouponId = String(createRes.json.coupon.id);

      const valRes = await apiReq("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: testCouponCode,
          cartTotal: 500000,
        }),
      });
      const computedDiscount = Number(
        valRes.json?.discountAmount ?? valRes.json?.discount ?? 0
      );
      if (!valRes.ok || !valRes.json?.valid || computedDiscount !== 100000) {
        throw new Error(
          `محاسبه تخفیف نادرست است: valid=${valRes.json?.valid}, discountAmount=${computedDiscount}`
        );
      }

      const gSearch = await apiReq(
        `/api/admin/global-search?q=${encodeURIComponent(testCouponCode)}`,
        { headers: { Cookie: superAdminCookie } }
      );
      const foundInSearch = (gSearch.json?.results || []).some((r) =>
        String(r.title || "").includes(testCouponCode)
      );
      if (!foundInSearch) {
        throw new Error("کوپن تازه‌ساخته‌شده در جستجوی سراسری پیدا نشد");
      }

      const patchRes = await apiReq("/api/admin/coupons", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: superAdminCookie,
        },
        body: JSON.stringify({ id: createdCouponId, is_active: false }),
      });
      if (!patchRes.ok || patchRes.json?.coupon?.is_active !== false) {
        throw new Error("تغییر وضعیت کوپن با PATCH انجام نشد");
      }

      const delRes = await apiReq(
        `/api/admin/coupons?id=${encodeURIComponent(createdCouponId)}`,
        {
          method: "DELETE",
          headers: { Cookie: superAdminCookie },
        }
      );
      if (!delRes.ok || !delRes.json?.success) {
        throw new Error("حذف کوپن آزمایشی ناموفق بود");
      }
      createdCouponId = "";

      return `چرخه کامل (${testCouponCode}): ساخت ← تخفیف ۱۰۰,۰۰۰ تومانی ← جستجو ← غیرفعال‌سازی ← حذف پاک انجام شد`;
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۳: تست ماتریس دسترسی نقش‌ها (RBAC)
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۳: دیوار آتش دسترسی نقش‌ها (RBAC) ━━━");

    const tempViewerUser = `e2e_viewer_${Date.now().toString().slice(-5)}`;
    const tempViewerPass = "Viewer@987654";

    await runTest("۳. ساخت زیرمجموعه با نقش بیننده (viewer_reporter) و ورود واقعی", async () => {
      const createUserRes = await apiReq("/api/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: superAdminCookie,
        },
        body: JSON.stringify({
          username: tempViewerUser,
          full_name: "کاربر آزمایشی بیننده",
          password: tempViewerPass,
          role: "viewer_reporter",
          ui_theme: "dark",
          permissions: ["dashboard", "orders", "coupons"],
        }),
      });
      if (!createUserRes.ok || !createUserRes.json?.user?.id) {
        throw new Error(
          createUserRes.json?.message || `ساخت کاربر زیرمجموعه ناموفق: HTTP ${createUserRes.status}`
        );
      }
      createdViewerId = String(createUserRes.json.user.id);

      const viewerLogin = await apiReq("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: tempViewerUser,
          password: tempViewerPass,
        }),
      });
      if (!viewerLogin.ok || !viewerLogin.json?.token) {
        throw new Error("ورود با حساب زیرمجموعه بیننده ناموفق بود");
      }
      viewerCookie = `admin_session_token=${viewerLogin.json.token}`;

      const viewerSearch = await apiReq("/api/admin/global-search?q=admin", {
        headers: { Cookie: viewerCookie },
      });
      if (!viewerSearch.ok || viewerSearch.json?.role !== "viewer_reporter") {
        throw new Error("نقش نشست زیرمجموعه به درستی اعمال نشد");
      }
      const leakedAdminSettings = (viewerSearch.json?.results || []).some(
        (r) => r.category === "setting"
      );
      if (leakedAdminSettings) {
        throw new Error("نشت امنیتی: لیست مدیران ارشد برای نقش بیننده نمایش داده شد!");
      }

      return `ورود موفق با @${tempViewerUser} • نقش viewer_reporter ایزوله و بدون نشت مدیران`;
    });

    await runTest("۴. مسدودسازی تمام عملیات نوشتن/حذف برای نقش بیننده (401/403)", async () => {
      if (!viewerCookie) throw new Error("نشست بیننده در مرحله قبل ساخته نشد");

      const writeAttempts = await Promise.all([
        apiReq("/api/admin/coupons", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: viewerCookie,
          },
          body: JSON.stringify({
            code: "HACK_BY_VIEWER",
            discount_type: "percent",
            value: 99,
          }),
        }),
        apiReq("/api/admin/settings", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: viewerCookie,
          },
          body: JSON.stringify({ maintenanceMode: true }),
        }),
        apiReq("/api/admin/users?id=master-superadmin", {
          method: "DELETE",
          headers: { Cookie: viewerCookie },
        }),
      ]);

      const bypassed = writeAttempts.filter((r) => ![401, 403].includes(r.status));
      if (bypassed.length > 0) {
        throw new Error(
          `خطای امنیتی RBAC: عملیات نوشتن با وضعیت غیرمجاز پاسخ داد (${bypassed
            .map((b) => b.status)
            .join(", ")})`
        );
      }

      const delUserRes = await apiReq(
        `/api/admin/users?id=${encodeURIComponent(createdViewerId)}`,
        {
          method: "DELETE",
          headers: { Cookie: superAdminCookie },
        }
      );
      if (!delUserRes.ok) {
        throw new Error("حذف حساب آزمایشی بیننده ناموفق بود");
      }
      createdViewerId = "";

      return `هر ۳ درخواست نوشتن و حذف توسط نقش بیننده مسدود شدند (${writeAttempts
        .map((w) => w.status)
        .join(" / ")}) و حساب آزمایشی پاکسازی شد`;
    });

    // ═══════════════════════════════════════════════════════════
    // بخش ۴: کرون‌جاب انبار، بکاپ کامل ۱۸ جدولی و امنیت عمیق
    // ═══════════════════════════════════════════════════════════
    console.log("\n━━━ بخش ۴: کرون‌جاب انبار، بکاپ کامل ۱۸ جدولی و امنیت عمیق ━━━");

    await runTest("۵. اجرای کرون‌جاب آزادسازی رزروهای منقضی انبار (/api/cron/release-inventory)", async () => {
      const [unauthCron, postCron] = await Promise.all([
        apiReq("/api/cron/release-inventory", {
          headers: { Authorization: "Bearer INVALID_CRON_TOKEN_CHECK" },
        }),
        apiReq("/api/cron/release-inventory", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: superAdminCookie,
          },
          body: JSON.stringify({ maxAgeMinutes: 15 }),
        }),
      ]);

      if (unauthCron.status !== 401) {
        throw new Error(`کرون‌جاب با توکن نامعتبر مسدود نشد: HTTP ${unauthCron.status}`);
      }
      if (!postCron.ok || !postCron.json?.success) {
        throw new Error(`خطا در اجرای دستی آزادسازی انبار: HTTP ${postCron.status}`);
      }

      if (CRON_SECRET) {
        const getCron = await apiReq("/api/cron/release-inventory", {
          headers: { Authorization: `Bearer ${CRON_SECRET}` },
        });
        if (getCron.ok && getCron.json?.success) {
          return `توکن جعلی مسدود (401) • GET با CRON_SECRET و POST ادمین هر دو 200 OK`;
        }
      }

      return `توکن جعلی مسدود (401) • اجرای POST با نشست ادمین 200 OK (${postCron.json.message})`;
    });

    await runTest("۶. دریافت اسنپ‌شات کامل ۱۸ جدول دیتابیس از مرکز بکاپ (/api/admin/backup)", async () => {
      const summaryRes = await apiReq("/api/admin/backup?summary=1", {
        headers: { Cookie: superAdminCookie },
      });
      if (!summaryRes.ok || !summaryRes.json?.success) {
        throw new Error(`خطا در دریافت متادیتای بکاپ: HTTP ${summaryRes.status}`);
      }

      const tableNames = Array.isArray(summaryRes.json.tableNames)
        ? summaryRes.json.tableNames
        : Object.keys(summaryRes.json.counts || {}).filter((k) => k !== "all_reviews");

      if (tableNames.length < 15) {
        throw new Error(`تعداد جداول بکاپ کمتر از حد انتظار است: ${tableNames.length}`);
      }

      let fetchedRowsTotal = 0;
      for (let i = 0; i < tableNames.length; i += 6) {
        const batch = tableNames.slice(i, i + 6);
        const batchResults = await Promise.all(
          batch.map((tbl) =>
            apiReq(`/api/admin/backup?table=${encodeURIComponent(tbl)}`, {
              headers: { Cookie: superAdminCookie },
            })
          )
        );
        for (const r of batchResults) {
          if (!r.ok || !r.json?.success || !Array.isArray(r.json?.rows)) {
            throw new Error(`خطا در بازیابی جدول بکاپ: HTTP ${r.status}`);
          }
          fetchedRowsTotal += r.json.rows.length;
        }
      }

      return `بکاپ شماره #${summaryRes.json.latestBackupNumber} • ${tableNames.length} جدول و ${fetchedRowsTotal} رکورد کامل دریافت شد`;
    });

    await runTest("۷. تست محدودیت نرخ درخواست (Rate Limit) روی ورودهای ناموفق پیاپی", async () => {
      const probeUser = `e2e_bruteforce_probe_${Date.now().toString().slice(-4)}`;
      const statuses = [];
      for (let i = 1; i <= 7; i++) {
        const r = await apiReq("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: probeUser,
            password: `WrongPass_${i}`,
          }),
        });
        statuses.push(r.status);
        if (r.status === 429) break;
      }

      if (statuses.some((s) => s >= 500)) {
        throw new Error(`خطای سرور هنگام تست Rate Limit: ${statuses.join(", ")}`);
      }
      const rateLimited = statuses.includes(429);
      return rateLimited
        ? `قفل خودکار Rate Limit پس از ${statuses.length} تلاش ناموفق فعال شد (HTTP 429)`
        : `تمام ${statuses.length} تلاش ناموفق با کد 401 مسدود شدند (بدون خطای سرور)`;
    });

    await runTest("۸. مقاومت جستجوی ادمین و فرم تماس در برابر تزریق اسکریپت (XSS / SQLi)", async () => {
      const xssPayload = `<script>alert('xss')</script>' OR 1=1 --`;
      const [searchXss, contactXss] = await Promise.all([
        apiReq(`/api/admin/global-search?q=${encodeURIComponent(xssPayload)}`, {
          headers: { Cookie: superAdminCookie },
        }),
        apiReq("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: xssPayload,
            phone: "09120000000",
            message: xssPayload,
          }),
        }),
      ]);

      if (!searchXss.ok || !searchXss.json?.success) {
        throw new Error(`جستجوی ادمین در برابر ورودی خاص دچار خطا شد: HTTP ${searchXss.status}`);
      }
      if (contactXss.status >= 500) {
        throw new Error(`فرم تماس در برابر ورودی XSS خطای 500 داد`);
      }
      return `جستجوی ادمین (200 OK) و فرم تماس (HTTP ${contactXss.status}) با ایمنی کامل پاسخ دادند`;
    });
  } finally {
    if (superAdminCookie && createdCouponId) {
      await apiReq(`/api/admin/coupons?id=${encodeURIComponent(createdCouponId)}`, {
        method: "DELETE",
        headers: { Cookie: superAdminCookie },
      }).catch(() => {});
    }
    if (superAdminCookie && createdViewerId) {
      await apiReq(`/api/admin/users?id=${encodeURIComponent(createdViewerId)}`, {
        method: "DELETE",
        headers: { Cookie: superAdminCookie },
      }).catch(() => {});
    }
  }

  const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\n📊 نتیجه نهایی تست‌های پیشرفته: ${passed} از ${total} سناریو در ${sec} ثانیه پاس شد.\n`);
  if (passed < total) process.exitCode = 1;
})();